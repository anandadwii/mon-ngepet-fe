export const KEY_PARAMS = [
	'confluence.minConfluence',
	'engines.priority',
	'risk.stopMode',
	'exit.tps',
	'engines.fib.entryRatio',
	'engines.smc.enabled',
	'engines.structure.enabled',
	'engines.fib.enabled'
];

export function getPath(obj: object, path: string): unknown {
	return path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | null)?.[k], obj);
}

export function fmtValue(v: unknown): string {
	return typeof v === 'string' ? v : JSON.stringify(v);
}

type Tp = { r: number; pct: number };
const isLadder = (v: unknown): v is Tp[] =>
	Array.isArray(v) && v.every((t) => typeof t?.r === 'number' && typeof t?.pct === 'number');

export function paramSummary(params: object): { path: string; value: string }[] {
	return KEY_PARAMS.flatMap((path) => {
		const v = getPath(params, path);
		if (v === undefined) return [];
		const value = path === 'exit.tps' && isLadder(v) ? v.map((t) => `${t.r}R ${t.pct}%`).join(' · ') : fmtValue(v);
		return [{ path, value }];
	});
}
