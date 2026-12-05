import { describe, expect, it } from 'vitest';
import type { Signal, Status } from '#lib/api/types.ts';
import { diffModes, diffSignals } from './changes.ts';

const sig = (id: number, status = 'open', r_net: number | null = null) =>
	({ id, source: 'bot-v4', status, outcome: null, r_net, sl: 1, tp_hits: [] }) as unknown as Signal;
const st = (live: number, paused = false) =>
	({ v4: { heartbeat: { payload: { modes: { safe: { live, paused } } } } } }) as unknown as Status;

describe('diffSignals', () => {
	it('first load highlights nothing', () => expect(diffSignals(null, [sig(1)]).size).toBe(0));
	it('flags new and updated rows, ignores unchanged', () => {
		const d = diffSignals([sig(1), sig(2)], [sig(1), sig(2, 'triggered'), sig(3)]);
		expect([...d]).toEqual([
			['bot-v4:2', 'updated'],
			['bot-v4:3', 'new']
		]);
	});
});

describe('diffModes', () => {
	it('flags a changed live count', () => expect([...diffModes(st(1), st(2))]).toEqual(['safe']));
	it('quiet when nothing moved', () => expect(diffModes(st(1), st(1)).size).toBe(0));
});
