<script lang="ts">
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { Breakdown, BreakdownCell, BreakdownDim } from '#lib/api/types.ts';
	import { pct, signedR } from '#lib/format.ts';
	import Segmented from '#lib/ui/Segmented.svelte';
	import { dayFill } from './calendar.ts';
	import { DIM_LABEL, dimOptions, keyLabel, toGrid } from './heatmap.ts';
	import { scopeToQuery, type PerfScope } from './scope.ts';

	let { scope }: { scope: PerfScope } = $props();

	type Metric = 'expectancy' | 'win_rate' | 'total_r';
	let dim = $state<BreakdownDim>('hour');
	let dim2 = $state<BreakdownDim | ''>('');
	let metric = $state<Metric>('expectancy');
	let data = $state<Breakdown | null>(null);
	let error = $state<string | null>(null);

	const opts = $derived(dimOptions(scope.source));
	$effect(() => {
		if (!opts.includes(dim)) dim = 'hour';
		if (dim2 && (!opts.includes(dim2) || dim2 === dim)) dim2 = '';
	});

	$effect(() => {
		const query = { ...scopeToQuery(scope), dim, ...(dim2 ? { dim2 } : {}) };
		let stale = false;
		error = null;
		unwrap(api.GET('/performance/breakdown', { params: { query: query as never } }))
			.then((d) => !stale && (data = d))
			.catch((e) => !stale && (error = e instanceof ApiError ? e.message : 'Failed to load'));
		return () => (stale = true);
	});

	const grid = $derived(data ? toGrid(data.cells) : null);
	const raw = (c: BreakdownCell) =>
		metric === 'expectancy' ? c.expectancy_r : metric === 'win_rate' ? c.win_rate : c.total_r;
	const shown = (c: BreakdownCell) =>
		metric === 'win_rate' ? pct(c.win_rate) : signedR(metric === 'expectancy' ? c.expectancy_r : c.total_r);
	const centred = (c: BreakdownCell) => {
		const v = raw(c);
		return v == null ? 0 : metric === 'win_rate' ? v - 0.5 : v;
	};
	const maxAbs = $derived(
		metric === 'win_rate'
			? 0.5
			: Math.max(0, ...(data?.cells ?? []).filter((c) => !c.low_sample).map((c) => Math.abs(centred(c))))
	);
	const field = 'flex flex-col gap-1 text-sm font-medium';
</script>

<div class="flex flex-col gap-5">
	<div class="flex flex-wrap items-end gap-4">
		<label class={field}
			>Rows
			<select bind:value={dim}>
				{#each opts as d (d)}<option value={d}>{DIM_LABEL[d]}</option>{/each}
			</select>
		</label>
		<label class={field}
			>Columns
			<select bind:value={dim2}>
				<option value="">None</option>
				{#each opts.filter((d) => d !== dim) as d (d)}<option value={d}>{DIM_LABEL[d]}</option>{/each}
			</select>
		</label>
		<Segmented
			label="Metric"
			value={metric}
			options={[
				{ value: 'expectancy', label: 'Expectancy' },
				{ value: 'win_rate', label: 'Win rate' },
				{ value: 'total_r', label: 'Total R' }
			]}
			onchange={(v) => (metric = v as Metric)}
		/>
	</div>

	{#if error}
		<p role="alert" class="text-fault-ink">{error}</p>
	{:else if data && grid}
		{#if data.cells.every((c) => c.n === 0)}
			<p class="text-ink-muted">No signals in this scope yet</p>
		{:else}
			<div class="overflow-x-auto rounded-base p-3 shadow-inset-deep">
				<table class="border-separate border-spacing-1 text-xs">
					<caption class="sr-only">{DIM_LABEL[data.dim]}{data.dim2 ? ` by ${DIM_LABEL[data.dim2]}` : ''}</caption>
					{#if data.dim2}
						<thead>
							<tr>
								<th scope="col" class="px-2 text-left font-medium text-ink-muted"
									>{DIM_LABEL[data.dim]} \ {DIM_LABEL[data.dim2]}</th
								>
								{#each grid.cols as c (c)}
									<th scope="col" class="px-1 font-medium text-ink-muted">{keyLabel(data.dim2, c ?? '')}</th>
								{/each}
							</tr>
						</thead>
					{:else}
						<thead>
							<tr>
								<th scope="col" class="px-2 text-left font-medium text-ink-muted">{DIM_LABEL[data.dim]}</th>
								<th scope="col" class="px-2 font-medium text-ink-muted"
									>{metric === 'win_rate' ? 'Win rate' : metric === 'total_r' ? 'Total R' : 'Expectancy'}</th
								>
							</tr>
						</thead>
					{/if}
					<tbody>
						{#each grid.rows as r (r)}
							<tr>
								<th scope="row" class="px-2 text-left font-medium whitespace-nowrap">{keyLabel(data.dim, r)}</th>
								{#each grid.cols as c (c)}
									{@const cell = grid.at(r, c)}
									{#if cell}
										<td
											data-testid="cell-{r}-{c}"
											data-low={cell.low_sample}
											style:background={cell.low_sample ? undefined : dayFill(centred(cell), maxAbs)}
											class="min-w-16 rounded-inner px-2 py-1.5 text-center {cell.low_sample ? 'shadow-inset-sm' : ''}"
										>
											<span data-v class="block font-medium {cell.low_sample ? 'text-ink-muted' : 'text-ink'}"
												>{shown(cell)}</span
											>
											<span class="block text-ink-muted">n={cell.n}</span>
										</td>
									{:else}
										<td></td>
									{/if}
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
			<p class="text-sm text-ink-muted">
				Cells with n under {data.min_sample} are muted and untinted.{metric === 'win_rate'
					? ' Win rate tint is centred at 50%.'
					: ''}
			</p>
		{/if}
	{:else}
		<p class="text-ink-muted">Loading…</p>
	{/if}
</div>
