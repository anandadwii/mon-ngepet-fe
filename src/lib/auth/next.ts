const PROBE = 'http://app.invalid';

/**
 * Only same-origin paths survive; anything else (open redirect) becomes '/'. Resolved through
 * the URL parser, which strips tabs/newlines and reads `\` as `/` exactly like the browser.
 */
export function safeNext(raw: string | null): string {
	if (!raw || !raw.startsWith('/')) return '/';
	try {
		const u = new URL(raw, PROBE);
		return u.origin === PROBE ? u.pathname + u.search + u.hash : '/';
	} catch {
		return '/';
	}
}
