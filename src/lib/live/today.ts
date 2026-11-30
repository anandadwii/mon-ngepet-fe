import type { Mode, Signal, Source } from '#lib/api/types.ts';
import { todayWib, wibDay } from '#lib/format.ts';

// ponytail: mirrors the server's minimum sample (mocks/handlers MIN_SAMPLE); read it from the API if it ever becomes configurable.
export const MIN_SAMPLE = 10;

const SOURCES: Source[] = ['bot-v4', 'bot-v3'];
const MODES: Mode[] = ['safe', 'moderate', 'aggressive'];

export type CloseGroup = {
	source: Source;
	mode: Mode;
	/** Closed rows, newest close first. Each carries its own pnl_pips (one exit per signal). */
	rows: Signal[];
	/** Number of closed rows (cancelled ones carry no pips and are not counted). */
	n: number;
	pips: number;
	cancelled: number;
};

/**
 * Signals that closed or were cancelled today (WIB), grouped per bot then mode.
 * Never sums across bots or modes; shadow rows are expected to be filtered out by the query.
 */
export function todayCloses(rows: Signal[], nowMs: number): CloseGroup[] {
	const today = todayWib(nowMs);
	const done = rows.filter(
		(r) => (r.status === 'closed' || r.status === 'cancelled') && r.closed_at && wibDay(r.closed_at) === today
	);
	const groups: CloseGroup[] = [];
	for (const source of SOURCES)
		for (const mode of MODES) {
			const mine = done.filter((r) => r.source === source && r.mode === mode);
			if (!mine.length) continue;
			const closed = mine
				.filter((r) => r.status === 'closed')
				.sort((a, b) => b.closed_at!.localeCompare(a.closed_at!));
			groups.push({
				source,
				mode,
				rows: closed,
				n: closed.length,
				pips: closed.reduce((a, r) => a + (r.pnl_pips ?? 0), 0),
				cancelled: mine.length - closed.length
			});
		}
	return groups;
}

export function outcomeLabel(o: Signal['outcome']): string {
	if (o == null) return '—';
	if (o.startsWith('tp')) return o.toUpperCase();
	if (o === 'breakeven') return 'BE';
	return o.charAt(0).toUpperCase() + o.slice(1);
}
