import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import type { BreakdownCell } from '#lib/api/types.ts';
import { mock } from '#lib/mocks/state.ts';
import Heatmap from './Heatmap.svelte';
import { dimOptions, keyLabel, toGrid } from './heatmap.ts';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const cell = (key: string, key2: string | null, n = 0): BreakdownCell => ({
	key, key2, n, wins: 0, losses: 0, win_rate: null, total_r: 0, expectancy_r: null, low_sample: n < 10
});

describe('heatmap helpers', () => {
	it('dimOptions drops v4-only dims on bot-v3', () => {
		expect(dimOptions('bot-v3')).not.toContain('engine');
		expect(dimOptions('bot-v3')).not.toContain('zone_kind');
		expect(dimOptions('bot-v4')).toContain('zone_kind');
	});

	it('keyLabel', () => {
		expect(keyLabel('hour', '7')).toBe('07');
		expect(keyLabel('session', 'new_york')).toBe('New York');
		expect(keyLabel('weekday', 'mon')).toBe('Mon');
		expect(keyLabel('direction', 'short')).toBe('Short');
		expect(keyLabel('zone_kind', 'FVG+OB')).toBe('FVG+OB');
	});

	it('toGrid keeps the API order', () => {
		const cells = DAYS.flatMap((d) => Array.from({ length: 24 }, (_, h) => cell(d, String(h), d === 'wed' && h === 14 ? 12 : 0)));
		const g = toGrid(cells);
		expect(g.rows).toEqual(DAYS);
		expect(g.cols).toHaveLength(24);
		expect(g.at('wed', '14')?.n).toBe(12);
		expect(g.at('wed', '99')).toBeNull();
	});
});

describe('Heatmap', () => {
	it('low-sample cells show n and are muted', async () => {
		mock.role = 'viewer';
		mock.userId = 1003;
		render(Heatmap, { scope: { source: 'bot-v4', mode: 'moderate', shadow: false } });
		const cells = await screen.findAllByTestId(/^cell-/);
		const low = cells.find((c) => c.dataset.low === 'true')!;
		expect(low.textContent).toMatch(/n=\d+/);
		expect(low.querySelector('[data-v]')!.classList.contains('text-muted-foreground')).toBe(true);
		expect(low.style.background).toBe('');
	});
});
