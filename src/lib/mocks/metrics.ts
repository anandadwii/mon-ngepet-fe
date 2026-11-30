// Pure metric engine for the mock API (spec §7.2 and the contract's Metrics description).
import type {
	BreakdownCell,
	BreakdownDim,
	CalendarDay,
	DiffEntry,
	Equity,
	EquityPoint,
	Metrics,
	Signal,
	SignalDetail,
	Source, ReviewCounts } from '#lib/api/types.ts';
import { wibDay } from '#lib/format.ts';

const WIB_MS = 7 * 3600_000;
const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
const sum = (xs: number[]) => r6(xs.reduce((a, b) => a + b, 0));
const avg = (xs: number[]) => (xs.length ? r6(sum(xs) / xs.length) : null);
const num = (xs: (number | null | undefined)[]) => xs.filter((x): x is number => x != null);

const isResolved = (s: Signal) => s.status === 'closed' || s.status === 'cancelled';

function outcomes(rows: Signal[], source: Source): Metrics['outcomes'] {
	const o: Metrics['outcomes'] = {};
	const inc = (k: keyof Metrics['outcomes']) => (o[k] = (o[k] ?? 0) + 1);
	const v3 = source === 'bot-v3';
	const keys = v3
		? (['tp2', 'partial', 'loss', 'missed_tp1', 'expired'] as const)
		: ([
				'tp1',
				'tp2',
				'tp3',
				'tp4',
				'loss',
				'force_closed',
				'missed_tp1',
				'expired',
				'unresolved',
				'invalidated',
				'manual_closed'
			] as const);
	for (const k of keys) o[k] = 0;
	for (const s of rows) {
		if (s.status === 'closed') {
			if (!v3 && s.notes?.includes('manual close')) inc('manual_closed');
			const out = s.outcome;
			if (out === 'breakeven' || out === 'win') {
				if (!v3) inc('force_closed');
			} else if (out && out in o) inc(out as keyof Metrics['outcomes']);
		} else if (s.status === 'cancelled') {
			const reason = (['missed_tp1', 'expired', 'unresolved', 'invalidated'] as const).find((r) =>
				s.notes?.includes(r)
			);
			if (reason && reason in o) inc(reason);
		}
	}
	return o;
}

function reviewCounts(rows: Signal[]): ReviewCounts {
	const won = (s: Signal) => s.status === 'closed' && (s.r_net ?? 0) > 0; // the `wins` rule
	const by = (v: 'valid' | 'invalid') => rows.filter((s) => s.review?.verdict === v);
	return {
		reviewed: rows.filter((s) => s.review).length,
		valid: by('valid').length,
		invalid: by('invalid').length,
		valid_won: by('valid').filter(won).length,
		invalid_won: by('invalid').filter(won).length
	};
}

export function computeMetrics(rows: Signal[], source: Source, minSample: number): Metrics {
	const resolved = rows.filter(isResolved);
	const closed = rows.filter((s) => s.status === 'closed') as (Signal & Partial<SignalDetail>)[];
	const wins = closed.filter((s) => (s.r_net ?? 0) > 0).length;
	const losses = closed.filter((s) => (s.r_net ?? 0) < 0).length;
	const totalR = sum(num(resolved.map((s) => s.r_net)));
	return {
		n: rows.length,
		filled: rows.filter((s) => s.triggered_at != null).length,
		open: rows.filter((s) => s.status === 'pending' || s.status === 'triggered').length,
		resolved: resolved.length,
		closed: closed.length,
		wins,
		losses,
		flat: closed.length - wins - losses,
		win_rate: closed.length ? r6(wins / closed.length) : null,
		total_r: totalR,
		expectancy_r: resolved.length ? r6(totalR / resolved.length) : null,
		total_r_v3rule: source === 'bot-v4' ? sum(num(rows.map((s) => s.r_net_v3))) : null,
		pips: closed.length ? sum(num(closed.map((s) => s.pnl_pips))) : null,
		avg_mfe_pips: avg(num(closed.map((s) => s.mfe_pips))),
		avg_mae_pips: avg(num(closed.map((s) => s.mae_pips))),
		low_sample: rows.length < minSample,
		outcomes: outcomes(rows, source),
		review: source === 'bot-v4' ? reviewCounts(rows) : null
	};
}

export function computeEquity(rows: Signal[]): {
	points: EquityPoint[];
	summary: Omit<Equity['summary'], 'low_sample'>;
} {
	const at = (s: Signal) => s.closed_at ?? s.created_at;
	const used = rows
		.filter((s) => isResolved(s) && s.r_net != null)
		.sort((a, b) => at(a).localeCompare(at(b)) || a.id - b.id);
	let cum = 0;
	let peak = 0;
	let maxDd = 0;
	let streak = 0;
	let longest = 0;
	const points = used.map((s) => {
		const r = s.r_net as number;
		cum = r6(cum + r);
		peak = Math.max(peak, cum);
		const drawdown = r6(peak - cum);
		maxDd = Math.max(maxDd, drawdown);
		streak = r < 0 ? streak + 1 : 0;
		longest = Math.max(longest, streak);
		return { t: at(s), signal_id: s.id, r, cum_r: cum, drawdown };
	});
	return {
		points,
		summary: { n: points.length, total_r: cum, max_drawdown: maxDd, longest_losing_streak: longest }
	};
}

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function wibHour(iso: string): number {
	return new Date(Date.parse(iso) + WIB_MS).getUTCHours();
}

export function sessionOf(iso: string): 'asia' | 'london' | 'new_york' {
	const h = wibHour(iso);
	if (h >= 5 && h < 14) return 'asia';
	if (h >= 14 && h < 19) return 'london';
	return 'new_york';
}

function keyOf(s: Signal, dim: BreakdownDim): string | null | undefined {
	switch (dim) {
		case 'hour':
			return String(wibHour(s.created_at));
		case 'weekday':
			return WEEKDAYS[(new Date(Date.parse(s.created_at) + WIB_MS).getUTCDay() + 6) % 7];
		case 'session':
			return sessionOf(s.created_at);
		case 'direction':
			return s.direction;
		case 'engine':
			return s.engine;
		case 'zone_kind': {
			const kinds = (s as Partial<SignalDetail>).confluence?.items[0]?.kinds;
			return kinds?.length ? kinds.join('+') : null;
		}
	}
}

const FIXED: Partial<Record<BreakdownDim, string[]>> = {
	hour: Array.from({ length: 24 }, (_, i) => String(i)),
	weekday: WEEKDAYS,
	session: ['asia', 'london', 'new_york'],
	direction: ['long', 'short']
};

function domain(rows: Signal[], dim: BreakdownDim): string[] {
	const fixed = FIXED[dim];
	if (fixed) return fixed;
	const seen: string[] = [];
	for (const s of rows) {
		const k = keyOf(s, dim);
		if (k != null && !seen.includes(k)) seen.push(k);
	}
	return seen.sort();
}

function cell(key: string, key2: string | null, rows: Signal[], minSample: number): BreakdownCell {
	const m = computeMetrics(rows, 'bot-v4', minSample);
	return {
		key,
		key2,
		n: m.n,
		wins: m.wins,
		losses: m.losses,
		win_rate: m.win_rate,
		total_r: m.total_r,
		expectancy_r: m.expectancy_r,
		low_sample: m.low_sample
	};
}

export function computeBreakdown(
	rows: Signal[],
	_source: Source,
	dim: BreakdownDim,
	dim2: BreakdownDim | null,
	minSample: number
): BreakdownCell[] {
	const keys = domain(rows, dim);
	const keys2 = dim2 ? domain(rows, dim2) : [null];
	const cells: BreakdownCell[] = [];
	for (const k of keys)
		for (const k2 of keys2) {
			const sub = rows.filter(
				(s) => keyOf(s, dim) === k && (dim2 == null || keyOf(s, dim2) === k2)
			);
			cells.push(cell(k, k2, sub, minSample));
		}
	return cells;
}

export function computeCalendar(rows: Signal[], month: string, minSample: number): CalendarDay[] {
	const byDay = new Map<string, Signal[]>();
	for (const s of rows) {
		const d = wibDay(s.created_at);
		if (!d.startsWith(month)) continue;
		if (!byDay.has(d)) byDay.set(d, []);
		byDay.get(d)!.push(s);
	}
	return [...byDay.keys()].sort().map((date) => {
		const m = computeMetrics(byDay.get(date)!, 'bot-v4', minSample);
		return {
			date,
			n: m.n,
			wins: m.wins,
			losses: m.losses,
			total_r: m.total_r,
			low_sample: m.low_sample
		};
	});
}

const isObj = (v: unknown): v is Record<string, unknown> =>
	typeof v === 'object' && v !== null && !Array.isArray(v);

export function jsonDiff(a: unknown, b: unknown, prefix = ''): DiffEntry[] {
	if (!isObj(a) || !isObj(b)) {
		return JSON.stringify(a) === JSON.stringify(b)
			? []
			: [{ path: prefix, op: 'changed', old: a, new: b }];
	}
	const out: DiffEntry[] = [];
	const p = (k: string) => (prefix ? `${prefix}.${k}` : k);
	for (const k of Object.keys(a)) {
		if (!(k in b)) out.push({ path: p(k), op: 'removed', old: a[k] });
		else out.push(...jsonDiff(a[k], b[k], p(k)));
	}
	for (const k of Object.keys(b)) if (!(k in a)) out.push({ path: p(k), op: 'added', new: b[k] });
	return out;
}
