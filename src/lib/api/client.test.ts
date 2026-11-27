import { describe, expect, it, vi } from 'vitest';
import { ApiError, setOnUnauthenticated, unwrap } from './client';

describe('unwrap', () => {
	it('unwrap returns data', async () => {
		expect(await unwrap(Promise.resolve({ data: { a: 1 }, response: new Response() }))).toEqual({
			a: 1
		});
	});

	it('unwrap maps the error envelope', async () => {
		const p = unwrap(
			Promise.resolve({
				error: { error: { code: 'missing_scope', message: 'source and mode are required' } },
				response: new Response(null, { status: 400 })
			})
		);
		await expect(p).rejects.toBeInstanceOf(ApiError);
		await expect(p).rejects.toMatchObject({
			status: 400,
			code: 'missing_scope',
			message: 'source and mode are required'
		});
	});

	it('unwrap maps network failure', async () => {
		await expect(unwrap(Promise.reject(new TypeError('fetch failed')))).rejects.toMatchObject({
			status: 0,
			code: 'network'
		});
	});

	it('401 calls onUnauthenticated', async () => {
		const spy = vi.fn();
		setOnUnauthenticated(spy);
		const p = unwrap(
			Promise.resolve({
				error: { error: { code: 'unauthenticated', message: 'login required' } },
				response: new Response(null, { status: 401 })
			})
		);
		await expect(p).rejects.toMatchObject({ status: 401, code: 'unauthenticated' });
		expect(spy).toHaveBeenCalledTimes(1);
	});
});
