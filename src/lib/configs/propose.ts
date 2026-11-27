import type { ConfigModeGroup, EditableKey } from '#lib/api/types.ts';

export { getPath } from './summary.ts';

export type Tp = { r: number; pct: number };
export type ExitValue = { tps: Tp[]; stopSteps?: string[] };

/** UX only: the bot's refusal message is the authority (spec §7.10). */
export function clientCheck(d: EditableKey, v: unknown): string | null {
	switch (d.kind) {
		case 'num':
			return typeof v === 'number' && Number.isFinite(v) && v >= (d.lo ?? -Infinity) && v <= (d.hi ?? Infinity)
				? null
				: `Must be between ${d.lo} and ${d.hi}`;
		case 'int':
			return Number.isInteger(v) && (v as number) >= (d.lo ?? -Infinity) && (v as number) <= (d.hi ?? Infinity)
				? null
				: `Must be a whole number between ${d.lo} and ${d.hi}`;
		case 'subset':
			return Array.isArray(v) && v.length > 0 ? null : 'Pick at least one';
		case 'permutation': {
			const opts = (d.options ?? []).map(String).sort().join();
			return Array.isArray(v) && v.map(String).sort().join() === opts ? null : 'Keep every engine in the order';
		}
		case 'exit': {
			const tps = (v as ExitValue | null)?.tps;
			if (!Array.isArray(tps) || tps.length === 0) return 'Add at least one take-profit';
			if (tps.reduce((a, t) => a + Number(t.pct), 0) !== 100) return 'Percentages must add up to 100';
			if (tps.some((t, i) => i > 0 && Number(t.r) <= Number(tps[i - 1].r))) return 'R must increase at every step';
			return null;
		}
		default:
			return null;
	}
}

export function replaceWarning(group: ConfigModeGroup): string | null {
	const p = group.proposed[0];
	if (!p) return null;
	return `This proposal replaces #${p.id} (${p.rationale ?? 'no rationale'}) — #${p.id} will be rejected automatically.`;
}

/** Labels array options like `["H4","H1"]` as `H4 + H1`. */
export function optionLabel(o: unknown): string {
	return Array.isArray(o) ? o.join(' + ') : String(o);
}
