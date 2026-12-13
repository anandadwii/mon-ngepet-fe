import type { EditableKey } from '#lib/api/types.ts';

/** The bot's runtime descriptor adds kinds the generated EditableKey enum does not list yet. */
export type RtKey = Omit<EditableKey, 'kind'> & { kind: EditableKey['kind'] | 'symbol' | 'time' | 'orderedSubset' };

const SYMBOL = /^[A-Za-z0-9._]{3,20}$/;
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Parses a form value like the bot's parseValue + BOUNDS (bot/src/v4/runtime.js). UX only: the bot's
 * refusal is the authority. Throws an Error with a user-facing message.
 */
export function toProposeArgs(path: string, raw: unknown, editable: Record<string, RtKey>): { path: string; value: unknown } {
	const d = editable[path];
	if (!d) throw new Error(`${path} is not editable`);
	const s = String(raw ?? '').trim();
	switch (d.kind) {
		case 'orderedSubset': {
			const v = Array.isArray(raw) ? raw.map(String) : s.split(',').map((x) => x.trim()).filter(Boolean);
			const opts = (d.options ?? []).map(String);
			if (!v.length) throw new Error('Pick at least one provider');
			if (new Set(v).size !== v.length) throw new Error('No provider twice');
			if (v.some((x) => !opts.includes(x))) throw new Error(`Providers: ${opts.join(', ')}`);
			return { path, value: v };
		}
		case 'int': {
			const n = Number(s);
			if (s === '' || !Number.isInteger(n) || n < (d.lo ?? -Infinity) || n > (d.hi ?? Infinity))
				throw new Error(`Must be a whole number between ${d.lo} and ${d.hi}`);
			return { path, value: n };
		}
		case 'enum':
			if (!(d.options ?? []).map(String).includes(s)) throw new Error(`Choose one of ${(d.options ?? []).join(', ')}`);
			return { path, value: s };
		case 'symbol':
			if (!SYMBOL.test(s)) throw new Error('3–20 characters: letters, digits, . or _');
			return { path, value: s };
		case 'time':
			if (!HHMM.test(s)) throw new Error('Use HH:MM (24-hour)');
			return { path, value: s };
		default:
			throw new Error(`${path} is not editable`);
	}
}
