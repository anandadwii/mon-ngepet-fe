import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Bars } from '#lib/api/types.ts';
import { createProvider, TF_TO_VELA, velaToTf } from './provider.ts';

const bars = (source: Bars['source'] = 'biquote'): Bars => ({
	tf: 'M15',
	bars: [
		[1795739400, 1, 2, 0.5, 1.5, 10],
		[1795740300, 1.5, 2.5, 1, 2, 11]
	],
	forming: [1795741200, 2, 3, 1.8, 2.9, 4],
	source
});

class FakeES {
	static last: FakeES;
	listeners: Record<string, ((e: MessageEvent) => void)[]> = {};
	closed = false;
	constructor(public url: string) {
		FakeES.last = this;
	}
	addEventListener(type: string, fn: (e: MessageEvent) => void) {
		(this.listeners[type] ??= []).push(fn);
	}
	emit(type: string, data?: unknown) {
		for (const fn of this.listeners[type] ?? []) fn(new MessageEvent(type, { data: JSON.stringify(data) }));
	}
	close() {
		this.closed = true;
	}
}

afterEach(() => vi.unstubAllGlobals());

describe('timeframes', () => {
	it('maps both ways', () => {
		expect(TF_TO_VELA.H4).toBe('240');
		expect(velaToTf('1D')).toBe('D1');
		expect(velaToTf('15')).toBe('M15');
	});
});

describe('getBars', () => {
	it('latest bars plus forming, ms times', async () => {
		const fetchBars = vi.fn(async () => bars());
		const p = createProvider({ fetchBars, onMeta: () => {} });
		const out = await p.getBars('XAUUSD', '15', {});
		expect(fetchBars).toHaveBeenCalledWith('M15', undefined, 500);
		expect(out.map((b) => b.time)).toEqual([1795739400000, 1795740300000, 1795741200000]);
		expect(out[0]).toEqual({ time: 1795739400000, open: 1, high: 2, low: 0.5, close: 1.5, volume: 10 });
	});

	it('to (ms, inclusive) becomes exclusive seconds and skips forming', async () => {
		const fetchBars = vi.fn(async () => bars());
		const p = createProvider({ fetchBars, onMeta: () => {} });
		const out = await p.getBars('XAUUSD', '15', { to: 1795740300000, limit: 300 });
		expect(fetchBars).toHaveBeenCalledWith('M15', 1795740301, 300);
		expect(out).toHaveLength(2);
	});

	it('pages backward until `from` is covered', async () => {
		const M15 = 900;
		const page = (to: number, limit: number): Bars => ({
			tf: 'M15',
			bars: Array.from({ length: limit }, (_, i) => {
				const t = Math.floor((to - 1) / M15) * M15 - (limit - 1 - i) * M15;
				return [t, 1, 1, 1, 1, 1] as Bars['bars'][number];
			}),
			forming: null,
			source: 'recording'
		});
		const now = 1795741200;
		const fetchBars = vi.fn(async (_tf: string, to?: number, limit = 500) => page(to ?? now, limit));
		const p = createProvider({ fetchBars, onMeta: () => {} });
		const from = (now - 2500 * M15) * 1000;
		const out = await p.getBars('XAUUSD', '15', { from, to: (now - M15) * 1000 });
		expect(fetchBars.mock.calls.length).toBe(3);
		expect(out[0].time).toBeGreaterThanOrEqual(from);
		expect(out[0].time - from).toBeLessThan(M15 * 1000);
		const times = out.map((b) => b.time);
		expect(new Set(times).size).toBe(times.length);
		expect([...times].sort((a, b) => a - b)).toEqual(times);
	});

	it('pages backward to fill a limit above the API cap', async () => {
		const M15 = 900;
		const now = 1795741200;
		const fetchBars = vi.fn(async (_tf: string, to?: number, limit = 500): Promise<Bars> => ({
			tf: 'M15',
			bars: Array.from({ length: limit }, (_, i) => {
				const t = Math.floor(((to ?? now) - 1) / M15) * M15 - (limit - 1 - i) * M15;
				return [t, 1, 1, 1, 1, 1] as Bars['bars'][number];
			}),
			forming: to == null ? [now, 1, 1, 1, 1, 1] : null,
			source: 'biquote'
		}));
		const p = createProvider({ fetchBars, onMeta: () => {} });
		const out = await p.getBars('XAUUSD', '15', { limit: 2500 });
		expect(fetchBars.mock.calls[0]).toEqual(['M15', undefined, 1000]);
		expect(out).toHaveLength(2501); // 2500 closed + forming
		const times = out.map((b) => b.time);
		expect(new Set(times).size).toBe(times.length);
	});

	it('reports a recording source', async () => {
		const onMeta = vi.fn();
		const p = createProvider({ fetchBars: async () => bars('recording'), onMeta });
		await p.getBars('XAUUSD', '15', { to: 1795740300000 });
		expect(onMeta).toHaveBeenCalledWith({ source: 'recording' });
	});
});

describe('symbol info', () => {
	it('renders the time axis in WIB', async () => {
		const p = createProvider({ fetchBars: async () => bars(), onMeta: () => {} });
		expect(await p.getSymbolInfo!('XAUUSD')).toMatchObject({ timezone: 'Asia/Jakarta' });
	});
});

describe('subscribe', () => {
	it('streams bars, reports meta, reconnects and closes', () => {
		vi.stubGlobal('EventSource', FakeES);
		const onMeta = vi.fn();
		const onReconnect = vi.fn();
		const onBar = vi.fn();
		const p = createProvider({ fetchBars: async () => bars(), onMeta, onReconnect });
		const stop = p.subscribe!('XAUUSD', '15', onBar);
		const es = FakeES.last;
		expect(es.url).toBe('/api/v1/market/stream?tf=M15');
		es.emit('bar', { tf: 'M15', bar: [1795741200, 2, 3, 1.8, 2.95, 5] });
		expect(onBar).toHaveBeenCalledWith({ time: 1795741200000, open: 2, high: 3, low: 1.8, close: 2.95, volume: 5 });
		es.emit('market', { state: 'closed', stale: false });
		expect(onMeta).toHaveBeenCalledWith({ market: { state: 'closed', stale: false } });
		es.emit('open');
		expect(onReconnect).not.toHaveBeenCalled();
		es.emit('error');
		es.emit('open');
		expect(onReconnect).toHaveBeenCalledTimes(1);
		stop();
		expect(es.closed).toBe(true);
	});
});
