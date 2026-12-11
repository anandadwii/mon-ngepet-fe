import { describe, expect, it } from 'vitest';
import type { Metrics, PerformanceSummary } from '#lib/api/types.ts';
import { compareRows } from './compare.ts';

const m = (p: Partial<Metrics>): Metrics => ({
	n: 0, filled: 0, open: 0, resolved: 0, closed: 0, wins: 0, losses: 0, flat: 0,
	win_rate: null, total_r: 0, expectancy_r: null, total_r_v3rule: 0, pips: null,
	avg_mfe_pips: null, avg_mae_pips: null, low_sample: false, outcomes: {}, review: null, ...p
});
const row = (key: string, metrics: Metrics): PerformanceSummary['rows'][number] => ({ key, start: null, config_id: null, metrics });

describe('compareRows', () => {
	const rows = [
		row('safe', m({ n: 12, filled: 9, losses: 3, total_r: 2.5, total_r_v3rule: 3, expectancy_r: 0.21, outcomes: { tp1: 4, tp2: 2 }, review: { reviewed: 6, valid: 5, invalid: 1, valid_won: 3, invalid_won: 0 } })),
		row('aggressive', m({ n: 30, total_r: -1.2, review: { reviewed: 0, valid: 0, invalid: 0, valid_won: 0, invalid_won: 0 } }))
	];
	const out = compareRows(rows);
	const get = (metric: string) => out.find((r) => r.metric === metric)!;

	it('lists the metrics in a fixed order', () => {
		expect(out.map((r) => r.metric)).toEqual([
			'Signals', 'Filled', 'TP1', 'TP2', 'TP3', 'TP4', 'Losses', 'Total R', 'Total R (v3 rule)', 'Expectancy R',
			'Reviewed', 'Valid', 'Invalid', 'Valid → won', 'Invalid → won'
		]);
	});
	it('formats counts, R and ratios', () => {
		expect(get('Signals')).toEqual({ metric: 'Signals', safe: '12', moderate: '—', aggressive: '30' });
		expect(get('TP1').safe).toBe('4');
		expect(get('TP3').safe).toBe('0');
		expect(get('Total R').safe).toBe('+2.50R');
		expect(get('Valid → won').safe).toBe('3/5 (60%)');
		expect(get('Invalid → won').safe).toBe('0/1 (0%)');
		expect(get('Valid → won').aggressive).toBe('—');
	});
	it('a mode missing from the response is — everywhere', () => {
		expect(out.every((r) => r.moderate === '—')).toBe(true);
	});
});
