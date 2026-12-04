import { describe, expect, it } from 'vitest';
import type { BriefSummary, CalendarEvent } from '#lib/api/types.ts';
import { fmtValue, groupCalendar, renderMarkdown, signed } from './news.ts';

const ev = (id: string, time: string): CalendarEvent => ({
	id,
	time,
	name: id,
	unit: 'percent',
	actual: null,
	consensus: 0.1,
	previous: 0.4
});
const brief = (id: number, release_at: string): BriefSummary => ({
	id,
	kind: 'cpi',
	release_at,
	verdict: 'NO-TRADE',
	path: 'C',
	confidence: 4,
	tradeability: 6,
	grade: null
});

describe('groupCalendar', () => {
	it('groups by WIB day and time, attaches briefs by instant, keeps orphans', () => {
		const days = groupCalendar(
			[ev('cpi', '2026-12-10T13:30:00Z'), ev('core', '2026-12-10T13:30:00Z'), ev('fed', '2026-12-09T19:00:00Z')],
			// Postgres spells the same instant with +00:00; the 15:00Z brief has no event
			[brief(1, '2026-12-10T13:30:00+00:00'), brief(2, '2026-12-10T15:00:00+00:00')]
		);
		// 19:00Z Dec 9 = 02:00 WIB Dec 10: same WIB day as CPI
		expect(days.map((d) => d.day)).toEqual(['2026-12-10']);
		const [fed, cpi, orphan] = days[0].slots;
		expect(fed.events.map((e) => e.id)).toEqual(['fed']);
		expect(cpi.events.map((e) => e.id)).toEqual(['cpi', 'core']);
		expect(cpi.briefs.map((b) => b.id)).toEqual([1]);
		expect(orphan.events).toEqual([]);
		expect(orphan.briefs.map((b) => b.id)).toEqual([2]);
	});

	it('formats values', () => {
		expect(fmtValue(0.1, 'percent')).toBe('0.1%');
		expect(fmtValue(3.86, 'none')).toBe('3.86');
		expect(fmtValue(null, 'percent')).toBe('—');
		expect(signed(-0.43, 2)).toBe('−0.43');
		expect(signed(52.3)).toBe('+52.3');
		expect(signed(0)).toBe('0.0');
		expect(signed(null)).toBe('—');
	});
});

describe('renderMarkdown', () => {
	it('renders tables and keeps http links', () => {
		const html = renderMarkdown('| a | b |\n|---|---|\n| 1 | 2 |\n\n[bls](https://bls.gov)');
		expect(html).toContain('<table>');
		expect(html).toContain('<a href="https://bls.gov" target="_blank" rel="noopener noreferrer">bls</a>');
	});

	it('escapes raw HTML and drops unsafe links and images', () => {
		const html = renderMarkdown(
			'<script>alert(1)</script>\n\nhi <img src=x onerror=alert(1)> [x](javascript:alert(1)) ![pic](https://e.vil/p.png)'
		);
		expect(html).not.toMatch(/<script|<img|href="javascript/i);
		expect(html).toContain('&lt;script&gt;');
		expect(html).toContain('x');
	});
});
