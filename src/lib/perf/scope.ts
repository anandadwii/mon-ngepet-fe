import type { Engine, Mode, Source } from '#lib/api/types.ts';

export type PerfScope = {
	source: Source;
	mode: Mode;
	config_id?: number;
	engine?: Engine;
	shadow: boolean;
	from?: string;
	to?: string;
};

const MODES: Mode[] = ['safe', 'moderate', 'aggressive'];
const ENGINES: Engine[] = ['smc', 'structure', 'fib'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function scopeFromUrl(u: URL): PerfScope {
	const q = u.searchParams;
	const source: Source = q.get('source') === 'bot-v3' ? 'bot-v3' : 'bot-v4';
	const mode = q.get('mode') as Mode;
	const s: PerfScope = {
		source,
		mode: MODES.includes(mode) ? mode : 'moderate',
		shadow: source === 'bot-v4' && q.get('shadow') === 'true'
	};
	const cid = Number(q.get('config_id'));
	if (Number.isInteger(cid) && cid > 0) s.config_id = cid;
	const engine = q.get('engine') as Engine;
	if (source === 'bot-v4' && ENGINES.includes(engine)) s.engine = engine;
	for (const k of ['from', 'to'] as const) {
		const v = q.get(k);
		if (v && DAY.test(v)) s[k] = v;
	}
	return s;
}

export function scopeToQuery(s: PerfScope): Record<string, string> {
	const out: Record<string, string> = {};
	for (const [k, v] of Object.entries(s)) {
		if (v == null || v === '' || (k === 'shadow' && v === false)) continue;
		out[k] = String(v);
	}
	return out;
}
