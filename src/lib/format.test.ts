import { describe, expect, it } from 'vitest';
import { age, fmtWib, pct, pips, price, signedPips, signedR, todayWib, tone, wibDay } from './format';

describe('format (runs under TZ=America/New_York)', () => {
	it('fmtWib renders WIB', () => {
		const iso = '2026-11-27T07:15:30Z';
		expect(fmtWib(iso, 'datetime')).toBe('27 Nov 2026 14:15 WIB');
		expect(fmtWib(iso, 'date')).toBe('27 Nov 2026');
		expect(fmtWib(iso, 'time')).toBe('14:15');
		expect(fmtWib(iso, 'short')).toBe('27 Nov 14:15');
	});

	it('wibDay buckets by WIB midnight', () => {
		expect(wibDay('2026-11-26T17:30:00Z')).toBe('2026-11-27');
		expect(wibDay('2026-11-26T16:59:00Z')).toBe('2026-11-26');
		expect(todayWib(Date.parse('2026-11-26T17:30:00Z'))).toBe('2026-11-27');
	});

	it('age', () => {
		const now = Date.parse('2026-11-27T10:00:00Z');
		const ago = (s: number) => new Date(now - s * 1000).toISOString();
		expect(age(ago(27), now)).toBe('27s');
		expect(age(ago(4 * 60 + 10), now)).toBe('4m');
		expect(age(ago(2 * 3600 + 5 * 60), now)).toBe('2h 5m');
		expect(age(ago(3 * 86400 + 4 * 3600), now)).toBe('3d');
	});

	it('signedR', () => {
		expect(signedR(0.71)).toBe('+0.71R');
		expect(signedR(-1.09)).toBe('−1.09R');
		expect(signedR(0)).toBe('0.00R');
		expect(signedR(null)).toBe('—');
	});

	it('signedPips', () => {
		expect(signedPips(42)).toBe('+42.0');
		expect(signedPips(-18.46)).toBe('−18.5');
		expect(signedPips(0.02)).toBe('0.0');
		expect(signedPips(null)).toBe('—');
	});

	it('numbers', () => {
		expect(pct(0.5357)).toBe('53.6%');
		expect(pct(null)).toBe('—');
		expect(price(4093)).toBe('4093.00');
		expect(pips(21)).toBe('21.0');
		expect(pips(null)).toBe('—');
	});

	it('tone', () => {
		expect(tone(1.2)).toBe('pos');
		expect(tone(-0.3)).toBe('neg');
		expect(tone(0)).toBe('neutral');
		expect(tone(null)).toBe('neutral');
		expect(tone(1.2, true)).toBe('muted');
	});
});
