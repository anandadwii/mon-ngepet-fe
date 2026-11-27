import type { SignalDetail } from '#lib/api/types.ts';
import { signedR } from '#lib/format.ts';

export type TimelineItem = { label: string; at: string; detail?: string };

export function timeline(s: SignalDetail): TimelineItem[] {
	const items: TimelineItem[] = [{ label: 'Issued', at: s.created_at }];
	if (s.triggered_at) items.push({ label: 'Filled', at: s.triggered_at });
	for (const h of s.tp_hits) items.push({ label: `TP${h.k} hit`, at: h.at });
	if (s.status === 'closed')
		items.push({
			label: `Closed · ${s.outcome ?? '—'} · ${signedR(s.r_net)}`,
			at: s.closed_at ?? s.created_at
		});
	else if (s.status === 'cancelled') items.push({ label: 'Cancelled', at: s.closed_at ?? s.created_at });
	if (s.notes) items[items.length - 1].detail = s.notes;
	return items;
}
