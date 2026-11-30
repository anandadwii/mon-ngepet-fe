import { describe, expect, it } from 'vitest';
import type { Signal, SignalDetail } from '#lib/api/types.ts';
import {
	computeBreakdown,
	computeCalendar,
	computeEquity,
	computeMetrics,
	jsonDiff,
	sessionOf
} from './metrics';

function row(p: Partial<SignalDetail>): SignalDetail {
	return {
		id: 1,
		created_at: '2026-11-20T03:00:00Z',
		source: 'bot-v4',
		mode: 'moderate',
		config_id: 32,
		engine: 'smc',
		shadow: false,
		direction: 'short',
		timeframe: 'M15',
		entry: 4096,
		sl: 4101,
		tp1: 4091,
		tp2: 4086,
		tp3: 4081,
		tp4: 4076,
		status: 'pending',
		outcome: null,
		triggered_at: null,
		closed_at: null,
		exit_price: null,
		r_net: null,
		r_net_v3: null,
		pnl_pips: null,
		tp_hits: [],
		shadow_reason: null,
		notes: null,
		mfe_pips: null,
		mae_pips: null,
		rr_planned: null,
		entry_reason: null,
		sl_reason: null,
		confluence: null,
		setup: null,
		tg_message_id: null,
		poi_identity: null,
		bias: null,
		review: null,
		...p
	};
}

const rows: Signal[] = [
	row({
		id: 1,
		status: 'closed',
		outcome: 'tp2',
		r_net: 1.21,
		r_net_v3: 2,
		pnl_pips: 60,
		mfe_pips: 80,
		mae_pips: 20,
		triggered_at: '2026-11-20T03:10:00Z',
		closed_at: '2026-11-20T05:00:00Z'
	}),
	row({
		id: 2,
		created_at: '2026-11-21T03:00:00Z',
		status: 'closed',
		outcome: 'loss',
		r_net: -1.09,
		r_net_v3: -1,
		pnl_pips: -50,
		mfe_pips: 10,
		mae_pips: 50,
		triggered_at: '2026-11-21T03:10:00Z',
		closed_at: '2026-11-21T04:00:00Z'
	}),
	row({ id: 3, created_at: '2026-11-22T03:00:00Z', status: 'cancelled', notes: 'expired' }),
	row({ id: 4, created_at: '2026-11-23T03:00:00Z', status: 'pending' })
];

describe('computeMetrics', () => {
	it('matches the spec definitions', () => {
		const m = computeMetrics(rows, 'bot-v4', 10);
		expect(m).toMatchObject({
			n: 4,
			filled: 2,
			open: 1,
			resolved: 3,
			closed: 2,
			wins: 1,
			losses: 1,
			flat: 0,
			win_rate: 0.5,
			low_sample: true
		});
		expect(m.total_r).toBeCloseTo(0.12);
		expect(m.expectancy_r).toBeCloseTo(0.04);
		expect(m.pips).toBeCloseTo(10);
		expect(m.avg_mfe_pips).toBeCloseTo(45);
		expect(m.avg_mae_pips).toBeCloseTo(35);
		expect(m.total_r_v3rule).toBeCloseTo(1);
	});

	it('win_rate is null with no closed rows', () => {
		expect(computeMetrics([rows[2], rows[3]], 'bot-v4', 10).win_rate).toBeNull();
	});

	it('expectancy_r is null with no resolved rows', () => {
		expect(computeMetrics([rows[3]], 'bot-v4', 10).expectancy_r).toBeNull();
	});

	it('total_r_v3rule is null for bot-v3', () => {
		const v3 = rows.map((r) => ({ ...r, source: 'bot-v3' as const }));
		expect(computeMetrics(v3, 'bot-v3', 10).total_r_v3rule).toBeNull();
	});
});

describe('computeEquity', () => {
	it('cumulates and tracks drawdown', () => {
		const { points, summary } = computeEquity([rows[1], rows[0]]);
		expect(points.map((p) => p.cum_r)).toEqual([1.21, 0.12]);
		expect(points.map((p) => p.drawdown)).toEqual([0, 1.09]);
		expect(summary.max_drawdown).toBeCloseTo(1.09);
		expect(summary.longest_losing_streak).toBe(1);
		expect(summary.n).toBe(2);
	});
});

describe('sessionOf', () => {
	it('buckets WIB hours', () => {
		expect(sessionOf('2026-11-27T07:00:00Z')).toBe('london');
		expect(sessionOf('2026-11-26T22:00:00Z')).toBe('asia');
		expect(sessionOf('2026-11-27T12:00:00Z')).toBe('new_york');
		expect(sessionOf('2026-11-27T21:59:00Z')).toBe('new_york');
	});
});

describe('computeBreakdown', () => {
	it('breakdown fixed domain is complete', () => {
		const hours = computeBreakdown(rows, 'bot-v4', 'hour', null, 10);
		expect(hours.map((c) => c.key)).toEqual(Array.from({ length: 24 }, (_, i) => String(i)));
		const days = computeBreakdown(rows, 'bot-v4', 'weekday', null, 10);
		expect(days.map((c) => c.key)).toEqual(['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']);
		// 03:00Z = 10:00 WIB
		expect(hours[10].n).toBe(4);
		expect(hours[10].low_sample).toBe(true);
	});
});

describe('computeCalendar', () => {
	it('returns only days with rows, keyed by WIB day', () => {
		const late = row({
			id: 5,
			created_at: '2026-11-24T18:00:00Z', // 25 Nov 01:00 WIB
			status: 'closed',
			r_net: 0.5
		});
		const days = computeCalendar([...rows, late], '2026-11', 10);
		expect(days.map((d) => d.date)).toEqual([
			'2026-11-20',
			'2026-11-21',
			'2026-11-22',
			'2026-11-23',
			'2026-11-25'
		]);
		expect(days[0]).toMatchObject({ n: 1, wins: 1, losses: 0, total_r: 1.21 });
	});
});

describe('jsonDiff', () => {
	it('dotted paths, arrays as whole values', () => {
		expect(jsonDiff({ a: { b: 1, c: [1] } }, { a: { b: 2, c: [1], d: true } })).toEqual([
			{ path: 'a.b', op: 'changed', old: 1, new: 2 },
			{ path: 'a.d', op: 'added', new: true }
		]);
	});
});
