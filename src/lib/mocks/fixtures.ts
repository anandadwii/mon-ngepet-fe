// Deterministic mock data for the MSW API. Range 2026-11-06 … 2026-11-27 WIB.
import type {
	ChartDrawing,
	AuditEntry,
	BotSettings,
	Command,
	Config,
	Direction,
	EditableDescriptor,
	Engine,
	Execution,
	HeartbeatPayload,
	TradeSwitch,
	Mode,
	Outcome,
	SignalDetail,
	Source,
	User
} from '#lib/api/types.ts';

export type ConfigRow = Omit<Config, 'diff_vs_parent' | 'perf'>;

export type MockDb = {
	signals: SignalDetail[];
	configs: { v3: ConfigRow[]; v4: ConfigRow[] };
	users: User[];
	audit: AuditEntry[];
	commands: Command[];
	settings: BotSettings;
	heartbeat: HeartbeatPayload;
	editable: EditableDescriptor['editable'];
	locked: string[];
	startedAt: string;
	drawings: ChartDrawing[];
	trade: TradeSwitch;
	executions: Execution[];
};

/** Fixed "now" the fixture timeline is built around (27 Nov 2026 14:15 WIB). */
export const FIXTURE_NOW = '2026-11-27T07:15:00Z';

const MODES: Mode[] = ['safe', 'moderate', 'aggressive'];
const H = 3600_000;
const RANGE_START = Date.parse('2026-11-05T17:00:00Z'); // 6 Nov 00:00 WIB
const RANGE_END = Date.parse('2026-11-26T23:00:00Z'); // 27 Nov 06:00 WIB, last resolved issue time
const NOW = Date.parse(FIXTURE_NOW);

function mulberry32(seed: number) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const iso = (ms: number) => new Date(Math.round(ms / 1000) * 1000).toISOString();
const r2 = (x: number) => Math.round(x * 100) / 100;
const r1 = (x: number) => Math.round(x * 10) / 10;

const LADDER = [
	{ r: 1, pct: 50 },
	{ r: 2, pct: 30 },
	{ r: 3, pct: 10 },
	{ r: 4, pct: 10 }
];

function v4Params(mode: Mode, over: { minConfluence?: number; entryRatio?: number } = {}) {
	return {
		engines: {
			priority: ['smc', 'structure', 'fib'],
			smc: { enabled: true, biasTfs: mode === 'aggressive' ? ['H1'] : ['H4', 'H1'] },
			structure: { enabled: true },
			fib: { enabled: mode !== 'safe', entryRatio: over.entryRatio ?? 0.618 }
		},
		confluence: {
			minConfluence: over.minConfluence ?? ({ safe: 3, moderate: 2, aggressive: 1 } as Record<Mode, number>)[mode]
		},
		zones: { kinds: ['OB', 'FVG', 'BREAKER', 'SD'] },
		risk: { stopMode: 'zone', slUsd: 5, costR: 0.05 },
		exit: { tps: LADDER, stopSteps: ['entry', 'tp1', 'tp2'] }
	};
}

function buildConfigs(): { v3: ConfigRow[]; v4: ConfigRow[] } {
	const v4: ConfigRow[] = [];
	const v3: ConfigRow[] = [];
	MODES.forEach((mode, i) => {
		const retiredId = 21 + i;
		const activeId = 31 + i;
		v4.push({
			id: retiredId,
			version: 'v4',
			mode,
			status: 'retired',
			parent_id: null,
			created_by: 'seed',
			rationale: 'initial v4 seed',
			created_at: '2026-11-01T02:00:00Z',
			activated_at: '2026-11-01T02:00:00Z',
			params: v4Params(mode, { minConfluence: ({ safe: 3, moderate: 3, aggressive: 2 } as Record<Mode, number>)[mode] })
		});
		v4.push({
			id: activeId,
			version: 'v4',
			mode,
			status: 'active',
			parent_id: retiredId,
			created_by: 'agent',
			rationale: 'lower confluence floor after week-1 review',
			created_at: '2026-11-15T03:00:00Z',
			activated_at: '2026-11-15T03:30:00Z',
			params: v4Params(mode)
		});
		v3.push({
			id: 11 + i,
			version: 'v3',
			mode,
			status: 'active',
			parent_id: null,
			created_by: 'seed',
			rationale: 'v3 frozen config',
			created_at: '2026-11-01T01:00:00Z',
			activated_at: '2026-11-01T01:00:00Z',
			params: { minRR: 2, htf: 'H4', ltf: 'M15', sweepRequired: mode === 'safe' }
		});
	});
	v4.push({
		id: 30,
		version: 'v4',
		mode: 'moderate',
		status: 'rejected',
		parent_id: 22,
		created_by: 'user',
		rationale: 'try minConfluence 1 — via web by Budi',
		created_at: '2026-11-12T04:00:00Z',
		activated_at: null,
		params: v4Params('moderate', { minConfluence: 1 })
	});
	v4.push({
		id: 34,
		version: 'v4',
		mode: 'moderate',
		status: 'proposed',
		parent_id: 32,
		created_by: 'user',
		rationale: 'deeper fib entries had better MAE last week — via web by Ana',
		created_at: '2026-11-26T05:00:00Z',
		activated_at: null,
		params: v4Params('moderate', { entryRatio: 0.705 })
	});
	return { v3, v4 };
}

type Gen = {
	source: Source;
	mode: Mode;
	shadow: boolean;
	createdMs: number;
	state: 'resolved' | 'pending' | 'triggered';
};

const V4_OUTCOMES: [Outcome | 'cancel', number][] = [
	['loss', 0.38],
	['tp1', 0.2],
	['tp2', 0.15],
	['tp3', 0.07],
	['tp4', 0.05],
	['breakeven', 0.04],
	['win', 0.03],
	['cancel', 0.08]
];
const V3_OUTCOMES: [Outcome | 'cancel', number][] = [
	['loss', 0.4],
	['partial', 0.2],
	['tp2', 0.28],
	['cancel', 0.12]
];
const V4_CANCEL = ['missed_tp1', 'expired', 'invalidated', 'unresolved'];
const V3_CANCEL = ['missed_tp1', 'expired'];
const KINDS = [['FVG', 'OB'], ['OB'], ['FVG'], ['BREAKER'], ['SD'], ['FVG', 'BREAKER']];
const ENGINES: Engine[] = ['smc', 'structure', 'fib'];
const SHADOW_REASONS = ['below minConfluence', 'cooldown active', 'opposite bias on H4'];

function pick<T>(rnd: () => number, table: [T, number][]): T {
	let x = rnd();
	for (const [v, w] of table) {
		if ((x -= w) < 0) return v;
	}
	return table[table.length - 1][0];
}

function makeSignal(rnd: () => number, g: Gen, configId: number): SignalDetail {
	const v4 = g.source === 'bot-v4';
	const direction: Direction = rnd() < 0.5 ? 'long' : 'short';
	const sgn = direction === 'long' ? 1 : -1;
	const entry = r2(4040 + rnd() * 110);
	const risk = r2(3 + rnd() * 5); // USD; 30–80 pips
	const sl = r2(entry - sgn * risk);
	const tp = (k: number) => r2(entry + sgn * risk * k);
	const slPips = r1(risk / 0.1);
	const triggerMs = g.createdMs + (5 + rnd() * 55) * 60_000;
	const closeMs = triggerMs + (10 + rnd() * 350) * 60_000;
	const engine = v4 ? ENGINES[Math.floor(rnd() * 3)] : null;
	const kinds = KINDS[Math.floor(rnd() * KINDS.length)];
	const zoneLo = r2(direction === 'long' ? entry - 1.5 : entry - 0.3);

	const s: SignalDetail = {
		id: 0,
		created_at: iso(g.createdMs),
		source: g.source,
		mode: g.mode,
		config_id: configId,
		engine,
		shadow: g.shadow,
		direction,
		timeframe: 'M15',
		entry,
		sl,
		tp1: tp(1),
		tp2: tp(2),
		tp3: v4 ? tp(3) : null,
		tp4: v4 ? tp(4) : null,
		status: 'pending',
		outcome: null,
		triggered_at: null,
		closed_at: null,
		exit_price: null,
		r_net: null,
		r_net_v3: null,
		pnl_pips: null,
		tp_hits: [],
		shadow_reason: g.shadow ? SHADOW_REASONS[Math.floor(rnd() * SHADOW_REASONS.length)] : null,
		notes: null,
		bias: null,
		review: null,
		mfe_pips: null,
		mae_pips: null,
		rr_planned: v4 ? 4 : 2,
		entry_reason: v4
			? `${engine} entry on ${kinds.join('+')} M15 retest`
			: 'H4 sweep + M15 CHoCH retest',
		sl_reason: v4 ? 'beyond zone extreme + buffer' : 'beyond sweep wick',
		confluence: v4
			? {
					n: 2,
					items: [
						{ kinds, tf: 'M15', lo: zoneLo, hi: r2(zoneLo + 1.8) },
						{ kinds: ['SWEEP'], name: rnd() < 0.5 ? 'PDH' : 'Asia low' }
					]
				}
			: null,
		setup: v4 ? { engine, htfBias: direction, poi: kinds.join('+') } : { sweep: true, choch: 'M15' },
		tg_message_id: 5000 + Math.floor(rnd() * 4000),
		poi_identity: v4 ? `${kinds.join('+')}@M15:${zoneLo}` : null
	};

	if (g.state === 'pending') return s;
	s.status = 'triggered';
	s.triggered_at = iso(triggerMs);
	s.mae_pips = r1(rnd() * slPips * 0.6);
	s.mfe_pips = r1(rnd() * slPips * 1.2);
	if (g.state === 'triggered') {
		if (rnd() < 0.5) s.tp_hits = [{ k: 1, at: iso(triggerMs + 20 * 60_000) }];
		return s;
	}

	const out = pick(rnd, v4 ? V4_OUTCOMES : V3_OUTCOMES);
	if (out === 'cancel') {
		const reasons = v4 ? V4_CANCEL : V3_CANCEL;
		const reason = reasons[Math.floor(rnd() * reasons.length)];
		s.status = 'cancelled';
		s.closed_at = iso(closeMs);
		s.notes = reason;
		// missed_tp1 / expired never filled
		if (reason === 'missed_tp1' || reason === 'expired') {
			s.triggered_at = null;
			s.mae_pips = null;
			s.mfe_pips = null;
		}
		return s;
	}

	const cost = v4 ? 0.05 : 0.04;
	let rGross: number;
	let hits = 0;
	let exitPx: number;
	if (out === 'loss') {
		rGross = -1;
		exitPx = sl;
		s.mae_pips = slPips;
	} else if (out === 'breakeven' || out === 'win') {
		rGross = out === 'win' ? r2(0.2 + rnd() * 0.6) : 0;
		exitPx = r2(entry + sgn * risk * rGross);
	} else if (v4) {
		hits = Number(out.slice(2));
		// filled ladder parts; the rest stopped at the stepped stop (entry, tp1, tp2)
		const filled = LADDER.slice(0, hits).reduce((a, l) => a + (l.r * l.pct) / 100, 0);
		const restPct = LADDER.slice(hits).reduce((a, l) => a + l.pct, 0) / 100;
		const stepR = hits >= 4 ? 0 : hits - 1;
		rGross = filled + restPct * stepR;
		exitPx = tp(hits >= 4 ? 4 : stepR || 0);
	} else {
		hits = out === 'tp2' ? 2 : 1; // v3: partial = tp1 then stopped at entry
		rGross = out === 'tp2' ? 1.5 : 0.5;
		exitPx = out === 'tp2' ? tp(2) : entry;
	}
	s.status = 'closed';
	s.outcome = out;
	s.closed_at = iso(closeMs);
	s.exit_price = exitPx;
	s.r_net = r2(rGross - cost);
	s.r_net_v3 = v4 ? (out === 'loss' ? -1 : hits >= 2 ? 2 : hits === 1 ? 0.5 : 0) : null;
	s.pnl_pips = r1(rGross * slPips);
	s.mfe_pips = r1(Math.max(s.mfe_pips ?? 0, Math.max(hits, rGross, 0) * slPips));
	const tpHitCount = v4 ? hits : Math.min(hits, 1);
	s.tp_hits = Array.from({ length: tpHitCount }, (_, i) => ({
		k: i + 1,
		at: iso(triggerMs + ((closeMs - triggerMs) * (i + 1)) / (tpHitCount + 1))
	}));
	return s;
}

const COUNTS: { source: Source; mode: Mode; shadow: boolean; n: number }[] = [
	{ source: 'bot-v4', mode: 'safe', shadow: false, n: 6 },
	{ source: 'bot-v4', mode: 'moderate', shadow: false, n: 44 },
	{ source: 'bot-v4', mode: 'moderate', shadow: true, n: 12 },
	{ source: 'bot-v4', mode: 'aggressive', shadow: false, n: 64 },
	{ source: 'bot-v4', mode: 'aggressive', shadow: true, n: 8 },
	{ source: 'bot-v3', mode: 'safe', shadow: false, n: 10 },
	{ source: 'bot-v3', mode: 'moderate', shadow: false, n: 12 },
	{ source: 'bot-v3', mode: 'aggressive', shadow: false, n: 14 }
];

export function buildFixtures(seed = 42): MockDb {
	const rnd = mulberry32(seed);
	const configs = buildConfigs();
	const v4Cfg = (mode: Mode, ms: number) => {
		const i = MODES.indexOf(mode);
		return ms >= Date.parse('2026-11-15T03:30:00Z') ? 31 + i : 21 + i;
	};

	const gens: Gen[] = [];
	for (const c of COUNTS)
		for (let k = 0; k < c.n; k++)
			gens.push({
				...c,
				createdMs: RANGE_START + rnd() * (RANGE_END - RANGE_START),
				state: 'resolved'
			});
	gens.push(
		{ source: 'bot-v4', mode: 'moderate', shadow: false, createdMs: NOW - 1.5 * H, state: 'triggered' },
		{ source: 'bot-v4', mode: 'moderate', shadow: false, createdMs: NOW - 0.4 * H, state: 'pending' },
		{ source: 'bot-v4', mode: 'safe', shadow: false, createdMs: NOW - 2.2 * H, state: 'triggered' }
	);
	gens.sort((a, b) => a.createdMs - b.createdMs);

	const signals = gens.map((g, i) => {
		const cfg =
			g.source === 'bot-v4' ? v4Cfg(g.mode, g.createdMs) : 11 + MODES.indexOf(g.mode);
		const s = makeSignal(rnd, g, cfg);
		s.id = 1001 + i;
		return s;
	});

	// Bias and reviews are derived without rnd(), so the seeded fixtures above don't shift.
	// Same hour → same bias in every mode, as the live analyzer would read it.
	const b = (n: number): 'up' | 'dn' | null => (n % 5 === 0 ? null : n % 2 ? 'up' : 'dn');
	for (const s of signals) {
		if (s.source !== 'bot-v4') continue;
		const h = Math.floor(Date.parse(s.created_at) / 3_600_000);
		s.bias = { D1: b(Math.floor(h / 24) * 2 + 1), H4: b(Math.floor(h / 4)), H1: b(h), M30: b(h * 2 + 1) };
		if (!s.shadow && s.status === 'closed' && s.id % 4 === 0)
			s.review = {
				verdict: s.id % 8 === 0 ? 'invalid' : 'valid',
				note: s.id % 8 === 0 ? 'entry late, zone already mitigated' : null,
				reviewed_by: 1002,
				reviewer_name: 'Budi',
				reviewed_at: s.closed_at ?? s.created_at
			};
	}

	const live = (mode: Mode) =>
		signals.filter(
			(s) =>
				s.source === 'bot-v4' &&
				s.mode === mode &&
				!s.shadow &&
				(s.status === 'pending' || s.status === 'triggered')
		).length;

	const users: User[] = [
		{ telegram_id: 1001, display_name: 'Ana', username: 'ana_owner', role: 'owner', active: true, created_at: '2026-11-01T00:00:00Z', created_by: null },
		{ telegram_id: 1002, display_name: 'Budi', username: 'budi_ops', role: 'operator', active: true, created_at: '2026-11-02T03:00:00Z', created_by: 1001 },
		{ telegram_id: 1003, display_name: 'Citra', username: null, role: 'viewer', active: true, created_at: '2026-11-03T03:00:00Z', created_by: 1001 }
	];

	const commands: Command[] = [
		{ id: 1, bot: 'v4', type: 'pause', args: {}, requested_by: 1002, requested_by_name: 'Budi', status: 'done', result: { message: 'Dijeda. Semua mode berhenti mengirim sinyal baru.' }, created_at: '2026-11-20T02:00:00Z', finished_at: '2026-11-20T02:00:41Z' },
		{ id: 2, bot: 'v4', type: 'resume', args: {}, requested_by: 1002, requested_by_name: 'Budi', status: 'done', result: { message: 'Dilanjutkan. Sinyal baru aktif lagi.' }, created_at: '2026-11-20T03:00:00Z', finished_at: '2026-11-20T03:00:52Z' },
		{ id: 3, bot: 'v4', type: 'cancel', args: { signal_id: 999 }, requested_by: 1002, requested_by_name: 'Budi', status: 'failed', result: { message: '#999 bukan sinyal aktif' }, created_at: '2026-11-22T05:00:00Z', finished_at: '2026-11-22T05:00:33Z' },
		{ id: 4, bot: 'v4', type: 'propose', args: { mode: 'moderate', path: 'risk.slUsd', value: 6, rationale: 'wider stop' }, requested_by: 1001, requested_by_name: 'Ana', status: 'failed', result: { message: 'risk.slUsd is locked' }, created_at: '2026-11-25T04:00:00Z', finished_at: '2026-11-25T04:00:40Z' },
		{ id: 5, bot: 'v4', type: 'propose', args: { mode: 'moderate', path: 'engines.fib.entryRatio', value: 0.705, rationale: 'deeper fib entries had better MAE last week' }, requested_by: 1001, requested_by_name: 'Ana', status: 'done', result: { message: 'Usulan #34 dibuat dari #32.', config_id: 34, parent_id: 32, replaced_id: null, diff: ['engines.fib.entryRatio: 0.618 → 0.705'] }, created_at: '2026-11-26T05:00:00Z', finished_at: '2026-11-26T05:00:38Z' }
	];

	const audit: AuditEntry[] = [
		{ id: 1, at: '2026-11-02T03:00:00Z', telegram_id: 1001, display_name: 'Ana', action: 'user_add', target: 'user:1002', payload: { role: 'operator' } },
		{ id: 2, at: '2026-11-03T03:00:00Z', telegram_id: 1001, display_name: 'Ana', action: 'user_add', target: 'user:1003', payload: { role: 'viewer' } },
		{ id: 3, at: '2026-11-20T01:58:00Z', telegram_id: 1002, display_name: 'Budi', action: 'login', target: null, payload: null },
		{ id: 4, at: '2026-11-20T02:00:00Z', telegram_id: 1002, display_name: 'Budi', action: 'command', target: 'bot_command:1', payload: { type: 'pause' } },
		{ id: 5, at: '2026-11-24T09:00:00Z', telegram_id: null, display_name: null, action: 'login_denied', target: null, payload: { telegram_id: 4242 } },
		{ id: 6, at: '2026-11-25T04:10:00Z', telegram_id: 1001, display_name: 'Ana', action: 'export', target: null, payload: { source: 'bot-v4', mode: 'moderate' } }
	];

	// bias_at is stamped per /status response (see handlers), so it tracks the mock clock.
	const BIAS = { D1: 'up', H4: 'up', H1: 'dn', M30: 'dn' } as const;
	const heartbeat: HeartbeatPayload = {
		feed: { active: 'primary', provider: 'biquote', switched_at: null },
		paused: false,
		forward_mode: 'moderate',
		modes: {
			safe: { config_id: 31, draining: [], live: live('safe'), paused: false, muted: false, bias: BIAS, bias_at: null },
			moderate: { config_id: 32, draining: [], live: live('moderate'), paused: false, muted: false, bias: BIAS, bias_at: null },
			aggressive: { config_id: 33, draining: [], live: live('aggressive'), paused: false, muted: false, bias: BIAS, bias_at: null }
		},
		last_error: null
	};

	return {
		signals,
		configs,
		users,
		audit,
		commands,
		settings: { paused: false, forward_mode: 'moderate', muted_modes: [], updated_at: '2026-11-20T03:00:52Z', updated_by: 'web:1002' },
		heartbeat,
		editable: {
			'engines.fib.entryRatio': { kind: 'num', lo: 0.382, hi: 0.886 },
			'confluence.minConfluence': { kind: 'int', lo: 1, hi: 6 },
			'engines.smc.enabled': { kind: 'bool' },
			'engines.structure.enabled': { kind: 'bool' },
			'engines.fib.enabled': { kind: 'bool' },
			'engines.smc.biasTfs': { kind: 'enum', options: [['H4'], ['H1'], ['H4', 'H1']] },
			'zones.kinds': { kind: 'subset', options: ['OB', 'FVG', 'BREAKER', 'SD', 'SWAP', 'FIB'] },
			'engines.priority': { kind: 'permutation', options: ['smc', 'structure', 'fib'] },
			exit: { kind: 'exit' }
		},
		locked: ['risk.slUsd', 'risk.costR'],
		startedAt: '2026-11-20T03:00:00Z',
		drawings: [],
		trade: {
			allow_trade: false,
			execute_modes: ['aggressive'],
			sizing: { kind: 'fixed', value: 0.01 },
			updated_at: '2026-12-14T00:00:00Z',
			updated_by: 'seed'
		},
		executions: signals
			.filter((s) => s.source === 'bot-v4' && !s.shadow && s.mode === 'aggressive')
			.slice(-3)
			.map((s, i): Execution => {
				const t = Date.parse(s.created_at);
				const at = (m: number) => new Date(t + m * 60_000).toISOString();
				const closed = i < 2;
				return {
					id: i + 1,
					signal_id: s.id,
					mode: 'aggressive',
					account_id: '1234567',
					is_demo: true,
					position_id: closed ? `P${1000 + i}` : null,
					order_id: `O${2000 + i}`,
					entry_type: i === 0 ? 'market' : 'limit',
					requested_price: s.entry,
					fill_price: closed ? s.entry + (i === 0 ? 0.12 : 0) : null,
					volume: 0.03,
					sl: s.sl,
					tp_broker: s.tp4 ?? s.tp1,
					status: closed ? 'closed' : 'pending',
					skip_reason: null,
					close_reason: closed ? (i === 0 ? 'tp' : 'sl') : null,
					commission: closed ? -0.21 : null,
					swap: closed ? 0 : null,
					profit: closed ? (i === 0 ? 14.5 : -9.8) : null,
					opened_at: closed ? at(2) : null,
					closed_at: closed ? at(95) : null,
					runtime_config_id: 1,
					sizing_kind: 'fixed',
					sizing_value: 0.03,
					legs: closed ? [{ tp: 'TP1', volume: 0.01 }, { tp: 'TP2', volume: 0.01 }, { tp: 'TP3', volume: 0.01 }] : null,
					created_at: at(0),
					events: [
						{ id: i * 10 + 1, at: at(0), kind: 'place', price: s.entry, volume: 0.03, broker_ref: `O${2000 + i}`, detail: null },
						...(closed
							? [
									{ id: i * 10 + 2, at: at(2), kind: 'fill' as const, price: s.entry, volume: 0.03, broker_ref: `P${1000 + i}`, detail: null },
									{ id: i * 10 + 3, at: at(95), kind: 'close' as const, price: s.sl, volume: 0.03, broker_ref: `P${1000 + i}`, detail: { reason: i === 0 ? 'tp' : 'sl' } }
								]
							: [])
					]
				};
			})
	};
}
