import createClient from 'openapi-fetch';
import type { paths } from './schema';
import type { ErrorCode } from './types';

export const api = createClient<paths>({
	// absolute so Node's fetch (tests) accepts it; same origin in the browser
	baseUrl: typeof location === 'undefined' ? '/api/v1' : `${location.origin}/api/v1`,
	credentials: 'same-origin',
	// late-bound so a fetch patched after import (MSW) is used
	fetch: (req) => globalThis.fetch(req)
});

export class ApiError extends Error {
	constructor(
		public status: number,
		public code: ErrorCode | 'network',
		message: string
	) {
		super(message);
		this.name = 'ApiError';
	}
}

let onUnauthenticated: () => void = () => {};

export function setOnUnauthenticated(fn: () => void): void {
	onUnauthenticated = fn;
}

type Envelope = { error?: { code?: ErrorCode; message?: string } };

export async function unwrap<T>(
	p: Promise<{ data?: T; error?: unknown; response: Response }>
): Promise<T> {
	let r: Awaited<typeof p>;
	try {
		r = await p;
	} catch {
		throw new ApiError(0, 'network', 'Network error');
	}
	const { status } = r.response;
	if (status === 401) onUnauthenticated();
	if (r.error !== undefined || !r.response.ok) {
		const e = (r.error as Envelope | undefined)?.error;
		throw new ApiError(status, e?.code ?? 'internal', e?.message ?? `HTTP ${status}`);
	}
	return r.data as T;
}
