// In-memory mock state. Executes commands the way bot v4 would (spec §6.2).
import type { Command, Mode, Role, SignalDetail } from '#lib/api/types.ts';
import { signedR } from '#lib/format.ts';
import { buildFixtures, type MockDb } from './fixtures.ts';
import { sizingError } from '#lib/configs/execution.ts';
import { jsonDiff } from './metrics.ts';
import { barAt, TF_SEC } from './bars.ts';

export type MockState = {
	db: MockDb;
	role: Role | null;
	userId: number | null;
	stale: boolean;
	commandOutcome: 'done' | 'failed' | 'expired';
	commandDelayMs: number;
};

const KEY = 'mock';
const persist = import.meta.env.MODE !== 'test' && typeof localStorage !== 'undefined';

function fresh(): MockState {
	return {
		db: buildFixtures(42),
		role: null,
		userId: null,
		stale: false,
		commandOutcome: 'done',
		commandDelayMs: 4000
	};
}

function load(): MockState {
	if (persist) {
		try {
			const raw = localStorage.getItem(KEY);
			if (raw) {
				const f = fresh();
				const saved = JSON.parse(raw);
				return { ...f, ...saved, db: { ...f.db, ...saved.db } }; // keep keys added since it was saved
			}
		} catch {
			/* storage blocked or corrupt */
		}
	}
	return fresh();
}

export const mock: MockState = load();

export function saveMock(): void {
	if (!persist) return;
	try {
		localStorage.setItem(KEY, JSON.stringify(mock));
	} catch {
		/* storage blocked */
	}
}

export function resetMockState(): void {
	const keep = { role: mock.role, userId: mock.userId };
	Object.assign(mock, fresh(), persist ? keep : {});
	saveMock();
}

const nowIso = () => new Date(Date.now()).toISOString();
const MODES_ORDER: Mode[] = ['safe', 'moderate', 'aggressive'];
const r2 = (x: number) => Math.round(x * 100) / 100;
const LADDER_PCT = [50, 30, 10, 10];
const COST_R = 0.05;

class Refusal extends Error {}

function liveCount(mode: Mode): number {
	return mock.db.signals.filter(
		(s) =>
			s.source === 'bot-v4' &&
			s.mode === mode &&
			!s.shadow &&
			(s.status === 'pending' || s.status === 'triggered')
	).length;
}

function refreshLive(mode: Mode) {
	const rt = mock.db.heartbeat.modes[mode];
	rt.live = liveCount(mode);
	rt.draining = rt.draining.filter((id) =>
		mock.db.signals.some(
			(s) =>
				s.source === 'bot-v4' &&
				s.config_id === id &&
				(s.status === 'pending' || s.status === 'triggered')
		)
	);
}

function setPaused(paused: boolean, by: string) {
	const { settings, heartbeat } = mock.db;
	settings.paused = paused;
	settings.updated_at = nowIso();
	settings.updated_by = by;
	heartbeat.paused = paused;
	for (const m of Object.values(heartbeat.modes)) m.paused = paused;
}

/** Last closed M1 close, the price a manual close uses. */
function lastClose(): number {
	const sec = TF_SEC.M1;
	const open = Math.floor(Date.now() / 1000 / sec) * sec - sec;
	return barAt('M1', open)[4];
}

function closeAtMarket(s: SignalDetail, name: string) {
	const px = lastClose();
	const sgn = s.direction === 'long' ? 1 : -1;
	const risk = Math.abs(s.entry - s.sl);
	const hits = s.tp_hits.length;
	const filled = LADDER_PCT.slice(0, hits).reduce((a, p, i) => a + (p / 100) * (i + 1), 0);
	const rest = LADDER_PCT.slice(hits).reduce((a, p) => a + p, 0) / 100;
	const rExit = ((px - s.entry) * sgn) / risk;
	const rNet = r2(filled + rest * rExit - COST_R);
	s.status = 'closed';
	s.closed_at = nowIso();
	s.exit_price = px;
	s.r_net = rNet;
	s.r_net_v3 = r2(hits ? 0.5 + 0.5 * rExit : rExit);
	s.pnl_pips = Math.round(((px - s.entry) * sgn) / 0.01) / 10;
	s.outcome = hits ? (`tp${hits}` as SignalDetail['outcome']) : rNet > 0 ? 'win' : rNet < 0 ? 'loss' : 'breakeven';
	s.notes = `manual close (web: ${name})`;
	return { exit_price: px, r_net: rNet, outcome: s.outcome };
}

function withPath(obj: Record<string, unknown>, path: string, value: unknown) {
	const copy = structuredClone(obj);
	const keys = path.split('.');
	let o = copy as Record<string, unknown>;
	for (const k of keys.slice(0, -1)) o = (o[k] ??= {}) as Record<string, unknown>;
	o[keys[keys.length - 1]] = value;
	return copy;
}

const fmt = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v));
const diffLines = (a: unknown, b: unknown) =>
	jsonDiff(a, b).map((d) =>
		d.op === 'added'
			? `+ ${d.path}: ${fmt(d.new)}`
			: d.op === 'removed'
				? `− ${d.path}: ${fmt(d.old)}`
				: `${d.path}: ${fmt(d.old)} → ${fmt(d.new)}`
	);

function validate(path: string, value: unknown) {
	if (mock.db.locked.includes(path)) throw new Refusal(`${path} is locked`);
	const d = mock.db.editable[path];
	if (!d) throw new Refusal(`${path} tidak bisa diubah dari web`);
	const bad = (why: string) => new Refusal(`${path}: ${why}`);
	if (d.kind === 'num' || d.kind === 'int') {
		if (typeof value !== 'number' || (d.kind === 'int' && !Number.isInteger(value)))
			throw bad(d.kind === 'int' ? 'harus bilangan bulat' : 'harus angka');
		if (value < (d.lo ?? -Infinity) || value > (d.hi ?? Infinity))
			throw bad(`harus antara ${d.lo} dan ${d.hi}`);
	} else if (d.kind === 'bool' && typeof value !== 'boolean') throw bad('harus true/false');
	else if (d.kind === 'enum' && !d.options?.some((o) => fmt(o) === fmt(value)))
		throw bad('pilihan tidak dikenal');
	else if (d.kind === 'subset') {
		if (!Array.isArray(value) || !value.length || value.some((v) => !d.options?.includes(v)))
			throw bad('pilih minimal satu dari daftar');
	} else if (d.kind === 'permutation') {
		const opts = [...(d.options ?? [])].map(String).sort();
		if (!Array.isArray(value) || fmt([...value].map(String).sort()) !== fmt(opts))
			throw bad('harus memuat semua engine');
	} else if (d.kind === 'exit') {
		const tps = (value as { tps?: { r: number; pct: number }[] })?.tps;
		if (!Array.isArray(tps) || !tps.length) throw bad('tps wajib diisi');
		if (tps.reduce((a, t) => a + t.pct, 0) !== 100) throw bad('total persen harus 100');
		if (tps.some((t, i) => i > 0 && t.r <= tps[i - 1].r)) throw bad('R harus naik di tiap langkah');
	}
}

type Result = NonNullable<Command['result']>;

function run(c: Command, name: string): Result {
	const by = `web:${c.requested_by}`;
	const args = c.args as Record<string, unknown>;
	const v4 = mock.db.configs.v4;
	switch (c.type) {
		case 'pause':
			setPaused(true, by);
			return { message: 'Dijeda. Semua mode berhenti mengirim sinyal baru.' };
		case 'resume':
			setPaused(false, by);
			return { message: 'Dilanjutkan. Sinyal baru aktif lagi.' };
		case 'set_forward_mode': {
			const mode = args.mode as Mode;
			mock.db.settings.forward_mode = mode;
			mock.db.settings.updated_at = nowIso();
			mock.db.settings.updated_by = by;
			mock.db.heartbeat.forward_mode = mode;
			return { message: `Mode forward sekarang ${mode}.`, forward_mode: mode };
		}
		case 'set_muted': {
			const mode = args.mode as Mode;
			const muted = args.muted === true;
			const rest = mock.db.settings.muted_modes.filter((m) => m !== mode);
			mock.db.settings.muted_modes = muted ? MODES_ORDER.filter((m) => m === mode || rest.includes(m)) : rest;
			mock.db.settings.updated_at = nowIso();
			mock.db.settings.updated_by = by;
			mock.db.heartbeat.modes[mode].muted = muted;
			return {
				message: muted ? `🔇 ${mode} di-mute: tidak ada sinyal baru di topic-nya. Bot tetap jalan dan mencatat.` : `🔔 ${mode} aktif lagi di Telegram.`,
				mode,
				muted
			};
		}
		case 'cancel': {
			const id = Number(args.signal_id);
			const s = mock.db.signals.find(
				(x) =>
					x.id === id &&
					x.source === 'bot-v4' &&
					!x.shadow &&
					(x.status === 'pending' || x.status === 'triggered')
			);
			if (!s) throw new Refusal(`#${id} bukan sinyal aktif`);
			if (s.status === 'pending') {
				s.status = 'cancelled';
				s.closed_at = nowIso();
				s.notes = `manual cancel (web: ${name})`;
				refreshLive(s.mode);
				return { message: `Sinyal #${id} dibatalkan.`, signal_id: id, action: 'cancelled' };
			}
			const x = closeAtMarket(s, name);
			refreshLive(s.mode);
			return {
				message: `Ditutup manual ${x.exit_price.toFixed(2)} · ${signedR(x.r_net)}`,
				signal_id: id,
				action: 'closed',
				...x
			};
		}
		case 'propose': {
			const mode = args.mode as Mode;
			const path = String(args.path);
			validate(path, args.value);
			const active = v4.find((r) => r.mode === mode && r.status === 'active')!;
			const old = v4.find((r) => r.mode === mode && r.status === 'proposed');
			if (old) old.status = 'rejected';
			const id = Math.max(...v4.map((r) => r.id)) + 1;
			const params = withPath(active.params, path, args.value);
			v4.push({
				id,
				version: 'v4',
				mode,
				status: 'proposed',
				parent_id: active.id,
				created_by: 'user',
				rationale: `${args.rationale} — via web by ${name}`,
				created_at: nowIso(),
				activated_at: null,
				params
			});
			return {
				message: `Usulan #${id} dibuat dari #${active.id}.${old ? ` #${old.id} otomatis ditolak.` : ''}`,
				config_id: id,
				parent_id: active.id,
				replaced_id: old?.id ?? null,
				diff: diffLines(active.params, params)
			};
		}
		case 'propose_runtime':
		case 'activate_runtime':
		case 'reject_runtime':
			return { message: 'mock: runtime command diterima' };
		case 'set_allow_trade':
			mock.db.trade = { ...mock.db.trade, allow_trade: args.on === true, updated_at: nowIso(), updated_by: by };
			return { message: `Trading ${args.on === true ? 'aktif' : 'dimatikan'}.` };
		case 'set_execute': {
			const mode = args.mode as Mode;
			const rest = mock.db.trade.execute_modes.filter((m) => m !== mode);
			mock.db.trade = {
				...mock.db.trade,
				execute_modes: args.on === true ? MODES_ORDER.filter((m) => m === mode || rest.includes(m)) : rest,
				updated_at: nowIso(),
				updated_by: by
			};
			return { message: `Eksekusi ${mode} ${args.on === true ? 'aktif' : 'dimatikan'}.` };
		}
		case 'set_sizing': {
			const kind = args.kind as 'fixed' | 'riskPct';
			const err = sizingError({ kind, value: Number(args.value) }, 1);
			if (err) throw new Refusal(err);
			mock.db.trade = { ...mock.db.trade, sizing: { kind, value: Number(args.value) }, updated_at: nowIso(), updated_by: by };
			return { message: `Sizing: ${kind === 'fixed' ? `${args.value} lot` : `risk ${args.value}%`}.` };
		}
		case 'activate': {
			const id = Number(args.config_id);
			const row = v4.find((r) => r.id === id && r.status === 'proposed');
			if (!row) throw new Refusal(`#${id} bukan usulan`);
			const old = v4.find((r) => r.mode === row.mode && r.status === 'active')!;
			old.status = 'retired';
			row.status = 'active';
			row.activated_at = nowIso();
			const rt = mock.db.heartbeat.modes[row.mode];
			rt.config_id = id;
			rt.draining = [...rt.draining, old.id];
			refreshLive(row.mode);
			return {
				message: `Mode ${row.mode} pindah ke #${id} (dari #${old.id}). Sinyal aktif selesai dengan config lama.`,
				mode: row.mode,
				config_id: id,
				old_id: old.id,
				diff: diffLines(old.params, row.params)
			};
		}
		case 'reject': {
			const id = Number(args.config_id);
			const row = v4.find((r) => r.id === id && r.status === 'proposed');
			if (!row) throw new Refusal(`#${id} bukan usulan`);
			row.status = 'rejected';
			return { message: `Usulan #${id} ditolak.` };
		}
	}
}

export function executeCommand(c: Command): Command {
	const done = { ...c, finished_at: nowIso() };
	if (mock.commandOutcome === 'expired')
		return { ...done, status: 'expired', result: { message: 'kedaluwarsa: lebih dari 10 menit di antrean' } };
	if (mock.commandOutcome === 'failed')
		return { ...done, status: 'failed', result: { message: 'mock: dipaksa gagal' } };
	try {
		return { ...done, status: 'done', result: run(c, c.requested_by_name) };
	} catch (e) {
		if (e instanceof Refusal) return { ...done, status: 'failed', result: { message: e.message } };
		throw e;
	}
}

/** Finish every queued command older than `commandDelayMs` (the bot's next tick). */
export function settleCommands(): void {
	let changed = false;
	mock.db.commands = mock.db.commands.map((c) => {
		if (c.status !== 'queued' || Date.now() - Date.parse(c.created_at) < mock.commandDelayMs)
			return c;
		changed = true;
		return executeCommand(c);
	});
	if (changed) saveMock();
}
