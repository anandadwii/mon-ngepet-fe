import { describe, expect, it, vi } from 'vitest';
import { createDrawingSync, diffDrawings, type DrawingRecord } from './drawings.ts';

const box = (id: string, price = 1) => ({ id, type: 'box', anchors: [{ time: 1, price }] });

describe('diffDrawings', () => {
	it('puts new and changed records, skips identical, deletes missing', () => {
		const synced = new Map([
			['same', JSON.stringify(box('same'))],
			['moved', JSON.stringify(box('moved', 1))],
			['gone', JSON.stringify(box('gone'))]
		]);
		const d = diffDrawings(synced, [box('same'), box('moved', 2), box('new')]);
		expect(d.put.map((r) => r.id)).toEqual(['moved', 'new']);
		expect(d.del).toEqual(['gone']);
	});
});

function setup(over: Partial<Parameters<typeof createDrawingSync>[0]> = {}) {
	let records: DrawingRecord[] = [];
	const put = vi.fn(async (_key: string, _r: DrawingRecord) => {});
	const del = vi.fn(async (_key: string) => {});
	let n = 0;
	const newKey = () => `k${++n}`;
	const onError = vi.fn();
	const exclude = new Set<string>();
	const isExcluded = (id: string) => exclude.has(id);
	const sync = createDrawingSync({ all: () => records, canWrite: true, put, del, onError, newKey, isExcluded, ...over });
	return { sync, put, del, onError, exclude, set: (r: DrawingRecord[]) => (records = r) };
}

describe('createDrawingSync', () => {
	it('after seed, an unchanged chart sends nothing', async () => {
		const t = setup();
		t.set([box('a'), box('b')]);
		t.sync.seed([box('a'), box('b')]);
		await t.sync.flush();
		expect(t.put).not.toHaveBeenCalled();
		expect(t.del).not.toHaveBeenCalled();
	});

	it('never sends overlay ids', async () => {
		const t = setup();
		t.exclude.add('ov1');
		t.set([box('ov1'), box('mine')]);
		await t.sync.flush();
		expect(t.put.mock.calls.map(([, r]) => r.id)).toEqual(['mine']);
		t.set([box('mine')]);
		await t.sync.flush();
		expect(t.del).not.toHaveBeenCalled();
	});

	it('a viewer never writes', async () => {
		const t = setup({ canWrite: false });
		t.set([box('a')]);
		await t.sync.flush();
		expect(t.put).not.toHaveBeenCalled();
		expect(t.del).not.toHaveBeenCalled();
	});

	it('a failed put is retried on the next flush and clears the error', async () => {
		const t = setup();
		t.put.mockRejectedValueOnce(new Error('offline'));
		t.set([box('a')]);
		await t.sync.flush();
		expect(t.onError).toHaveBeenLastCalledWith(true);
		await t.sync.flush();
		expect(t.put).toHaveBeenCalledTimes(2);
		expect(t.onError).toHaveBeenLastCalledWith(false);
		await t.sync.flush();
		expect(t.put).toHaveBeenCalledTimes(2);
	});

	it('new drawings get a fresh server key, reused for edits and the delete; seeded ones keep their id', async () => {
		const t = setup();
		t.sync.seed([box('srv-1')]);
		t.set([box('srv-1', 5), box('dw-1')]);
		await t.sync.flush();
		expect(t.put.mock.calls.map(([k, r]) => [k, r.id])).toEqual([
			['srv-1', 'srv-1'],
			['k1', 'dw-1']
		]);
		t.set([box('srv-1', 5), box('dw-1', 9)]);
		await t.sync.flush();
		expect(t.put.mock.calls[2][0]).toBe('k1');
		t.set([box('srv-1', 5)]);
		await t.sync.flush();
		expect(t.del).toHaveBeenCalledWith('k1');
	});

	it('while failing it retries on its own after retryMs, then stops', async () => {
		vi.useFakeTimers();
		try {
			const t = setup({ retryMs: 5000 });
			t.put.mockRejectedValueOnce(new Error('deploy'));
			t.set([box('a')]);
			await t.sync.flush();
			expect(t.put).toHaveBeenCalledTimes(1);
			await vi.advanceTimersByTimeAsync(5000);
			expect(t.put).toHaveBeenCalledTimes(2);
			expect(t.onError).toHaveBeenLastCalledWith(false);
			await vi.advanceTimersByTimeAsync(20000);
			expect(t.put).toHaveBeenCalledTimes(2);
		} finally {
			vi.useRealTimers();
		}
	});

	it('a failed delete is retried', async () => {
		const t = setup();
		t.sync.seed([box('a')]);
		t.del.mockRejectedValueOnce(new Error('offline'));
		t.set([]);
		await t.sync.flush();
		await t.sync.flush();
		expect(t.del).toHaveBeenCalledTimes(2);
	});
});
