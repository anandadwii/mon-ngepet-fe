import type { Metrics, Mode, PerformanceSummary } from '#lib/api/types.ts';
import { signedR } from '#lib/format.ts';

export const MODES: Mode[] = ['safe', 'moderate', 'aggressive'];
export type CompareRow = { metric: string } & Record<Mode, string>;

const ratio = (won: number, of: number) => (of ? `${won}/${of} (${Math.round((won / of) * 100)}%)` : '–');
const count = (n: number | undefined) => String(n ?? 0);

const METRICS: [string, (m: Metrics) => string][] = [
	['Signals', (m) => String(m.n)],
	['Filled', (m) => String(m.filled)],
	['TP1', (m) => count(m.outcomes.tp1)],
	['TP2', (m) => count(m.outcomes.tp2)],
	['TP3', (m) => count(m.outcomes.tp3)],
	['TP4', (m) => count(m.outcomes.tp4)],
	['Losses', (m) => String(m.losses)],
	['Total R', (m) => signedR(m.total_r)],
	['Total R (v3 rule)', (m) => signedR(m.total_r_v3rule)],
	['Expectancy R', (m) => signedR(m.expectancy_r)],
	['Reviewed', (m) => (m.review ? String(m.review.reviewed) : '–')],
	['Valid', (m) => (m.review ? String(m.review.valid) : '–')],
	['Invalid', (m) => (m.review ? String(m.review.invalid) : '–')],
	['Valid → won', (m) => (m.review ? ratio(m.review.valid_won, m.review.valid) : '–')],
	['Invalid → won', (m) => (m.review ? ratio(m.review.invalid_won, m.review.invalid) : '–')]
];

/** One row per metric, one column per mode; a mode missing from the response is '–'. Never a total. */
export function compareRows(rows: PerformanceSummary['rows']): CompareRow[] {
	const by = new Map(rows.map((r) => [r.key, r.metrics]));
	return METRICS.map(([metric, f]) => {
		const out = { metric } as CompareRow;
		for (const mode of MODES) {
			const m = by.get(mode);
			out[mode] = m ? f(m) : '–';
		}
		return out;
	});
}
