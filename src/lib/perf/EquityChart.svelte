<script lang="ts">
	import { Area, Axis, Chart, Points, Rule, Spline, Svg } from 'layerchart';
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { Equity } from '#lib/api/types.ts';
	import { fmtWib, signedR, tone } from '#lib/format.ts';
	import Readout from '#lib/ui/Readout.svelte';
	import { scopeToQuery, type PerfScope } from './scope.ts';

	let { scope }: { scope: PerfScope } = $props();

	let data = $state<Equity | null>(null);
	let error = $state<string | null>(null);

	$effect(() => {
		const query = scopeToQuery(scope);
		let stale = false;
		error = null;
		unwrap(api.GET('/performance/equity', { params: { query: query as never } }))
			.then((d) => !stale && (data = d))
			.catch((e) => !stale && (error = e instanceof ApiError ? e.message : 'Failed to load'));
		return () => (stale = true);
	});

	const pts = $derived((data?.points ?? []).map((p) => ({ ...p, x: Date.parse(p.t), dd: -p.drawdown })));
	const range = $derived(pts.length ? [pts[0].x, pts[pts.length - 1].x] : [0, 0]);
	const markers = $derived(
		(data?.markers ?? [])
			.map((m) => ({ ...m, x: Date.parse(m.activated_at) }))
			.filter((m) => m.x >= range[0] && m.x <= range[1])
	);
	const day = (v: number) => fmtWib(new Date(v).toISOString(), 'date').slice(0, -5);
	const t = (v: number | null, low: boolean) => {
		const x = tone(v, low);
		return x === 'muted' ? 'neutral' : x;
	};
</script>

{#if error}
	<p role="alert" class="text-fault-ink">{error}</p>
{:else if data && data.points.length === 0}
	<p class="text-ink-muted">No resolved signals in this scope yet</p>
{:else if data}
	{@const s = data.summary}
	<div class="flex flex-col gap-6">
		<div class="grid gap-4 sm:grid-cols-3">
			<Readout label="Total R" value={signedR(s.total_r)} n={s.n} lowSample={s.low_sample} tone={t(s.total_r, s.low_sample)} />
			<Readout label="Max drawdown" value="{s.max_drawdown.toFixed(2)}R" n={s.n} lowSample={s.low_sample} />
			<Readout label="Longest losing streak" value={String(s.longest_losing_streak)} n={s.n} lowSample={s.low_sample} />
		</div>

		<div class="rounded-base p-4 shadow-inset-deep">
			<div class="h-64" role="img" aria-label="Cumulative R per resolved signal, WIB dates">
				<Chart data={pts} x="x" y="cum_r" yNice padding={{ left: 40, bottom: 24, top: 8, right: 8 }}>
					<Svg>
						<Axis placement="left" grid rule format={(v: number) => `${v}R`} />
						<Axis placement="bottom" format={day} ticks={5} />
						<Rule y={0} class="stroke-ink-muted" />
						{#each markers as m (m.config_id)}
							<Rule x={m.x} class="stroke-violet" stroke-dasharray="4 4" />
						{/each}
						<Spline class="stroke-violet-ink stroke-2" />
						<Points r={3} class="fill-violet-ink" />
					</Svg>
				</Chart>
			</div>
			<div class="mt-2 h-24" role="img" aria-label="Drawdown from the running peak">
				<Chart data={pts} x="x" y="dd" yNice padding={{ left: 40, bottom: 8, top: 4, right: 8 }}>
					<Svg>
						<Axis placement="left" ticks={2} format={(v: number) => `${v}R`} />
						<Area y0={() => 0} y1="dd" class="fill-loss-ink/25" />
					</Svg>
				</Chart>
			</div>
		</div>
		{#if markers.length}
			<p class="text-sm text-ink-muted">
				Config activations: {markers.map((m) => `#${m.config_id} · ${day(m.x)}`).join(', ')}
			</p>
		{/if}
		<p class="text-sm text-ink-muted">Each point is one resolved signal; lines are straight, not smoothed.</p>
	</div>
{:else}
	<p class="text-ink-muted">Loading…</p>
{/if}
