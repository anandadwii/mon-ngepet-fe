<script lang="ts">
	import { createTheme, Vela } from '@luxalgo/vela';
	import { untrack } from 'svelte';
	import { api, unwrap } from '#lib/api/client.ts';
	import type { Bars, Mode, Signal, Source, Timeframe } from '#lib/api/types.ts';
	import { wibDay } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import { overlaysFor, visibleRangeFor } from './overlays.ts';
	import { createProvider, TF_MS, TF_TO_VELA, type ChartMeta } from './provider.ts';

	let {
		tf,
		source,
		mode,
		shadow,
		focusSignalId,
		height = 480
	}: {
		tf: Timeframe;
		source: Source;
		mode: Mode;
		shadow: boolean;
		focusSignalId?: number;
		height?: number;
	} = $props();

	let el: HTMLDivElement;
	let chart = $state<Vela | null>(null);
	let meta = $state<ChartMeta>({});
	let reconnecting = $state(false);
	let ids: string[] = [];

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
				drawings: { toolbar: false },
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
			chart = c;
			mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
			mq.addEventListener('change', retheme);
		})();

		return () => {
			dead = true;
			mo.disconnect();
			mq.removeEventListener('change', retheme);
			c?.destroy();
			chart = null;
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
			for (const id of ids) c.drawings.remove(id);
			ids = [];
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
						ids.push(d.id);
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
	</div>
	<div class="overflow-hidden rounded-base shadow-inset-deep">
		<div bind:this={el} style:height="{height}px" class="w-full"></div>
	</div>
</div>
