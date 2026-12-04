import { Marked } from 'marked';
import type { BriefSummary, CalendarEvent } from '#lib/api/types.ts';
import { wibDay } from '#lib/format.ts';

export type Slot = {
	time: string;
	events: CalendarEvent[];
	briefs: BriefSummary[];
};
export type Day = { day: string; slots: Slot[] };

/** Events by WIB day then by time; a brief joins the slot whose time equals its release_at, or opens its own. */
export function groupCalendar(events: CalendarEvent[], briefs: BriefSummary[]): Day[] {
	const slots = new Map<number, Slot>(); // keyed by epoch ms: the BE and Postgres spell UTC differently
	const at = (iso: string) => {
		const k = Date.parse(iso);
		let s = slots.get(k);
		if (!s) slots.set(k, (s = { time: iso, events: [], briefs: [] }));
		return s;
	};
	for (const e of events) at(e.time).events.push(e);
	for (const b of briefs) at(b.release_at).briefs.push(b);
	const days: Day[] = [];
	for (const [, s] of [...slots].sort((a, b) => a[0] - b[0])) {
		const d = wibDay(s.time);
		if (days.at(-1)?.day !== d) days.push({ day: d, slots: [] });
		days.at(-1)!.slots.push(s);
	}
	return days;
}

export function fmtValue(x: number | null, unit: string | null): string {
	if (x === null) return '—';
	return unit === 'percent' ? `${x}%` : String(x);
}

const esc = (s: string) =>
	s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

// Briefs carry text fetched from the web: raw HTML is shown as text, images as their alt text,
// and only http(s), relative and #anchor links stay links.
const md = new Marked({
	gfm: true,
	renderer: {
		html: ({ text }) => esc(text),
		image: ({ text }) => esc(text),
		link({ href, tokens }) {
			const label = this.parser.parseInline(tokens);
			return /^(https?:\/\/|\/|#)/i.test(href)
				? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`
				: label;
		}
	}
});

export function renderMarkdown(src: string): string {
	return md.parse(src, { async: false });
}

type Grade = NonNullable<BriefSummary['grade']>;

/** A missed move after a pass is not a loss: it stays neutral. */
export const GRADE: Record<Grade, { label: string; tone: 'pos' | 'neg' | 'neutral' }> = {
	hit: { label: 'hit', tone: 'pos' },
	miss: { label: 'miss', tone: 'neg' },
	'pass-ok': { label: 'passed · right', tone: 'pos' },
	'pass-missed': { label: 'passed · missed move', tone: 'neutral' }
};

/** Signed number with a real minus, e.g. +52.3 / −0.43; null → —. */
export function signed(x: number | null | undefined, digits = 1): string {
	if (x == null) return '—';
	return `${x > 0 ? '+' : x < 0 ? '−' : ''}${Math.abs(x).toFixed(digits)}`;
}
