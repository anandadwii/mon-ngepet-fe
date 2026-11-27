import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, unwrap } from '#lib/api/client.ts';
import { mock } from './state.ts';

async function signIn(id: number) {
	return unwrap(
		api.POST('/auth/telegram', {
			body: { id, first_name: 'x', auth_date: Math.floor(Date.now() / 1000), hash: 'h' }
		})
	);
}

afterEach(() => vi.useRealTimers());

describe('mock api', () => {
	it('no session → 401 on /status', async () => {
		await expect(unwrap(api.GET('/status'))).rejects.toMatchObject({
			status: 401,
			code: 'unauthenticated'
		});
	});

	it('unknown telegram id → 403 not_allowed', async () => {
		await expect(signIn(4242)).rejects.toMatchObject({ status: 403, code: 'not_allowed' });
	});

	it('performance without mode → 400 missing_scope', async () => {
		await signIn(1003);
		const r = api.GET('/performance/summary', {
			params: { query: { source: 'bot-v4' } as never }
		});
		await expect(unwrap(r)).rejects.toMatchObject({ status: 400, code: 'missing_scope' });
	});

	it('breakdown dim=engine on bot-v3 → 400 v4_only', async () => {
		await signIn(1003);
		const r = api.GET('/performance/breakdown', {
			params: { query: { source: 'bot-v3', mode: 'safe', dim: 'engine' } }
		});
		await expect(unwrap(r)).rejects.toMatchObject({ status: 400, code: 'v4_only' });
	});

	it('role matrix on POST /commands', async () => {
		await signIn(1003);
		await expect(
			unwrap(api.POST('/commands', { body: { type: 'pause', args: {} } }))
		).rejects.toMatchObject({ status: 403, code: 'forbidden', message: 'requires role operator' });
		await signIn(1002);
		await expect(
			unwrap(api.POST('/commands', { body: { type: 'set_forward_mode', args: { mode: 'safe' } } }))
		).rejects.toMatchObject({ status: 403 });
		await signIn(1001);
		const r = await api.POST('/commands', {
			body: { type: 'set_forward_mode', args: { mode: 'safe' } }
		});
		expect(r.response.status).toBe(202);
	});

	it('pause goes queued → done and pauses the bot', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		await signIn(1002);
		const { command } = await unwrap(api.POST('/commands', { body: { type: 'pause', args: {} } }));
		expect(command.status).toBe('queued');
		vi.advanceTimersByTime(4000);
		const done = await unwrap(
			api.GET('/commands/{id}', { params: { path: { id: command.id } } })
		);
		expect(done.status).toBe('done');
		expect(done.result?.message).toMatch(/^Dijeda/);
		const s = await unwrap(api.GET('/status'));
		expect(s.v4.settings?.paused).toBe(true);
		expect(s.v4.heartbeat?.payload.paused).toBe(true);
	});

	it('close at market on the triggered moderate signal', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		await signIn(1002);
		const sig = mock.db.signals.find(
			(s) => s.source === 'bot-v4' && s.mode === 'moderate' && !s.shadow && s.status === 'triggered'
		)!;
		const { command } = await unwrap(
			api.POST('/commands', { body: { type: 'cancel', args: { signal_id: sig.id } } })
		);
		vi.advanceTimersByTime(4000);
		const done = await unwrap(api.GET('/commands/{id}', { params: { path: { id: command.id } } }));
		expect(done.status).toBe('done');
		expect(done.result?.action).toBe('closed');
		const after = await unwrap(api.GET('/signals/{id}', { params: { path: { id: sig.id } } }));
		expect(after.status).toBe('closed');
		expect(typeof after.r_net).toBe('number');
		expect(after.notes).toContain('manual close (web:');
	});

	it('propose locked path fails verbatim', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		await signIn(1002);
		const { command } = await unwrap(
			api.POST('/commands', {
				body: {
					type: 'propose',
					args: { mode: 'moderate', path: 'risk.slUsd', value: 6, rationale: 'x' }
				}
			})
		);
		vi.advanceTimersByTime(4000);
		const done = await unwrap(api.GET('/commands/{id}', { params: { path: { id: command.id } } }));
		expect(done.status).toBe('failed');
		expect(done.result?.message).toBe('risk.slUsd is locked');
	});

	it('stale → editable 503 bot_stale', async () => {
		await signIn(1002);
		mock.stale = true;
		await expect(unwrap(api.GET('/configs/v4/editable'))).rejects.toMatchObject({
			status: 503,
			code: 'bot_stale'
		});
	});

	it('signals paginate and keep shadow separate', async () => {
		await signIn(1003);
		const p1 = await unwrap(api.GET('/signals', { params: { query: { source: 'bot-v4' } } }));
		expect(p1.items).toHaveLength(50);
		expect(p1.next_cursor).toBeTruthy();
		const p2 = await unwrap(
			api.GET('/signals', { params: { query: { source: 'bot-v4', cursor: p1.next_cursor! } } })
		);
		const ids = [...p1.items, ...p2.items].map((s) => s.id);
		expect(new Set(ids).size).toBe(ids.length);
		expect(p1.items.every((s) => !s.shadow)).toBe(true);
		const sh = await unwrap(
			api.GET('/signals', { params: { query: { source: 'bot-v4', shadow: true } } })
		);
		expect(sh.items.length).toBeGreaterThan(0);
		expect(sh.items.every((s) => s.shadow)).toBe(true);
	});
});
