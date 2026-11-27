import { ApiError, unwrap } from '#lib/api/client.ts';
import { filtersToQuery, type SignalFilters } from './filters.ts';

export async function downloadCsv(f: SignalFilters): Promise<void> {
	const qs = new URLSearchParams(filtersToQuery(f));
	let res: Response;
	try {
		res = await fetch(`${location.origin}/api/v1/signals.csv?${qs}`, { credentials: 'same-origin' });
	} catch {
		throw new ApiError(0, 'network', 'Network error');
	}
	if (!res.ok) {
		const body = await res.json().catch(() => undefined);
		await unwrap(Promise.resolve({ error: body ?? {}, response: res }));
	}
	const name =
		/filename="?([^";]+)"?/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'signals.csv';
	const href = URL.createObjectURL(await res.blob());
	const a = Object.assign(document.createElement('a'), { href, download: name });
	a.click();
	// revoking in the same tick can cancel the download (Firefox)
	setTimeout(() => URL.revokeObjectURL(href), 100);
}
