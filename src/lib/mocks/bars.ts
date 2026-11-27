// Deterministic XAUUSD bars for the mock: a smooth wave around 4090 plus per-time noise.
import type { Bar, Timeframe } from '#lib/api/types.ts';

export const TF_SEC: Record<Timeframe, number> = {
	M1: 60,
	M5: 300,
	M15: 900,
	M30: 1800,
	H1: 3600,
	H4: 14400,
	D1: 86400
};

function noise(seed: number): number {
	let t = (seed ^ 0x9e3779b9) >>> 0;
	t = Math.imul(t ^ (t >>> 16), 0x85ebca6b);
	t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
	return (((t ^ (t >>> 16)) >>> 0) / 4294967296) * 2 - 1;
}

const TAU = Math.PI * 2;

/** Mid price at unix second `t`. */
export function priceAt(t: number): number {
	const wave =
		25 * Math.sin((TAU * t) / (5 * 86400)) +
		6 * Math.sin((TAU * t) / (7 * 3600)) +
		1.5 * Math.sin((TAU * t) / (37 * 60));
	return 4090 + wave + 0.4 * noise(Math.floor(t / 60));
}

const r2 = (x: number) => Math.round(x * 100) / 100;

/** Bar opening at `openSec`; closes at `closeSec` (defaults to the full bar). */
export function barAt(tf: Timeframe, openSec: number, closeSec = openSec + TF_SEC[tf]): Bar {
	const o = priceAt(openSec);
	const c = priceAt(closeSec);
	const k = 0.3 * Math.sqrt(TF_SEC[tf] / 60);
	const salt = openSec + TF_SEC[tf];
	const h = Math.max(o, c) + Math.abs(noise(salt)) * k;
	const l = Math.min(o, c) - Math.abs(noise(salt + 7)) * k;
	const v = Math.round(100 + Math.abs(noise(salt + 13)) * 50 * Math.sqrt(TF_SEC[tf] / 60));
	return [openSec, r2(o), r2(h), r2(l), r2(c), v];
}
