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

// Mirrors the bot's BOUNDS + LOCKED (trading-analysis/bot/src/v4/configs.js). Unknown keys fall back to the raw path.
const LABELS: Record<string, string> = {
	'engines.smc.enabled': 'Enabled',
	'engines.smc.confirm': 'Confirmation',
	'engines.smc.biasTfs': 'Bias timeframes',
	'engines.smc.entryMode': 'Entry mode',
	'engines.smc.expiryMinutes': 'Order expiry (min)',
	'engines.smc.poiProximityUsd': 'POI proximity (USD)',
	'engines.smc.poiMaxAgeHours': 'POI max age (h)',
	'engines.smc.poiKinds': 'POI kinds',
	'engines.smc.poiTfs': 'POI timeframes',
	'engines.smc.strictSweepSide': 'Strict sweep side',
	'engines.smc.poiPdFilter': 'Premium/discount filter',
	'engines.smc.displacementAtr': 'Displacement (ATR)',
	'engines.smc.sweepLookbackM5': 'Sweep lookback (M5 bars)',
	'engines.smc.confirmWindowM5': 'Confirm window (M5 bars)',
	'engines.structure.enabled': 'Enabled',
	'engines.structure.tfs': 'Timeframes',
	'engines.structure.levelHalfWidthUsd': 'Level half-width (USD)',
	'engines.structure.liqLookUsd': 'Liquidity look (USD)',
	'engines.structure.proximityUsd': 'Proximity (USD)',
	'engines.structure.entryMode': 'Entry mode',
	'engines.structure.expiryMinutes': 'Order expiry (min)',
	'engines.structure.confirmWindowM5': 'Confirm window (M5 bars)',
	'engines.fib.enabled': 'Enabled',
	'engines.fib.tfs': 'Timeframes',
	'engines.fib.entryRatio': 'Entry ratio',
	'engines.fib.proximityUsd': 'Proximity (USD)',
	'engines.fib.expiryMinutes': 'Order expiry (min)',
	'engines.amd.enabled': 'Enabled',
	'engines.amd.binUsd': 'Bin size (USD)',
	'engines.amd.cutoffNyHour': 'Cutoff (NY hour)',
	'engines.amd.expiryMinutes': 'Order expiry (min)',
	'engines.priority': 'Engine priority',
	'confluence.bandUsd': 'Band (USD)',
	'confluence.minConfluence': 'Minimum confluence',
	'gates.cooldownAfterLossMin': 'Cooldown after loss (min)',
	'gates.spendZoneOnLoss': 'Spend zone on loss',
	'risk.stopMode': 'Stop mode',
	'risk.stopAtrMultiple': 'Stop (ATR multiple)',
	'risk.minStopAtrMultiple': 'Minimum stop (ATR multiple)',
	'risk.slUsd': 'Stop loss (USD)',
	'risk.costR': 'Cost (R)',
	'zones.kinds': 'Zone kinds',
	'zones.zoneMaxAgeHours': 'Zone max age (h)',
	exit: 'Exit ladder'
};
const GROUPS: Record<string, string> = { smc: 'SMC', structure: 'Structure', fib: 'Fib', amd: 'AMD', engines: 'Engines' };
const ORDER = ['SMC', 'Structure', 'Fib', 'AMD', 'Engines', 'Confluence', 'Gates', 'Risk', 'Zones', 'Exit'];
/** Sort index for a group name; unknown groups go last. */
export const groupRank = (g: string) => (ORDER.indexOf(g) + ORDER.length + 1) % (ORDER.length + 1);

export const labelOf = (path: string) => LABELS[path] ?? path;

/** `engines.smc.x` → SMC, `engines.priority` → Engines, `risk.x` → Risk. */
export function groupOf(path: string): string {
	const s = path.split('.');
	const k = s[0] === 'engines' && s.length > 2 ? s[1] : s[0];
	return GROUPS[k] ?? k.charAt(0).toUpperCase() + k.slice(1);
}

/** Labels array options like `["H4","H1"]` as `H4 + H1`. */
export function optionLabel(o: unknown): string {
	return Array.isArray(o) ? o.join(' + ') : String(o);
}
