import type { Mode, Signal, Status } from '#lib/api/types.ts';

export type Change = 'new' | 'updated';

const key = (s: Signal) => `${s.source}:${s.id}`;
const sig = (s: Signal) => [s.status, s.outcome, s.r_net, s.sl, s.tp_hits.length].join('|');

/** What moved between two refreshes. The first load (prev = null) highlights nothing. */
export function diffSignals(prev: Signal[] | null, next: Signal[]): Map<string, Change> {
	const out = new Map<string, Change>();
	if (!prev) return out;
	const before = new Map(prev.map((s) => [key(s), sig(s)]));
	for (const s of next) {
		const was = before.get(key(s));
		if (was == null) out.set(key(s), 'new');
		else if (was !== sig(s)) out.set(key(s), 'updated');
	}
	return out;
}

/** Modes whose live count or pause flag changed. */
export function diffModes(prev: Status | null, next: Status): Set<Mode> {
	const out = new Set<Mode>();
	const a = prev?.v4.heartbeat?.payload.modes;
	const b = next.v4.heartbeat?.payload.modes;
	if (!a || !b) return out;
	for (const m of Object.keys(b) as Mode[]) {
		if (a[m]?.live !== b[m].live || a[m]?.paused !== b[m].paused) out.add(m);
	}
	return out;
}

export const changeKey = key;
