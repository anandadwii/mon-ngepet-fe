import { describe, expect, it } from 'vitest';
import { safeNext } from './next.ts';

describe('safeNext', () => {
	it('keeps same-origin paths', () => expect(safeNext('/signals?x=1')).toBe('/signals?x=1'));
	it.each(['//evil.com', '/\\evil.com', 'https://evil.com', null])('rejects %s', (raw) =>
		expect(safeNext(raw)).toBe('/')
	);
});
