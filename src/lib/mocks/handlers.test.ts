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

	it('set_muted goes queued → done and mutes the mode', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		await signIn(1001);
		const { command } = await unwrap(
			api.POST('/commands', { body: { type: 'set_muted', args: { mode: 'aggressive', muted: true } } })
		);
		vi.advanceTimersByTime(4000);
		const done = await unwrap(api.GET('/commands/{id}', { params: { path: { id: command.id } } }));
		expect(done.status).toBe('done');
		const s = await unwrap(api.GET('/status'));
		expect(s.v4.settings?.muted_modes).toEqual(['aggressive']);
		expect(s.v4.heartbeat?.payload.modes.aggressive.muted).toBe(true);
	});

	it('review PUT then DELETE on a v4 signal; viewer is refused', async () => {
		await signIn(1002);
		const sig = mock.db.signals.find((x) => x.source === 'bot-v4' && !x.review)!;
		const r = await unwrap(
			api.PUT('/signals/{id}/review', { params: { path: { id: sig.id } }, body: { verdict: 'valid', note: 'clean' } })
		);
		expect(r).toMatchObject({ verdict: 'valid', note: 'clean', reviewer_name: 'Budi' });
		const got = await unwrap(api.GET('/signals/{id}', { params: { path: { id: sig.id } } }));
		expect(got.review?.verdict).toBe('valid');
		await api.DELETE('/signals/{id}/review', { params: { path: { id: sig.id } } });
		expect((await unwrap(api.GET('/signals/{id}', { params: { path: { id: sig.id } } }))).review).toBeNull();
		const v3 = mock.db.signals.find((x) => x.source === 'bot-v3')!;
		await expect(
			unwrap(api.PUT('/signals/{id}/review', { params: { path: { id: v3.id } }, body: { verdict: 'valid' } }))
		).rejects.toMatchObject({ status: 404 });
		await signIn(1003);
		await expect(
			unwrap(api.PUT('/signals/{id}/review', { params: { path: { id: sig.id } }, body: { verdict: 'invalid' } }))
		).rejects.toMatchObject({ status: 403 });
	});

	it('chart drawings: PUT upserts, GET lists, DELETE removes; viewer refused', async () => {
		await signIn(1002);
		const put = () =>
			unwrap(api.PUT('/chart/drawings/{id}', { params: { path: { id: 'd1' } }, body: { data: { type: 'box' } } }));
		const first = await put();
		expect(first).toMatchObject({ id: 'd1', data: { type: 'box' }, created_by_name: 'Budi', updated_by_name: 'Budi' });
		const again = await put();
		expect(again.created_at).toBe(first.created_at);
		expect((await unwrap(api.GET('/chart/drawings'))).items.map((d) => d.id)).toEqual(['d1']);
		await api.DELETE('/chart/drawings/{id}', { params: { path: { id: 'd1' } } });
		expect((await unwrap(api.GET('/chart/drawings'))).items).toEqual([]);
		await signIn(1003);
		await expect(put()).rejects.toMatchObject({ status: 403, code: 'forbidden' });
	});

	it('summary group_by=mode: three rows in mode order, no totals', async () => {
		await signIn(1003);
		const r = await unwrap(
			api.GET('/performance/summary', { params: { query: { source: 'bot-v4', group_by: 'mode' } } })
		);
		expect(r.rows.map((x) => x.key)).toEqual(['safe', 'moderate', 'aggressive']);
		expect(r.totals).toBeNull();
		expect(r.rows[0].metrics.review).not.toBeNull();
	});

	it('v4 signals carry bias; some are reviewed', async () => {
		const v4 = mock.db.signals.filter((x) => x.source === 'bot-v4');
		expect(v4.every((x) => x.bias && 'D1' in x.bias)).toBe(true);
		expect(v4.some((x) => x.review)).toBe(true);
		expect(mock.db.signals.filter((x) => x.source === 'bot-v3').every((x) => x.bias === null && x.review === null)).toBe(true);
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
