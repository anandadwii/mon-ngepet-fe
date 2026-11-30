import { describe, expect, it } from 'vitest';
import type { Signal, Status } from '#lib/api/types.ts';
import { buildFixtures } from '#lib/mocks/fixtures.ts';
import { botDown, isMuted, rowAction, settingsMismatch } from './status.ts';

const db = buildFixtures(42);
const T = '2026-11-27T07:15:00Z';

function status(over: { settingsAgoS?: number; paused?: boolean; hb?: boolean; stale?: boolean } = {}): Status {
	return {
		server_time: T,
		v4: {
			heartbeat:
				over.hb === false
					? null
					: { at: T, started_at: T, age_s: 20, stale: over.stale ?? false, payload: { ...db.heartbeat, paused: false } },
			settings: {
				...db.settings,
				paused: over.paused ?? false,
				updated_at: new Date(Date.parse(T) - (over.settingsAgoS ?? 3600) * 1000).toISOString()
			}
		},
		v3: { last_signal_at: { safe: null, moderate: null, aggressive: null } }
	};
}

describe('settingsMismatch', () => {
	it('false when equal', () => expect(settingsMismatch(status())).toBe(false));
	it('false when differing for 30 s', () =>
		expect(settingsMismatch(status({ paused: true, settingsAgoS: 30 }))).toBe(false));
	it('true when differing for 70 s', () =>
		expect(settingsMismatch(status({ paused: true, settingsAgoS: 70 }))).toBe(true));
	it('false with no heartbeat', () =>
		expect(settingsMismatch(status({ paused: true, settingsAgoS: 70, hb: false }))).toBe(false));
});

describe('botDown', () => {
	it('null heartbeat', () => expect(botDown(status({ hb: false }))).toBe(true));
	it('stale heartbeat', () => expect(botDown(status({ stale: true }))).toBe(true));
	it('fresh heartbeat', () => expect(botDown(status())).toBe(false));
});

describe('rowAction', () => {
	const base = db.signals[0] as Signal;
	const s = (p: Partial<Signal>): Signal => ({ ...base, source: 'bot-v4', shadow: false, ...p });
	it('pending v4 → cancel', () => expect(rowAction(s({ status: 'pending' }))).toBe('cancel'));
	it('triggered v4 → close', () => expect(rowAction(s({ status: 'triggered' }))).toBe('close'));
	it('shadow → null', () => expect(rowAction(s({ status: 'pending', shadow: true }))).toBeNull());
	it('bot-v3 → null', () => expect(rowAction(s({ status: 'pending', source: 'bot-v3' }))).toBeNull());
	it('closed → null', () => expect(rowAction(s({ status: 'closed' }))).toBeNull());
});

describe('mute', () => {
	const withMutes = (settings: string[] | null, hb: string[], agoS = 3600): Status => {
		const s = status({ settingsAgoS: agoS });
		const modes = { ...s.v4.heartbeat!.payload.modes };
		for (const m of ['safe', 'moderate', 'aggressive'] as const) modes[m] = { ...modes[m], muted: hb.includes(m) };
		s.v4.heartbeat!.payload = { ...s.v4.heartbeat!.payload, modes };
		s.v4.settings = settings == null ? null : { ...s.v4.settings!, muted_modes: settings as never };
		return s;
	};
	it('no mismatch when muted sets match in any order', () =>
		expect(settingsMismatch(withMutes(['aggressive', 'safe'], ['safe', 'aggressive']))).toBe(false));
	it('mismatch after a tick when they differ', () =>
		expect(settingsMismatch(withMutes(['safe'], [], 70))).toBe(true));
	it('isMuted: settings win', () => expect(isMuted(withMutes(['safe'], []), 'safe')).toBe(true));
	it('isMuted: heartbeat when settings are null', () => {
		expect(isMuted(withMutes(null, ['moderate']), 'moderate')).toBe(true);
		expect(isMuted(withMutes(null, ['moderate']), 'safe')).toBe(false);
	});
});
