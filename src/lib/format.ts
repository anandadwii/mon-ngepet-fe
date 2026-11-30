const TZ = 'Asia/Jakarta';

const dtf = new Intl.DateTimeFormat('en-GB', {
	timeZone: TZ,
	year: 'numeric',
	month: 'short',
	day: 'numeric',
	hour: '2-digit',
	minute: '2-digit',
	hourCycle: 'h23'
});
const dayFmt = new Intl.DateTimeFormat('en-CA', {
	timeZone: TZ,
	year: 'numeric',
	month: '2-digit',
	day: '2-digit'
});

function parts(iso: string): Record<string, string> {
	const out: Record<string, string> = {};
	for (const p of dtf.formatToParts(new Date(iso))) out[p.type] = p.value;
	return out;
}

export function fmtWib(iso: string, kind: 'datetime' | 'date' | 'time' | 'short'): string {
	const p = parts(iso);
	const date = `${p.day} ${p.month}`;
	const time = `${p.hour}:${p.minute}`;
	switch (kind) {
		case 'datetime':
			return `${date} ${p.year} ${time} WIB`;
		case 'date':
			return `${date} ${p.year}`;
		case 'time':
			return time;
		case 'short':
			return `${date} ${time}`;
	}
}

/** `YYYY-MM-DD` of the instant in WIB. */
export function wibDay(iso: string): string {
	return dayFmt.format(new Date(iso));
}

export function todayWib(nowMs: number = Date.now()): string {
	return dayFmt.format(new Date(nowMs));
}

export function age(iso: string, nowMs: number): string {
	const s = Math.max(0, Math.floor((nowMs - Date.parse(iso)) / 1000));
	if (s < 60) return `${s}s`;
	const m = Math.floor(s / 60);
	if (m < 60) return `${m}m`;
	const h = Math.floor(m / 60);
	if (h < 24) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
	return `${Math.floor(h / 24)}d`;
}

const MINUS = '−';

export function signedR(r: number | null): string {
	if (r == null) return '—';
	const abs = Math.abs(r).toFixed(2);
	if (abs === '0.00') return '0.00R';
	return `${r > 0 ? '+' : MINUS}${abs}R`;
}

export function signedPips(x: number | null): string {
	if (x == null) return '—';
	const abs = Math.abs(x).toFixed(1);
	if (abs === '0.0') return '0.0';
	return `${x > 0 ? '+' : MINUS}${abs}`;
}

export function pct(x: number | null): string {
	return x == null ? '—' : `${(x * 100).toFixed(1)}%`;
}

export function price(x: number | null): string {
	return x == null ? '—' : x.toFixed(2);
}

export function pips(x: number | null): string {
	return x == null ? '—' : x.toFixed(1);
}

export function tone(
	value: number | null,
	lowSample = false
): 'pos' | 'neg' | 'neutral' | 'muted' {
	if (lowSample) return 'muted';
	if (value == null || value === 0) return 'neutral';
	return value > 0 ? 'pos' : 'neg';
}
