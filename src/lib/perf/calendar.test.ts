import { describe, expect, it } from 'vitest';
import { dayFill, monthGrid } from './calendar.ts';

describe('monthGrid', () => {
	it('Monday-first weeks', () => {
		const g = monthGrid('2026-11');
		expect(g[0]).toEqual([null, null, null, null, null, null, '2026-11-01']);
		expect(g[g.length - 1]).toContain('2026-11-30');
		for (const w of g) expect(w).toHaveLength(7);
	});
});

describe('dayFill', () => {
	it('neutral at 0', () => expect(dayFill(0, 2)).toBe('var(--card)'));
	it('positive at the max tint', () => expect(dayFill(2, 2)).toContain('var(--pos) 22%'));
	it('negative scales with the loss', () => expect(dayFill(-1, 2)).toContain('var(--neg) 11%'));
});
