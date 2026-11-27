// Vela DataProvider over GET /market/bars and the SSE stream (spec §7.9).
import type { DataProvider, OHLCV } from '@luxalgo/vela';
import type { Bar, Bars, StreamFeedEvent, StreamMarketEvent, Timeframe } from '#lib/api/types.ts';

export const TF_TO_VELA: Record<Timeframe, string> = {
	M1: '1',
	M5: '5',
	M15: '15',
	M30: '30',
	H1: '60',
	H4: '240',
	D1: '1D'
};

export const TF_MS: Record<Timeframe, number> = {
	M1: 60_000,
	M5: 300_000,
	M15: 900_000,
	M30: 1_800_000,
	H1: 3_600_000,
	H4: 14_400_000,
	D1: 86_400_000
};

const ALIASES: Record<string, Timeframe> = {
	'1m': 'M1',
	'5m': 'M5',
	'15m': 'M15',
	'30m': 'M30',
	'1h': 'H1',
	'4h': 'H4',
	D: 'D1',
	'1d': 'D1'
};

export function velaToTf(s: string): Timeframe {
	const hit = (Object.entries(TF_TO_VELA) as [Timeframe, string][]).find(([, v]) => v === s);
	if (hit) return hit[0];
	const alias = ALIASES[s] ?? ALIASES[s.toLowerCase()];
	if (alias) return alias;
	throw new Error(`unsupported timeframe ${s}`);
}

export type ChartMeta = {
	source?: 'biquote' | 'recording';
	market?: StreamMarketEvent;
	feed?: StreamFeedEvent;
};

const toOhlcv = ([t, open, high, low, close, volume]: Bar): OHLCV => ({
	time: t * 1000,
	open,
	high,
	low,
	close,
	volume
});

export function createProvider(deps: {
	fetchBars: (tf: Timeframe, to?: number, limit?: number) => Promise<Bars>;
	openStream?: (tf: Timeframe) => EventSource;
	onMeta: (m: ChartMeta) => void;
	onReconnect?: () => void;
}): DataProvider {
	const open = deps.openStream ?? ((tf) => new EventSource(`/api/v1/market/stream?tf=${tf}`));
	return {
		// the time axis follows the symbol's zone: the team reads WIB
		getSymbolInfo: async (ticker) => ({
			ticker,
			description: 'Gold / US Dollar',
			timezone: 'Asia/Jakarta',
			session: '24x7'
		}),
		async getBars(_ticker, timeframe, range) {
			const tf = velaToTf(timeframe);
			// Vela's `to` is an inclusive open time in ms; the API's is exclusive seconds.
			const to = range.to == null ? undefined : Math.floor(range.to / 1000) + 1;
			const want = range.limit ?? 500;
			const res = await deps.fetchBars(tf, to, Math.min(1000, want));
			let rows = res.bars;
			let recording = res.source === 'recording';
			// The API caps a page at 1000 bars: page backward to fill a deeper `limit`, and
			// to cover a `from` window.
			const fromS = range.from == null ? null : range.from / 1000;
			const short = () => (fromS == null ? rows.length < want : rows[0][0] > fromS);
			for (let i = 0; i < 20 && rows.length && short(); i++) {
				const need = range.from == null ? want - rows.length : 1000;
				const older = await deps.fetchBars(tf, rows[0][0], Math.min(1000, Math.max(1, need)));
				if (!older.bars.length) break;
				recording ||= older.source === 'recording';
				rows = [...older.bars.filter((b) => b[0] < rows[0][0]), ...rows];
			}
			if (fromS != null) rows = rows.filter((b) => b[0] >= fromS);
			deps.onMeta({ source: recording ? 'recording' : 'biquote' });
			const out = rows.map(toOhlcv);
			if (to == null && res.forming) out.push(toOhlcv(res.forming));
			return out;
		},
		subscribe(_ticker, timeframe, onBar) {
			const es = open(velaToTf(timeframe));
			let broken = false;
			const on = <T>(type: string, fn: (d: T) => void) =>
				es.addEventListener(type, (e) => fn(JSON.parse((e as MessageEvent).data) as T));
			on<{ bar: Bar }>('bar', (d) => onBar(toOhlcv(d.bar)));
			on<{ bar: Bar }>('close', (d) => onBar(toOhlcv(d.bar)));
			on<StreamMarketEvent>('market', (market) => deps.onMeta({ market }));
			on<StreamFeedEvent>('feed', (feed) => deps.onMeta({ feed }));
			es.addEventListener('error', () => (broken = true));
			es.addEventListener('open', () => {
				if (broken) deps.onReconnect?.();
				broken = false;
			});
			return () => es.close();
		}
	};
}
