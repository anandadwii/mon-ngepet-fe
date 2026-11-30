import { describe, expect, it } from 'vitest';
import { filtersFromUrl, filtersToQuery } from './filters.ts';
import { d1Alignment } from './review.ts';

const u = (q: string) => new URL(`http://x/signals${q}`);

describe('signal filters', () => {
	it('round trips the URL', () => {
		const q = '?source=bot-v4&mode=safe&engine=fib&shadow=true&from=2026-11-20&to=2026-11-27';
		expect(filtersToQuery(filtersFromUrl(u(q)))).toEqual(Object.fromEntries(new URLSearchParams(q)));
	});

	it('bot-v3 drops engine and shadow', () => {
		expect(filtersFromUrl(u('?source=bot-v3&engine=fib&shadow=true'))).toEqual({ source: 'bot-v3', shadow: false });
	});

	it('review and d1_bias round trip; bot-v3 drops them', () => {
		const q = '?source=bot-v4&review=none&d1_bias=with';
		expect(filtersToQuery(filtersFromUrl(u(q)))).toEqual(Object.fromEntries(new URLSearchParams(q)));
		expect(filtersFromUrl(u('?source=bot-v3&review=valid&d1_bias=against'))).toEqual({ source: 'bot-v3', shadow: false });
		expect(filtersFromUrl(u('?review=maybe&d1_bias=up'))).toEqual({ source: 'bot-v4', shadow: false });
	});

	it('d1Alignment', () => {
		const b = (D1: 'up' | 'dn' | null) => ({ D1, H4: null, H1: null, M30: null });
		expect(d1Alignment({ direction: 'long', bias: b('up') })).toBe('with');
		expect(d1Alignment({ direction: 'short', bias: b('up') })).toBe('against');
		expect(d1Alignment({ direction: 'short', bias: b('dn') })).toBe('with');
		expect(d1Alignment({ direction: 'long', bias: b(null) })).toBeNull();
		expect(d1Alignment({ direction: 'long', bias: null })).toBeNull();
	});

	it('defaults to bot-v4 issued rows', () => {
		expect(filtersFromUrl(u(''))).toEqual({ source: 'bot-v4', shadow: false });
		expect(filtersToQuery({ source: 'bot-v4', shadow: false })).toEqual({ source: 'bot-v4' });
	});
});
