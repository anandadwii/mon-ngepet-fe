import type { Direction, Engine, Mode, Outcome, Source } from '#lib/api/types.ts';

export type SignalFilters = {
	source: Source;
	mode?: Mode;
	config_id?: number;
	engine?: Engine;
	shadow: boolean;
	status?: 'open' | 'pending' | 'triggered' | 'closed' | 'cancelled';
	outcome?: Outcome;
	direction?: Direction;
	from?: string;
	to?: string;
	review?: 'valid' | 'invalid' | 'none';
	d1_bias?: 'with' | 'against';
};

const ONE_OF = {
	mode: ['safe', 'moderate', 'aggressive'],
	engine: ['smc', 'structure', 'fib'],
	status: ['open', 'pending', 'triggered', 'closed', 'cancelled'],
	outcome: ['win', 'loss', 'breakeven', 'partial', 'tp1', 'tp2', 'tp3', 'tp4'],
	direction: ['long', 'short'],
	review: ['valid', 'invalid', 'none'],
	d1_bias: ['with', 'against']
} as const;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function filtersFromUrl(u: URL): SignalFilters {
	const q = u.searchParams;
	const source: Source = q.get('source') === 'bot-v3' ? 'bot-v3' : 'bot-v4';
	const f: SignalFilters = { source, shadow: source === 'bot-v4' && q.get('shadow') === 'true' };
	for (const [k, opts] of Object.entries(ONE_OF) as [keyof typeof ONE_OF, readonly string[]][]) {
		const v = q.get(k);
		if (v && opts.includes(v)) (f as Record<string, unknown>)[k] = v;
	}
	if (source === 'bot-v3') {
		delete f.engine;
		delete f.review;
		delete f.d1_bias;
	}
	const cid = Number(q.get('config_id'));
	if (Number.isInteger(cid) && cid > 0) f.config_id = cid;
	for (const k of ['from', 'to'] as const) {
		const v = q.get(k);
		if (v && DAY.test(v)) f[k] = v;
	}
	return f;
}

export function filtersToQuery(f: SignalFilters): Record<string, string> {
	const out: Record<string, string> = {};
	for (const [k, v] of Object.entries(f)) {
		if (v == null || v === '' || (k === 'shadow' && v === false)) continue;
		out[k] = String(v);
	}
	return out;
}
