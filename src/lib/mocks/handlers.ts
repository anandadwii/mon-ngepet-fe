// MSW handlers for every contract-v1 path, backed by `mock` (state.ts).
//
// Test hook: real fixtures never exceed the 10 000-row CSV cap, so
// `GET /signals.csv?source=bot-v4&outcome=partial` answers 400 `too_many_rows`.
import { http, HttpResponse, sse } from 'msw';
import type {
	AuditEntry,
	BreakdownDim,
	ChartDrawing,
	Command,
	CommandRequest,
	Config,
	ErrorCode,
	HeartbeatPayload,
	Me,
	Mode,
	Role,
	SignalDetail,
	Source,
	StreamFeedEvent,
	StreamMarketEvent,
	Timeframe,
	User
} from '#lib/api/types.ts';
import type { Schemas } from '#lib/api/types.ts';
import { fmtWib, wibDay } from '#lib/format.ts';
import { barAt, TF_SEC } from './bars.ts';
import type { ConfigRow } from './fixtures.ts';
import { computeBreakdown, computeCalendar, computeEquity, computeMetrics, jsonDiff } from './metrics.ts';
import { mock, saveMock, settleCommands } from './state.ts';
import { newsWindow } from './news.ts';

type StreamBarEvent = Schemas['StreamBarEvent'];

const B = '*/api/v1';
const MIN_SAMPLE = 10;
const RANK: Record<Role, number> = { viewer: 0, operator: 1, owner: 2 };
const MODES: Mode[] = ['safe', 'moderate', 'aggressive'];
const SOURCES: Source[] = ['bot-v3', 'bot-v4'];
const V4_DIMS: BreakdownDim[] = ['engine', 'zone_kind'];
const DIMS: BreakdownDim[] = ['hour', 'weekday', 'session', 'direction', 'engine', 'zone_kind'];
const CMD_ROLE: Record<Command['type'], Role> = {
	pause: 'operator',
	resume: 'operator',
	cancel: 'operator',
	propose: 'operator',
	set_forward_mode: 'owner',
	set_muted: 'owner',
	activate: 'owner',
	reject: 'owner',
	propose_runtime: 'operator',
	activate_runtime: 'owner',
	reject_runtime: 'owner',
	set_allow_trade: 'operator',
	set_execute: 'operator',
	set_sizing: 'operator'
};

const nowIso = () => new Date(Date.now()).toISOString();

function err(status: number, code: ErrorCode, message: string) {
	return HttpResponse.json({ error: { code, message } }, { status });
}

function currentUser(): User | null {
	if (!mock.role) return null;
	return mock.db.users.find((u) => u.telegram_id === mock.userId && u.active) ?? null;
}

function toMe(u: User): Me {
	return { telegram_id: u.telegram_id, display_name: u.display_name, username: u.username, role: u.role };
}

function audit(action: AuditEntry['action'], target: string | null, payload: AuditEntry['payload'], who = currentUser()) {
	const id = Math.max(0, ...mock.db.audit.map((a) => a.id)) + 1;
	mock.db.audit.push({
		id,
		at: nowIso(),
		telegram_id: who?.telegram_id ?? null,
		display_name: who?.display_name ?? null,
		action,
		target,
		payload
	});
}

/** Session + role gate; also lets queued commands finish (the bot's tick). */
function gate(min: Role): { user: User } | Response {
	settleCommands();
	const user = currentUser();
	if (!user) return err(401, 'unauthenticated', 'login required');
	if (RANK[user.role] < RANK[min]) return err(403, 'forbidden', `requires role ${min}`);
	return { user };
}

// ---------------------------------------------------------------- scope

type ScopeQ = {
	source: Source;
	mode: Mode | null;
	config_id: number | null;
	engine: SignalDetail['engine'];
	shadow: boolean;
	from: string | null;
	to: string | null;
};

function parseScope(q: URLSearchParams, needMode: boolean): ScopeQ | Response {
	const source = q.get('source') as Source | null;
	const mode = q.get('mode') as Mode | null;
	if (!source || (needMode && !mode))
		return err(400, 'missing_scope', needMode ? 'source and mode are required' : 'source is required');
	if (!SOURCES.includes(source)) return err(400, 'invalid_param', `unknown source ${source}`);
	if (mode && !MODES.includes(mode)) return err(400, 'invalid_param', `unknown mode ${mode}`);
	const shadow = q.get('shadow') === 'true';
	const engine = q.get('engine') as SignalDetail['engine'];
	if (source === 'bot-v3' && (engine || shadow))
		return err(400, 'v4_only', 'engine and shadow are bot-v4 only');
	const cid = q.get('config_id');
	return {
		source,
		mode,
		config_id: cid ? Number(cid) : null,
		engine: engine || null,
		shadow,
		from: q.get('from'),
		to: q.get('to')
	};
}

function scopeRows(s: ScopeQ): SignalDetail[] {
	return mock.db.signals.filter((r) => {
		if (r.source !== s.source || r.shadow !== s.shadow) return false;
		if (s.mode && r.mode !== s.mode) return false;
		if (s.config_id != null && r.config_id !== s.config_id) return false;
		if (s.engine && r.engine !== s.engine) return false;
		const d = wibDay(r.created_at);
		if (s.from && d < s.from) return false;
		if (s.to && d > s.to) return false;
		return true;
	});
}

function listFilter(q: URLSearchParams, rows: SignalDetail[]): SignalDetail[] {
	const status = q.get('status');
	const outcome = q.get('outcome');
	const direction = q.get('direction');
	const review = q.get('review');
	const d1 = q.get('d1_bias');
	const align = (r: SignalDetail) => {
		const b = r.bias?.D1;
		if (!b) return null;
		return (r.direction === 'long') === (b === 'up') ? 'with' : 'against';
	};
	return rows
		.filter((r) => {
			if (review === 'none' ? r.review != null : review && r.review?.verdict !== review) return false;
			if (d1 && align(r) !== d1) return false;
			if (status === 'open') {
				if (r.status !== 'pending' && r.status !== 'triggered') return false;
			} else if (status && r.status !== status) return false;
			if (outcome && r.outcome !== outcome) return false;
			if (direction && r.direction !== direction) return false;
			return true;
		})
		.sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
}

function scopeOut(s: ScopeQ) {
	return {
		source: s.source,
		mode: s.mode as Mode,
		config_id: s.config_id,
		engine: s.engine,
		shadow: s.shadow,
		from: s.from,
		to: s.to
	};
}

const encode = (o: object) => btoa(JSON.stringify(o));
const decode = <T>(c: string | null): T | null => {
	if (!c) return null;
	try {
		return JSON.parse(atob(c)) as T;
	} catch {
		return null;
	}
};

function isoWeek(day: string): { key: string; start: string } {
	const d = new Date(`${day}T00:00:00Z`);
	const dow = (d.getUTCDay() + 6) % 7; // Mon = 0
	const monday = new Date(d.getTime() - dow * 86400_000);
	const thursday = new Date(monday.getTime() + 3 * 86400_000);
	const year = thursday.getUTCFullYear();
	const jan1 = Date.UTC(year, 0, 1);
	const week = Math.floor((thursday.getTime() - jan1) / (7 * 86400_000)) + 1;
	return { key: `${year}-W${String(week).padStart(2, '0')}`, start: monday.toISOString().slice(0, 10) };
}

// ---------------------------------------------------------------- configs

function toConfig(row: ConfigRow, all: ConfigRow[]): Config {
	const parent = all.find((p) => p.id === row.parent_id);
	const source: Source = row.version === 'v4' ? 'bot-v4' : 'bot-v3';
	const m = computeMetrics(
		mock.db.signals.filter((s) => s.source === source && !s.shadow && s.config_id === row.id),
		source,
		MIN_SAMPLE
	);
	return {
		...row,
		diff_vs_parent: parent ? jsonDiff(parent.params, row.params) : [],
		perf: {
			n: m.n,
			closed: m.closed,
			win_rate: m.win_rate,
			total_r: m.total_r,
			expectancy_r: m.expectancy_r,
			low_sample: m.low_sample
		}
	};
}

// ---------------------------------------------------------------- commands

function badArgs(req: CommandRequest): string | null {
	const a = (req as { args?: unknown }).args as Record<string, unknown> | undefined;
	if (!a || typeof a !== 'object') return 'args must be an object';
	switch (req.type) {
		case 'cancel':
			return Number.isInteger(a.signal_id) ? null : 'signal_id must be an integer';
		case 'set_forward_mode':
			return MODES.includes(a.mode as Mode) ? null : 'mode must be safe, moderate or aggressive';
		case 'set_muted':
			if (!MODES.includes(a.mode as Mode)) return 'mode must be safe, moderate or aggressive';
			return typeof a.muted === 'boolean' ? null : 'muted must be true or false';
		case 'propose':
			if (!MODES.includes(a.mode as Mode)) return 'mode must be safe, moderate or aggressive';
			if (typeof a.path !== 'string' || !a.path) return 'path is required';
			if (!('value' in a)) return 'value is required';
			return typeof a.rationale === 'string' && a.rationale.trim() ? null : 'rationale is required';
		case 'activate':
		case 'reject':
			return Number.isInteger(a.config_id) ? null : 'config_id must be an integer';
		default:
			return null;
	}
}

// ---------------------------------------------------------------- market

function barsResponse(tf: Timeframe, to: number | null, limit: number) {
	const sec = TF_SEC[tf];
	const now = Math.floor(Date.now() / 1000);
	const curOpen = Math.floor(now / sec) * sec;
	const lastClosed = curOpen - sec;
	const last = to == null ? lastClosed : Math.min(lastClosed, Math.floor((to - 1) / sec) * sec);
	const bars = Array.from({ length: limit }, (_, i) => barAt(tf, last - (limit - 1 - i) * sec));
	return {
		tf,
		bars,
		forming: to == null ? barAt(tf, curOpen, now) : null,
		source: (to != null && to < now - 1000 * sec ? 'recording' : 'biquote') as 'recording' | 'biquote'
	};
}

function feedEvent(): StreamFeedEvent {
	return mock.stale
		? { feed: mock.db.heartbeat.feed, heartbeat_at: new Date(Date.now() - 412_000).toISOString(), stale: true }
		: { feed: mock.db.heartbeat.feed, heartbeat_at: new Date(Date.now() - 20_000).toISOString(), stale: false };
}

// ---------------------------------------------------------------- csv

const CSV_COLS = [
	'id', 'created_at', 'source', 'mode', 'config_id', 'engine', 'shadow', 'direction', 'timeframe',
	'entry', 'sl', 'tp1', 'tp2', 'tp3', 'tp4', 'status', 'outcome', 'triggered_at', 'closed_at',
	'exit_price', 'r_net', 'r_net_v3', 'pnl_pips', 'mfe_pips', 'mae_pips', 'shadow_reason', 'notes'
] as const;

function csvCell(v: unknown): string {
	if (v == null) return '';
	const s = String(v);
	return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

function toCsv(rows: SignalDetail[]): string {
	const lines = rows.map((r) =>
		CSV_COLS.map((c) =>
			csvCell(c === 'created_at' ? `${wibDay(r.created_at)} ${fmtWib(r.created_at, 'time')}` : r[c])
		).join(',')
	);
	return [CSV_COLS.join(','), ...lines].join('\n') + '\n';
}

// ---------------------------------------------------------------- handlers

// jsdom has no EventSource, and msw refuses to build an sse() handler without it.
const streamHandlers =
	typeof EventSource === 'undefined'
		? []
		: [
				sse<{ market: StreamMarketEvent; feed: StreamFeedEvent; bar: StreamBarEvent; close: StreamBarEvent }>(
					`${B}/market/stream`,
					({ client, request }) => {
						const tf = (new URL(request.url).searchParams.get('tf') ?? 'M15') as Timeframe;
						const sec = TF_SEC[tf] ?? 900;
						let open = Math.floor(Date.now() / 1000 / sec) * sec;
						let ticks = 0;
						client.send({ event: 'market', data: { state: 'open', stale: false } });
						client.send({ event: 'feed', data: feedEvent() });
						const timer = setInterval(() => {
							const now = Math.floor(Date.now() / 1000);
							const cur = Math.floor(now / sec) * sec;
							if (cur !== open) {
								client.send({ event: 'close', data: { tf, bar: barAt(tf, open) } });
								open = cur;
							}
							client.send({ event: 'bar', data: { tf, bar: barAt(tf, open, now) } });
							if (++ticks % 30 === 0) client.send({ event: 'feed', data: feedEvent() });
						}, 1000);
						request.signal.addEventListener('abort', () => clearInterval(timer));
					}
				)
			];


export const handlers = [
	// auth
	http.post(`${B}/auth/telegram`, async ({ request }) => {
		const body = (await request.json()) as { id?: number };
		const user = mock.db.users.find((u) => u.telegram_id === body.id && u.active);
		if (!user) {
			audit('login_denied', null, { telegram_id: body.id ?? null }, null);
			return err(403, 'not_allowed', 'This Telegram account is not on the team');
		}
		mock.role = user.role;
		mock.userId = user.telegram_id;
		audit('login', null, null, user);
		saveMock();
		return HttpResponse.json(toMe(user));
	}),
	http.post(`${B}/auth/logout`, () => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		audit('logout', null, null);
		mock.role = null;
		mock.userId = null;
		saveMock();
		return new HttpResponse(null, { status: 204 });
	}),
	http.get(`${B}/me`, () => {
		const g = gate('viewer');
		return g instanceof Response ? g : HttpResponse.json(toMe(g.user));
	}),

	// status
	http.get(`${B}/status`, () => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const ageS = mock.stale ? 412 : 20;
		const last = (mode: Mode) =>
			mock.db.signals
				.filter((s) => s.source === 'bot-v3' && s.mode === mode)
				.reduce<string | null>((a, s) => (a && a > s.created_at ? a : s.created_at), null);
		return HttpResponse.json({
			server_time: nowIso(),
			v4: {
				heartbeat: {
					at: new Date(Date.now() - ageS * 1000).toISOString(),
					started_at: mock.db.startedAt,
					age_s: ageS,
					stale: mock.stale,
					// bias_at: the last tick that computed bias; the stale toggle also stops it
					payload: {
						...mock.db.heartbeat,
						execution: {
							is_demo: true,
							allow_trade: mock.db.trade.allow_trade,
							execute_modes: mock.db.trade.execute_modes,
							sizing: mock.db.trade.sizing,
							open_positions: mock.db.executions.filter((e) => e.status === 'open').length,
							pending_orders: mock.db.executions.filter((e) => e.status === 'pending').length,
							equity: 10000
						},
						modes: Object.fromEntries(
							MODES.map((m) => [m, { ...mock.db.heartbeat.modes[m], bias_at: new Date(Date.now() - (mock.stale ? 412 : 20) * 1000).toISOString() }])
						) as HeartbeatPayload['modes']
					}
				},
				settings: mock.db.settings
			},
			v3: { last_signal_at: { safe: last('safe'), moderate: last('moderate'), aggressive: last('aggressive') } }
		});
	}),

	// signals
	http.get(`${B}/signals.csv`, ({ request }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const q = new URL(request.url).searchParams;
		const s = parseScope(q, false);
		if (s instanceof Response) return s;
		if (s.source === 'bot-v4' && q.get('outcome') === 'partial')
			return err(400, 'too_many_rows', 'More than 10 000 rows. Narrow the filters.');
		const rows = listFilter(q, scopeRows(s));
		audit('export', null, Object.fromEntries(q));
		const day = wibDay(nowIso()).replaceAll('-', '');
		return new HttpResponse(toCsv(rows), {
			headers: {
				'Content-Type': 'text/csv; charset=utf-8',
				'Content-Disposition': `attachment; filename="signals-${s.source}-${day}.csv"`
			}
		});
	}),
	http.get(`${B}/signals`, ({ request }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const q = new URL(request.url).searchParams;
		const s = parseScope(q, false);
		if (s instanceof Response) return s;
		const limit = Math.min(500, Math.max(1, Number(q.get('limit') ?? 50)));
		let rows = listFilter(q, scopeRows(s));
		const cur = decode<{ c: string; i: number }>(q.get('cursor'));
		if (cur) rows = rows.filter((r) => r.created_at < cur.c || (r.created_at === cur.c && r.id < cur.i));
		const items = rows.slice(0, limit);
		const lastItem = items[items.length - 1];
		return HttpResponse.json({
			items,
			next_cursor: rows.length > limit && lastItem ? encode({ c: lastItem.created_at, i: lastItem.id }) : null
		});
	}),
	http.get(`${B}/signals/:id`, ({ params }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const s = mock.db.signals.find((x) => x.id === Number(params.id));
		return s ? HttpResponse.json(s) : err(404, 'not_found', `signal ${params.id} not found`);
	}),
	http.get(`${B}/execution/switch`, () => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		return HttpResponse.json(mock.db.trade);
	}),
	http.get(`${B}/executions`, ({ request }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const q = new URL(request.url).searchParams;
		const sid = q.get('signal_id');
		return HttpResponse.json(mock.db.executions.filter((e) => sid == null || e.signal_id === Number(sid)));
	}),
	http.get(`${B}/news/calendar`, () => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const { briefs, ...w } = newsWindow();
		return HttpResponse.json({
			...w,
			briefs: briefs.map(({ id, kind, release_at, verdict, path, confidence, grade }) => ({
				id,
				kind,
				release_at,
				verdict,
				path,
				confidence,
				grade
			})),
			calendar_error: null
		});
	}),
	http.get(`${B}/news/briefs/:id`, ({ params }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const b = newsWindow().briefs.find((x) => x.id === Number(params.id));
		return b ? HttpResponse.json(b) : err(404, 'not_found', 'no such brief');
	}),
	http.get(`${B}/chart/drawings`, () => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		return HttpResponse.json({ items: (mock.db.drawings ??= []) });
	}),
	http.put(`${B}/chart/drawings/:id`, async ({ request, params }) => {
		const g = gate('operator');
		if (g instanceof Response) return g;
		const id = String(params.id);
		const body = (await request.json()) as { data?: unknown };
		const data = body.data;
		if (!data || typeof data !== 'object' || Array.isArray(data)) return err(422, 'invalid_args', 'data must be an object');
		const list = (mock.db.drawings ??= []);
		const now = nowIso();
		const by = { updated_by: g.user.telegram_id, updated_by_name: g.user.display_name, updated_at: now };
		let row = list.find((d) => d.id === id);
		if (row) Object.assign(row, { data, ...by });
		else {
			if (list.length >= 500) return err(422, 'invalid_args', 'at most 500 drawings');
			row = { id, data: data as ChartDrawing['data'], created_by: g.user.telegram_id, created_by_name: g.user.display_name, created_at: now, ...by };
			list.push(row);
			audit('drawing', `drawing:${id}`, { op: 'create', type: (data as { type?: string }).type ?? null }, g.user);
		}
		saveMock();
		return HttpResponse.json(row);
	}),
	http.delete(`${B}/chart/drawings/:id`, ({ params }) => {
		const g = gate('operator');
		if (g instanceof Response) return g;
		const list = (mock.db.drawings ??= []);
		const i = list.findIndex((d) => d.id === String(params.id));
		if (i >= 0) {
			const [d] = list.splice(i, 1);
			audit('drawing', `drawing:${d.id}`, { op: 'delete', type: (d.data as { type?: string }).type ?? null }, g.user);
			saveMock();
		}
		return new HttpResponse(null, { status: 204 });
	}),
	http.put(`${B}/signals/:id/review`, async ({ request, params }) => {
		const g = gate('operator');
		if (g instanceof Response) return g;
		const body = (await request.json()) as { verdict?: string; note?: string | null };
		if (body.verdict !== 'valid' && body.verdict !== 'invalid')
			return err(422, 'invalid_args', 'verdict must be valid or invalid');
		if (body.note && body.note.length > 500) return err(422, 'invalid_args', 'note must be at most 500 characters');
		const s = mock.db.signals.find((x) => x.id === Number(params.id) && x.source === 'bot-v4');
		if (!s) return err(404, 'not_found', 'no such v4 signal');
		s.review = {
			verdict: body.verdict,
			note: body.note || null,
			reviewed_by: g.user.telegram_id,
			reviewer_name: g.user.display_name,
			reviewed_at: nowIso()
		};
		saveMock();
		return HttpResponse.json(s.review);
	}),
	http.delete(`${B}/signals/:id/review`, ({ params }) => {
		const g = gate('operator');
		if (g instanceof Response) return g;
		const s = mock.db.signals.find((x) => x.id === Number(params.id));
		if (s) s.review = null;
		saveMock();
		return new HttpResponse(null, { status: 204 });
	}),

	// performance
	http.get(`${B}/performance/summary`, ({ request }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const q = new URL(request.url).searchParams;
		const groupBy = (q.get('group_by') ?? 'day') as 'day' | 'week' | 'config' | 'mode';
		const s = parseScope(q, groupBy !== 'mode');
		if (s instanceof Response) return s;
		const rows = scopeRows(s);
		const groups = new Map<string, { start: string | null; config_id: number | null; rows: SignalDetail[] }>();
		for (const r of rows) {
			const day = wibDay(r.created_at);
			const k =
				groupBy === 'day'
					? { key: day, start: day, config_id: null }
					: groupBy === 'week'
						? { ...isoWeek(day), config_id: null }
						: groupBy === 'mode'
							? { key: r.mode, start: null, config_id: null }
							: { key: String(r.config_id), start: null, config_id: r.config_id };
			if (!groups.has(k.key)) groups.set(k.key, { start: k.start, config_id: k.config_id, rows: [] });
			groups.get(k.key)!.rows.push(r);
		}
		const out = [...groups.entries()]
			.map(([key, v]) => ({ key, start: v.start, config_id: v.config_id, metrics: computeMetrics(v.rows, s.source, MIN_SAMPLE) }))
			.sort((a, b) =>
				groupBy === 'mode'
					? MODES.indexOf(a.key as Mode) - MODES.indexOf(b.key as Mode)
					: groupBy === 'config'
						? (b.config_id ?? 0) - (a.config_id ?? 0)
						: b.key.localeCompare(a.key)
			);
		return HttpResponse.json({
			scope: scopeOut(s),
			min_sample: MIN_SAMPLE,
			group_by: groupBy,
			rows: out,
			totals: groupBy === 'mode' && !s.mode ? null : computeMetrics(rows, s.source, MIN_SAMPLE)
		});
	}),
	http.get(`${B}/performance/equity`, ({ request }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const s = parseScope(new URL(request.url).searchParams, true);
		if (s instanceof Response) return s;
		const { points, summary } = computeEquity(scopeRows(s));
		const cfgs = s.source === 'bot-v4' ? mock.db.configs.v4 : mock.db.configs.v3;
		return HttpResponse.json({
			scope: scopeOut(s),
			min_sample: MIN_SAMPLE,
			points,
			summary: { ...summary, low_sample: summary.n < MIN_SAMPLE },
			markers: cfgs
				.filter((c) => c.mode === s.mode && c.activated_at)
				.map((c) => ({ config_id: c.id, activated_at: c.activated_at! }))
				.sort((a, b) => a.activated_at.localeCompare(b.activated_at))
		});
	}),
	http.get(`${B}/performance/breakdown`, ({ request }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const q = new URL(request.url).searchParams;
		const s = parseScope(q, true);
		if (s instanceof Response) return s;
		const dim = q.get('dim') as BreakdownDim | null;
		const dim2 = (q.get('dim2') || null) as BreakdownDim | null;
		if (!dim || !DIMS.includes(dim) || (dim2 && (!DIMS.includes(dim2) || dim2 === dim)))
			return err(400, 'invalid_param', 'dim is required, dim2 must differ from dim');
		if (s.source === 'bot-v3' && (V4_DIMS.includes(dim) || (dim2 && V4_DIMS.includes(dim2))))
			return err(400, 'v4_only', `${V4_DIMS.includes(dim) ? dim : dim2} is bot-v4 only`);
		return HttpResponse.json({
			scope: scopeOut(s),
			min_sample: MIN_SAMPLE,
			dim,
			dim2,
			cells: computeBreakdown(scopeRows(s), s.source, dim, dim2, MIN_SAMPLE)
		});
	}),
	http.get(`${B}/performance/calendar`, ({ request }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const q = new URL(request.url).searchParams;
		const s = parseScope(q, true);
		if (s instanceof Response) return s;
		const month = q.get('month');
		if (!month || !/^\d{4}-\d{2}$/.test(month)) return err(400, 'invalid_param', 'month must be YYYY-MM');
		return HttpResponse.json({
			scope: scopeOut(s),
			min_sample: MIN_SAMPLE,
			month,
			days: computeCalendar(scopeRows(s), month, MIN_SAMPLE)
		});
	}),

	// configs
	http.get(`${B}/configs/runtime`, () => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		return HttpResponse.json({
			active: {
				id: 1, status: 'active', parent_id: null, created_by: 'seed', rationale: null, created_at: '2026-12-13T00:00:00Z', activated_at: '2026-12-13T00:00:00Z', diff: [],
				params: {
					feed: { chain: ['exness', 'biquote'], probeMs: 300000 },
					session: { tz: 'America/New_York', breakStart: '17:00', breakEnd: '18:05', fridayCutoff: '16:30' }
				}
			},
			proposed: [],
			editable: {
				'feed.chain': { kind: 'orderedSubset', options: ['exness', 'biquote', 'ctrader'] },
				'feed.probeMs': { kind: 'int', lo: 60000, hi: 3600000 },
				'session.tz': { kind: 'enum', options: ['America/New_York', 'UTC'] },
				'session.breakStart': { kind: 'time' }
			}
		});
	}),
	http.get(`${B}/configs/v4/editable`, () => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		if (mock.stale) return err(503, 'bot_stale', 'bot v4 heartbeat is stale');
		return HttpResponse.json({
			heartbeat_at: new Date(Date.now() - 20_000).toISOString(),
			editable: mock.db.editable,
			locked: mock.db.locked
		});
	}),
	http.get(`${B}/configs`, ({ request }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const q = new URL(request.url).searchParams;
		const version = q.get('version') as 'v3' | 'v4' | null;
		if (version !== 'v3' && version !== 'v4') return err(400, 'invalid_param', 'version must be v3 or v4');
		const mode = q.get('mode') as Mode | null;
		const all = mock.db.configs[version];
		const modes = (mode ? [mode] : MODES).map((m) => {
			const rows = all.filter((c) => c.mode === m).sort((a, b) => b.id - a.id);
			const active = rows.find((c) => c.status === 'active');
			return {
				mode: m,
				active: active ? toConfig(active, all) : null,
				proposed: rows.filter((c) => c.status === 'proposed').map((c) => toConfig(c, all)),
				history: rows
					.filter((c) => c.status === 'retired' || c.status === 'rejected')
					.map((c) => toConfig(c, all))
			};
		});
		return HttpResponse.json({ version, min_sample: MIN_SAMPLE, modes });
	}),
	http.get(`${B}/configs/:version/:id`, ({ params }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const all = mock.db.configs[params.version as 'v3' | 'v4'];
		const row = all?.find((c) => c.id === Number(params.id));
		return row ? HttpResponse.json(toConfig(row, all)) : err(404, 'not_found', `config ${params.id} not found`);
	}),

	// commands
	http.post(`${B}/commands`, async ({ request }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const req = (await request.json()) as CommandRequest;
		const need = CMD_ROLE[req?.type];
		if (!need) return err(422, 'invalid_args', 'unknown command type');
		if (RANK[g.user.role] < RANK[need]) return err(403, 'forbidden', `requires role ${need}`);
		const bad = badArgs(req);
		if (bad) return err(422, 'invalid_args', bad);
		const command: Command = {
			id: Math.max(0, ...mock.db.commands.map((c) => c.id)) + 1,
			bot: 'v4',
			type: req.type,
			args: req.args as Command['args'],
			requested_by: g.user.telegram_id,
			requested_by_name: g.user.display_name,
			status: 'queued',
			result: null,
			created_at: nowIso(),
			finished_at: null
		};
		mock.db.commands.push(command);
		audit('command', `bot_command:${command.id}`, { type: req.type, args: req.args });
		saveMock();
		return HttpResponse.json({ command }, { status: 202 });
	}),
	http.get(`${B}/commands`, ({ request }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const q = new URL(request.url).searchParams;
		const limit = Math.min(200, Math.max(1, Number(q.get('limit') ?? 50)));
		const before = Number(q.get('cursor') ?? Infinity);
		const rows = [...mock.db.commands].sort((a, b) => b.id - a.id).filter((c) => c.id < before);
		const items = rows.slice(0, limit);
		return HttpResponse.json({
			items,
			next_cursor: rows.length > limit ? String(items[items.length - 1].id) : null
		});
	}),
	http.get(`${B}/commands/:id`, ({ params }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const c = mock.db.commands.find((x) => x.id === Number(params.id));
		return c ? HttpResponse.json(c) : err(404, 'not_found', `command ${params.id} not found`);
	}),

	// market
	...streamHandlers,
	http.get(`${B}/market/bars`, ({ request }) => {
		const g = gate('viewer');
		if (g instanceof Response) return g;
		const q = new URL(request.url).searchParams;
		const tf = q.get('tf') as Timeframe | null;
		if (!tf || !(tf in TF_SEC)) return err(400, 'invalid_param', 'tf must be one of M1 M5 M15 M30 H1 H4 D1');
		const limit = Math.min(1000, Math.max(1, Number(q.get('limit') ?? 500)));
		const to = q.get('to');
		return HttpResponse.json(barsResponse(tf, to ? Number(to) : null, limit));
	}),
	// team
	http.get(`${B}/users`, () => {
		const g = gate('owner');
		return g instanceof Response ? g : HttpResponse.json({ items: mock.db.users });
	}),
	http.post(`${B}/users`, async ({ request }) => {
		const g = gate('owner');
		if (g instanceof Response) return g;
		const b = (await request.json()) as Partial<User>;
		if (!Number.isInteger(b.telegram_id) || !b.display_name?.trim() || !b.role || !(b.role in RANK))
			return err(422, 'invalid_args', 'telegram_id, display_name and role are required');
		if (mock.db.users.some((u) => u.telegram_id === b.telegram_id))
			return err(409, 'user_exists', 'user already exists');
		const user: User = {
			telegram_id: b.telegram_id!,
			display_name: b.display_name.trim(),
			username: b.username ?? null,
			role: b.role,
			active: true,
			created_at: nowIso(),
			created_by: g.user.telegram_id
		};
		mock.db.users.push(user);
		audit('user_add', `user:${user.telegram_id}`, { role: user.role });
		saveMock();
		return HttpResponse.json(user, { status: 201 });
	}),
	http.patch(`${B}/users/:id`, async ({ request, params }) => {
		const g = gate('owner');
		if (g instanceof Response) return g;
		const u = mock.db.users.find((x) => x.telegram_id === Number(params.id));
		if (!u) return err(404, 'not_found', `user ${params.id} not found`);
		const b = (await request.json()) as Partial<User>;
		if (b.role && !(b.role in RANK)) return err(422, 'invalid_args', 'unknown role');
		const next = { ...u, ...b };
		const owners = mock.db.users.filter((x) =>
			x.telegram_id === u.telegram_id ? next.active && next.role === 'owner' : x.active && x.role === 'owner'
		);
		if (owners.length === 0) return err(409, 'last_owner', 'the last active owner cannot be demoted or deactivated');
		Object.assign(u, b);
		if (u.telegram_id === mock.userId) mock.role = u.active ? u.role : null;
		audit('user_update', `user:${u.telegram_id}`, b as Record<string, unknown>);
		saveMock();
		return HttpResponse.json(u);
	}),
	http.get(`${B}/audit`, ({ request }) => {
		const g = gate('owner');
		if (g instanceof Response) return g;
		const q = new URL(request.url).searchParams;
		const limit = Math.min(200, Math.max(1, Number(q.get('limit') ?? 50)));
		const before = Number(q.get('cursor') ?? Infinity);
		const rows = [...mock.db.audit].sort((a, b) => b.id - a.id).filter((a) => a.id < before);
		const items = rows.slice(0, limit);
		return HttpResponse.json({
			items,
			next_cursor: rows.length > limit ? String(items[items.length - 1].id) : null
		});
	})
];
