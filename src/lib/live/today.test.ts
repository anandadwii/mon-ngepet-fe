import { describe, expect, it } from 'vitest';
import type { Signal } from '#lib/api/types.ts';
import { outcomeLabel, todayCloses } from './today';

// 29 Nov 2026 10:00 WIB
const NOW = Date.parse('2026-11-29T03:00:00Z');

function sig(p: Partial<Signal>): Signal {
	return {
		id: 1,
		source: 'bot-v4',
		mode: 'moderate',
		status: 'closed',
		closed_at: '2026-11-29T02:00:00Z',
		pnl_pips: 10,
		...p
	} as Signal;
}

describe('todayCloses (runs under TZ=America/New_York)', () => {
	it('keeps only closes on the WIB day, grouped per bot and mode, never summed across them', () => {
		const g = todayCloses(
			[
				sig({ id: 1, pnl_pips: 42 }),
				sig({ id: 2, pnl_pips: -18.5, closed_at: '2026-11-29T02:30:00Z' }),
				// 28 Nov 23:59 WIB: yesterday
				sig({ id: 3, closed_at: '2026-11-28T16:59:00Z' }),
				// 29 Nov 00:01 WIB: today, though still 28 Nov in UTC
				sig({ id: 4, mode: 'safe', closed_at: '2026-11-28T17:01:00Z', pnl_pips: 0 }),
				sig({ id: 5, status: 'cancelled', pnl_pips: null }),
				sig({ id: 6, source: 'bot-v3', pnl_pips: 7 }),
				sig({ id: 7, status: 'triggered', closed_at: null })
			],
			NOW
		);
		expect(g.map((x) => `${x.source}/${x.mode}`)).toEqual(['bot-v4/safe', 'bot-v4/moderate', 'bot-v3/moderate']);
		const mod = g[1];
		expect(mod.rows.map((r) => r.id)).toEqual([2, 1]);
		expect(mod.n).toBe(2);
		expect(mod.pips).toBeCloseTo(23.5);
		expect(mod.cancelled).toBe(1);
		expect(g[2].pips).toBe(7);
	});

	it('empty day gives no groups', () => {
		expect(todayCloses([sig({ closed_at: '2026-11-27T02:00:00Z' })], NOW)).toEqual([]);
	});

	it('outcomeLabel', () => {
		expect(outcomeLabel('tp3')).toBe('TP3');
		expect(outcomeLabel('breakeven')).toBe('BE');
		expect(outcomeLabel('loss')).toBe('Loss');
	});
});
