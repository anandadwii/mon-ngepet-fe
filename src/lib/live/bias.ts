import type { Bias, Mode, Status } from '#lib/api/types.ts';

const MODES: Mode[] = ['safe', 'moderate', 'aggressive'];
/** Two bot ticks: older bias means ticks are aborting (feed down) even if the heartbeat is fresh. */
const FRESH_MS = 120_000;

export type BiasRow = { label: string; bias: Bias | null };
export type BiasView = { rows: BiasRow[]; dim: boolean; asOf: string | null };

const same = (a: Bias | null, b: Bias | null) => JSON.stringify(a) === JSON.stringify(b);

export function biasView(s: Status): BiasView {
	const hb = s.v4.heartbeat;
	if (!hb) return { rows: [{ label: '', bias: null }], dim: true, asOf: null };
	const modes = MODES.map((m) => hb.payload.modes[m]);
	const biases = modes.map((r) => r?.bias ?? null);
	const rows = biases.every((b) => same(b, biases[0]))
		? [{ label: '', bias: biases[0] }]
		: MODES.map((m, i) => ({ label: m, bias: biases[i] }));
	const stamps = modes.map((r) => r?.bias_at ?? null);
	const asOf = stamps.some((t) => t == null) ? null : stamps.reduce((a, t) => (t! < a! ? t : a));
	const dim = hb.stale || asOf == null || Date.parse(s.server_time) - Date.parse(asOf) > FRESH_MS;
	return { rows, dim, asOf };
}
