/** Only same-origin absolute paths survive; anything else (open redirect) becomes '/'. */
export function safeNext(raw: string | null): string {
	if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/';
	return raw;
}
