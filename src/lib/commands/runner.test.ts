import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '#lib/mocks/server.ts';
import { mock } from '#lib/mocks/state.ts';
import { createCommandRunner } from './runner.svelte.ts';

function count(method: string, re: RegExp) {
	const seen = { n: 0 };
	const fn = ({ request }: { request: Request }) => {
		if (request.method === method && re.test(new URL(request.url).pathname)) seen.n++;
	};
	server.events.on('request:start', fn);
	return { seen, off: () => server.events.removeListener('request:start', fn) };
}

beforeEach(() => {
	vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
	mock.role = 'operator';
	mock.userId = 1002;
});
afterEach(() => vi.useRealTimers());

describe('command runner', () => {
	it('pause runs to done', async () => {
		const r = createCommandRunner();
		await r.run({ type: 'pause', args: {} });
		expect(r.phase).toBe('queued');
		expect(r.message).toBe('Waiting for bot (≤ 1 min)');
		vi.advanceTimersByTime(4000);
		await vi.waitFor(() => expect(r.phase).toBe('done'));
		expect(r.message).toMatch(/^Dijeda/);
		r.stop();
	});

	it('double run queues one command', async () => {
		const posts = count('POST', /\/commands$/);
		const r = createCommandRunner();
		await Promise.all([r.run({ type: 'pause', args: {} }), r.run({ type: 'pause', args: {} })]);
		expect(posts.seen.n).toBe(1);
		posts.off();
		r.stop();
	});

	it('failed shows the bot message verbatim', async () => {
		const r = createCommandRunner();
		await r.run({
			type: 'propose',
			args: { mode: 'moderate', path: 'risk.slUsd', value: 6, rationale: 'x' }
		});
		vi.advanceTimersByTime(4000);
		await vi.waitFor(() => expect(r.phase).toBe('failed'));
		expect(r.message).toBe('risk.slUsd is locked');
		r.stop();
	});

	it('403 becomes error', async () => {
		mock.role = 'viewer';
		mock.userId = 1003;
		const r = createCommandRunner();
		await r.run({ type: 'pause', args: {} });
		expect(r.phase).toBe('error');
		expect(r.message).toBe('requires role operator');
	});

	it('network blip keeps polling', async () => {
		server.use(http.get('*/api/v1/commands/:id', () => HttpResponse.error(), { once: true }));
		const r = createCommandRunner();
		await r.run({ type: 'pause', args: {} });
		vi.advanceTimersByTime(2000);
		await vi.waitFor(() => expect(r.message).toBe('Lost contact with the server. Retrying…'));
		expect(r.phase).toBe('queued');
		vi.advanceTimersByTime(4000);
		await vi.waitFor(() => expect(r.phase).toBe('done'));
		r.stop();
	});

	it('stop halts polling', async () => {
		const r = createCommandRunner();
		await r.run({ type: 'pause', args: {} });
		const gets = count('GET', /\/commands\/\d+$/);
		r.stop();
		vi.advanceTimersByTime(10_000);
		await new Promise((res) => queueMicrotask(() => res(null)));
		expect(gets.seen.n).toBe(0);
		gets.off();
	});
});
