import { describe, expect, it } from 'vitest';
import type { Bias, Status } from '#lib/api/types.ts';
import { buildFixtures } from '#lib/mocks/fixtures.ts';
import { biasView } from './bias.ts';

const db = buildFixtures(42);
const T = '2026-11-27T07:15:00Z';
const ago = (s: number) => new Date(Date.parse(T) - s * 1000).toISOString();
const UP: Bias = { D1: 'up', H4: 'up', H1: 'dn', M30: null };

function status(o: { bias?: Partial<Record<'safe' | 'moderate' | 'aggressive', Bias | null>>; biasAgoS?: number; stale?: boolean; hb?: boolean; legacy?: boolean } = {}): Status {
	const modes = Object.fromEntries(
		(['safe', 'moderate', 'aggressive'] as const).map((m) => {
			const base = { ...db.heartbeat.modes[m] };
			if (o.legacy) {
				delete base.bias;
				delete base.bias_at;
				delete base.muted;
				return [m, base];
			}
			return [m, { ...base, bias: o.bias?.[m] === undefined ? UP : o.bias[m], bias_at: ago(o.biasAgoS ?? 30) }];
		})
	);
	return {
		server_time: T,
		v4: {
			heartbeat: o.hb === false ? null : { at: ago(10), started_at: T, age_s: 10, stale: o.stale ?? false, payload: { ...db.heartbeat, modes } as never },
			settings: db.settings
		},
		v3: { last_signal_at: { safe: null, moderate: null, aggressive: null } }
	};
}

describe('biasView', () => {
	it('modes agree → one unlabelled row, fresh', () => {
		const v = biasView(status());
		expect(v.rows).toEqual([{ label: '', bias: UP }]);
		expect(v.dim).toBe(false);
		expect(v.asOf).toBe(ago(30));
	});
	it('a mode differs → one labelled row per mode', () => {
		const v = biasView(status({ bias: { aggressive: { ...UP, M30: 'dn' } } }));
		expect(v.rows.map((r) => r.label)).toEqual(['safe', 'moderate', 'aggressive']);
	});
	it('bias older than two ticks dims even with a fresh heartbeat (feed down)', () => {
		expect(biasView(status({ biasAgoS: 150 })).dim).toBe(true);
	});
	it('stale heartbeat dims', () => expect(biasView(status({ stale: true })).dim).toBe(true));
	it('heartbeat from an older bot (no bias keys) → one null row, dimmed, no throw', () => {
		const v = biasView(status({ legacy: true }));
		expect(v.rows).toEqual([{ label: '', bias: null }]);
		expect(v.dim).toBe(true);
		expect(v.asOf).toBeNull();
	});
	it('no heartbeat → one null row, dimmed', () => {
		const v = biasView(status({ hb: false }));
		expect(v.rows).toEqual([{ label: '', bias: null }]);
		expect(v.dim).toBe(true);
	});
});
