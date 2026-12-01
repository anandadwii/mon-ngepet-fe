<script lang="ts">
	import { createTheme, Vela, type InputValue } from '@luxalgo/vela';
	import { untrack } from 'svelte';
	import { api, unwrap } from '#lib/api/client.ts';
	import type { Bars, Mode, Signal, Source, Timeframe } from '#lib/api/types.ts';
	import { can } from '#lib/auth/can.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { wibDay } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import { createDrawingSync, type DrawingRecord } from './drawings.ts';
	import { loadIndicators, saveIndicators, snapshotIndicators } from './indicators.ts';
	import { overlaysFor, visibleRangeFor } from './overlays.ts';
	import { createProvider, TF_MS, TF_TO_VELA, type ChartMeta } from './provider.ts';

	let {
		tf,
		source,
		mode,
		shadow,
		focusSignalId,
		height = 480,
		onready
	}: {
		tf: Timeframe;
		source: Source;
		mode: Mode;
		shadow: boolean;
		focusSignalId?: number;
		height?: number;
		onready?: (c: Vela | null) => void;
	} = $props();

	let el: HTMLDivElement;
	let chart = $state<Vela | null>(null);
	let meta = $state<ChartMeta>({});
	let reconnecting = $state(false);
	let saveFailing = $state(false);
	// signal overlays: never persisted, never sent to the drawings API
	const overlayIds = new Set<string>();
	const canDraw = $derived(can(session.me?.role, 'draw'));

	function store(): Storage | null {
		try {
			return localStorage;
		} catch {
			return null;
		}
	}

	function isDark(): boolean {
		const t = document.documentElement.dataset.theme;
		if (t) return t === 'dark';
		return matchMedia('(prefers-color-scheme: dark)').matches;
	}

	function theme() {
		const css = getComputedStyle(document.documentElement);
		const v = (n: string) => css.getPropertyValue(n).trim();
		return createTheme({
			base: isDark() ? 'dark' : 'light',
			colors: { background: v('--clay'), accent: v('--violet'), up: v('--teal'), down: v('--loss-ink') },
			font: 'DM Sans, system-ui, sans-serif',
			radius: 'md'
		});
	}

	// mount; remounts only when the focused signal changes. A deep link frames its window on
	// the first paint (Vela's `visibleRange` option loads that depth in one pass;
	// setVisibleRange after ready only frames bars already loaded).
	$effect(() => {
		const focusId = focusSignalId;
		let c: Vela | null = null;
		let dead = false;
		const mo = new MutationObserver(() => c?.setTheme(theme()));
		const mq = matchMedia('(prefers-color-scheme: dark)');
		const retheme = () => c?.setTheme(theme());
		const offs: (() => void)[] = [];
		let timer: ReturnType<typeof setTimeout> | undefined;
		let snapshot: DrawingRecord[] = [];
		const write = untrack(() => canDraw);
		const sync = createDrawingSync({
			// after destroy, the last snapshot taken before it
			all: () => (dead || !c ? snapshot : (snapshot = c.drawings.all())),
			exclude: overlayIds,
			canWrite: write,
			put: (id, r) => unwrap(api.PUT('/chart/drawings/{id}', { params: { path: { id } }, body: { data: r } })),
			del: (id) => unwrap(api.DELETE('/chart/drawings/{id}', { params: { path: { id } } })),
			onError: (f) => (saveFailing = f)
		});

		(async () => {
			const focus =
				focusId == null
					? null
					: await unwrap(api.GET('/signals/{id}', { params: { path: { id: focusId } } })).catch(() => null);
			if (dead) return;
			const provider = createProvider({
				fetchBars: (t, to, limit) =>
					// openapi-fetch widens the Bar tuple to number[]
					unwrap(api.GET('/market/bars', { params: { query: { tf: t, to, limit } } })) as Promise<Bars>,
				onMeta: (m) => {
					meta = { ...meta, ...m };
					reconnecting = false;
				},
				onReconnect: () => (reconnecting = false)
			});
			const t = untrack(() => tf);
			const range = focus ? visibleRangeFor(focus, Date.now()) : null;
			c = new Vela(el, {
				symbol: 'mon:XAUUSD',
				timeframe: TF_TO_VELA[t],
				live: true,
				freePan: true,
				drawings: { toolbar: write },
				theme: theme(),
				// deep enough to reach the signal, framed on the first paint
				...(range
					? {
							visibleRange: range,
							bars: Math.min(10_000, Math.ceil((Date.now() - range.from) / TF_MS[t]) + 100)
						}
					: {})
			});
			c.data.registerProvider('mon', provider);
			await c.ready();
			if (dead) return;
			// shared drawings first: fromJSON replaces every drawing, so it must precede the overlays
			const rows = await unwrap(api.GET('/chart/drawings')).then(
				// the row key is the id: unique across browsers, unlike Vela's dw-N
				(r) => r.items.map((d) => ({ ...d.data, id: d.id })),
				() => [] as DrawingRecord[]
			);
			if (dead) return;
			c.drawings.fromJSON({ version: 1, drawings: rows });
			const loaded = c.drawings.all();
			if (!write) for (const d of loaded) c.drawings.lock(d.id);
			sync.seed(loaded);
			const schedule = () => {
				clearTimeout(timer);
				timer = setTimeout(() => sync.flush(), 400);
			};
			for (const ev of ['drawing:created', 'drawing:edited', 'drawing:removed', 'drawing:history'] as const)
				offs.push(c.on(ev, schedule));
			const cc = c;
			for (const i of loadIndicators(store()))
				cc.addNativeIndicator(i.type, { inputs: i.inputs as Record<string, InputValue> });
			const saveInd = () => saveIndicators(store(), snapshotIndicators(cc.indicators()));
			for (const ev of ['indicator:added', 'indicator:removed', 'indicator:inputs'] as const) offs.push(cc.on(ev, saveInd));
			chart = c;
			untrack(() => onready?.(cc));
			mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
			mq.addEventListener('change', retheme);
		})();

		return () => {
			if (c && timer !== undefined) {
				clearTimeout(timer);
				snapshot = c.drawings.all();
				dead = true;
				sync.flush();
			}
			dead = true;
			for (const off of offs) off();
			mo.disconnect();
			mq.removeEventListener('change', retheme);
			c?.destroy();
			chart = null;
			untrack(() => onready?.(null));
		};
	});

	// timeframe switch in place
	$effect(() => {
		const t = TF_TO_VELA[tf];
		if (chart && chart.market.timeframe !== t) chart.setMarket({ timeframe: t });
	});

	// overlays for the scope; never persisted, locked, replaced on scope/tf change
	$effect(() => {
		const c = chart;
		const scope = { source, mode, shadow, tf, focusSignalId };
		if (!c) return;
		let stale = false;
		(async () => {
			await c.ready();
			let focus: Signal | null = null;
			if (scope.focusSignalId != null) {
				focus = await unwrap(api.GET('/signals/{id}', { params: { path: { id: scope.focusSignalId } } }));
				if (stale) return;
			}
			const range = c.getVisibleRange() ?? { from: Date.now() - 86400_000, to: Date.now() };
			const page = await unwrap(
				api.GET('/signals', {
					params: {
						query: {
							source: scope.source,
							mode: scope.mode,
							...(scope.shadow ? { shadow: true } : {}),
							from: wibDay(new Date(range.from).toISOString()),
							to: wibDay(new Date(range.to).toISOString()),
							limit: 500
						}
					}
				})
			);
			if (stale) return;
			for (const id of overlayIds) c.drawings.remove(id);
			overlayIds.clear();
			const rows = focus && !page.items.some((s) => s.id === focus.id) ? [...page.items, focus] : page.items;
			for (const s of rows)
				for (const o of overlaysFor(s, Date.now())) {
					const d = c.drawings.add(o.type, {
						anchors: o.anchors,
						style: { ...o.style, lineWidth: s.id === scope.focusSignalId ? 2 : o.style.lineWidth },
						...(o.position ? { props: o.position } : {}),
						...(o.text ? { text: { value: o.text.value, size: 'small', hAlign: 'center', vAlign: 'top' } } : {})
					});
					if (d) {
						c.drawings.lock(d.id);
						overlayIds.add(d.id);
					}
				}
		})().catch(() => {});
		return () => (stale = true);
	});

	const backup = $derived(meta.feed?.feed?.active === 'backup');
</script>

<div class="flex flex-col gap-3">
	<div class="flex min-h-7 flex-wrap gap-2" aria-live="polite">
		{#if meta.market?.state === 'closed'}<Badge tone="neutral">Market closed</Badge>{/if}
		{#if meta.market?.stale}<Badge tone="fault">Stale quote</Badge>{/if}
		{#if backup}<Badge tone="fault">Bot price from another broker (cTrader backup)</Badge>{/if}
		{#if meta.source === 'recording'}<Badge tone="neutral">Recorded data</Badge>{/if}
		{#if reconnecting}<Badge tone="fault">Reconnecting…</Badge>{/if}
		{#if saveFailing}<Badge tone="fault">Drawing not saved, retrying</Badge>{/if}
	</div>
	<div class="overflow-hidden rounded-base shadow-inset-deep">
		<div bind:this={el} style:height="{height}px" class="w-full"></div>
	</div>
</div>
