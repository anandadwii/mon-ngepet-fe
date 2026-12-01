// The chart's studies, remembered per browser (spec: indicators are not shared in the DB).

export type SavedIndicator = { type: string; inputs: Record<string, unknown> };

export const INDICATORS_KEY = 'mon-ngepet.chart.indicators';

/** Vela adds these on its own (volume) or they are not studies the picker offers (vpvr). */
export const SKIP_TYPES = new Set(['volume', 'vpvr']);

export function loadIndicators(store: Pick<Storage, 'getItem'> | null): SavedIndicator[] {
	try {
		const v: unknown = JSON.parse(store?.getItem(INDICATORS_KEY) ?? '[]');
		if (!Array.isArray(v)) return [];
		return v
			.filter((x) => x && typeof x.type === 'string')
			.map((x) => ({ type: x.type, inputs: x.inputs && typeof x.inputs === 'object' ? x.inputs : {} }));
	} catch {
		return [];
	}
}

export function saveIndicators(store: Pick<Storage, 'setItem'> | null, list: SavedIndicator[]): void {
	try {
		store?.setItem(INDICATORS_KEY, JSON.stringify(list));
	} catch {
		/* storage blocked or full: the studies just won't come back */
	}
}

export function snapshotIndicators(
	handles: { nativeType?: string; inputValues(): Record<string, unknown> }[]
): SavedIndicator[] {
	return handles
		.filter((h) => h.nativeType && !SKIP_TYPES.has(h.nativeType))
		.map((h) => ({ type: h.nativeType!, inputs: h.inputValues() }));
}
