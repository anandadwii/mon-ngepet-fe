import type { CommandRequest } from '#lib/api/types.ts';

export type SizingKind = 'fixed' | 'riskPct';

// Mirrors bot/src/v4/exec/sizing.js (F11). UX only: the bot is authoritative.
const FIXED_MIN = 0.01;
const RISK_MAX = 2;

export function sizingError({ kind, value }: { kind: SizingKind; value: number }, maxLot: number): string | null {
	if (kind === 'fixed') {
		if (!Number.isFinite(value) || value < FIXED_MIN) return `fixed minimal ${FIXED_MIN} lot`;
		if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) return `fixed harus kelipatan ${FIXED_MIN}`;
		if (value > maxLot) return `fixed maksimal maxLot ${maxLot}`;
		return null;
	}
	if (!Number.isFinite(value) || value <= 0 || value > RISK_MAX) return `risk harus > 0 dan ≤ ${RISK_MAX} (%)`;
	return null;
}

export function sizingCommand(kind: SizingKind, value: number): Extract<CommandRequest, { type: 'set_sizing' }> {
	return { type: 'set_sizing', args: { kind, value } };
}

/** Lot for a sample SL, floored to 0.01 (as the bot floors volume). */
export function exampleLot({ kind, value }: { kind: SizingKind; value: number }, equity: number, contractSize = 100, slUsd = 5): number {
	if (kind === 'fixed') return value;
	const units = Math.floor((equity * value) / 100 / (slUsd * contractSize) / FIXED_MIN + 1e-9);
	return Number((units * FIXED_MIN).toFixed(2));
}
