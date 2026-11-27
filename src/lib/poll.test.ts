import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { poll } from './poll.ts';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('poll', () => {
	it('runs now and every interval', async () => {
		const fn = vi.fn(async () => {});
		const stop = poll(fn, 15_000);
		expect(fn).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(15_000);
		expect(fn).toHaveBeenCalledTimes(2);
		await vi.advanceTimersByTimeAsync(15_000);
		expect(fn).toHaveBeenCalledTimes(3);
		stop();
	});

	it('never overlaps a slow call', async () => {
		let running = 0;
		let max = 0;
		const fn = vi.fn(async () => {
			running++;
			max = Math.max(max, running);
			await new Promise((r) => setTimeout(r, 20_000));
			running--;
		});
		const stop = poll(fn, 15_000);
		await vi.advanceTimersByTimeAsync(60_000);
		expect(max).toBe(1);
		expect(fn.mock.calls.length).toBeGreaterThan(1);
		stop();
	});

	it('stop prevents further calls', async () => {
		const fn = vi.fn(async () => {});
		const stop = poll(fn, 15_000);
		stop();
		await vi.advanceTimersByTimeAsync(60_000);
		expect(fn).toHaveBeenCalledTimes(1);
	});
});
