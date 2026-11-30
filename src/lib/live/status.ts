import type { Signal, Status } from '#lib/api/types.ts';

/** One bot tick (60 s) plus slack. */
const ONE_TICK_MS = 63_000;

export function botDown(s: Status): boolean {
	return s.v4.heartbeat == null || s.v4.heartbeat.stale;
}

/** Desired (bot_settings) and running (heartbeat) state disagree for longer than one tick. */
export function settingsMismatch(s: Status): boolean {
	const hb = s.v4.heartbeat?.payload;
	const st = s.v4.settings;
	if (!hb || !st) return false;
	if (hb.paused === st.paused && hb.forward_mode === st.forward_mode) return false;
	return Date.parse(s.server_time) - Date.parse(st.updated_at) > ONE_TICK_MS;
}

export function rowAction(sig: Signal): 'cancel' | 'close' | null {
	if (sig.source !== 'bot-v4' || sig.shadow) return null;
	if (sig.status === 'pending') return 'cancel';
	if (sig.status === 'triggered') return 'close';
	return null;
}

/** Desired state (bot_settings) wins; the heartbeat is the fallback before settings exist. */
export function isPaused(s: Status): boolean {
	return s.v4.settings?.paused ?? s.v4.heartbeat?.payload.paused ?? false;
}
