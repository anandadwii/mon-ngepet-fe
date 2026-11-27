import { describe, expect, it } from 'vitest';
import { filtersFromUrl, filtersToQuery } from './filters.ts';

const u = (q: string) => new URL(`http://x/signals${q}`);

describe('signal filters', () => {
	it('round trips the URL', () => {
		const q = '?source=bot-v4&mode=safe&engine=fib&shadow=true&from=2026-11-20&to=2026-11-27';
		expect(filtersToQuery(filtersFromUrl(u(q)))).toEqual(Object.fromEntries(new URLSearchParams(q)));
	});

	it('bot-v3 drops engine and shadow', () => {
		expect(filtersFromUrl(u('?source=bot-v3&engine=fib&shadow=true'))).toEqual({ source: 'bot-v3', shadow: false });
	});

	it('defaults to bot-v4 issued rows', () => {
		expect(filtersFromUrl(u(''))).toEqual({ source: 'bot-v4', shadow: false });
		expect(filtersToQuery({ source: 'bot-v4', shadow: false })).toEqual({ source: 'bot-v4' });
	});
});
