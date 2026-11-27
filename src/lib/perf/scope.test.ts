import { describe, expect, it } from 'vitest';
import { scopeFromUrl, scopeToQuery } from './scope.ts';

const u = (q: string) => new URL(`http://x/performance${q}`);

describe('perf scope', () => {
	it('round trips', () => {
		const q = '?source=bot-v4&mode=safe&config_id=31&engine=fib&shadow=true&from=2026-11-20&to=2026-11-27';
		expect(scopeToQuery(scopeFromUrl(u(q)))).toEqual(Object.fromEntries(new URLSearchParams(q)));
	});
	it('bot-v3 drops engine and shadow', () =>
		expect(scopeFromUrl(u('?source=bot-v3&mode=safe&engine=fib&shadow=true'))).toEqual({
			source: 'bot-v3',
			mode: 'safe',
			shadow: false
		}));
	it('defaults', () => expect(scopeFromUrl(u(''))).toEqual({ source: 'bot-v4', mode: 'moderate', shadow: false }));
});
