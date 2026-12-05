<script lang="ts">
	import Loading from '#lib/ui/Loading.svelte';
	import Select from '#lib/ui/Select.svelte';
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
	const field = 'flex flex-col gap-1.5 text-sm font-medium';
	const hid = $props.id();
</script>

<div class="flex flex-col gap-5">
	<div class="flex flex-wrap items-end gap-4">
		<div class="{field} w-44">
			<label for="{hid}-rows">Rows</label>
			<Select id="{hid}-rows" value={dim} onchange={(v) => (dim = v as typeof dim)} options={opts.map((d) => ({ value: d, label: DIM_LABEL[d] }))} />
		</div>
		<div class="{field} w-44">
			<label for="{hid}-cols">Columns</label>
			<Select
				id="{hid}-cols"
				value={dim2}
				onchange={(v) => (dim2 = v as typeof dim2)}
				options={[{ value: '', label: 'None' }, ...opts.filter((d) => d !== dim).map((d) => ({ value: d, label: DIM_LABEL[d] }))]}
			/>
		</div>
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
		<p role="alert" class="text-fault">{error}</p>
	{:else if data && grid}
		{#if data.cells.every((c) => c.n === 0)}
			<p class="text-muted-foreground">No signals in this scope yet</p>
		{:else}
			<div class="overflow-x-auto rounded-lg border p-2">
				<table class="border-separate border-spacing-1 text-xs">
					<caption class="sr-only">{DIM_LABEL[data.dim]}{data.dim2 ? ` by ${DIM_LABEL[data.dim2]}` : ''}</caption>
					{#if data.dim2}
						<thead>
							<tr>
								<th scope="col" class="px-2 text-left font-medium text-muted-foreground"
									>{DIM_LABEL[data.dim]} \ {DIM_LABEL[data.dim2]}</th
								>
								{#each grid.cols as c (c)}
									<th scope="col" class="px-1 font-medium text-muted-foreground">{keyLabel(data.dim2, c ?? '')}</th>
								{/each}
							</tr>
						</thead>
					{:else}
						<thead>
							<tr>
								<th scope="col" class="px-2 text-left font-medium text-muted-foreground">{DIM_LABEL[data.dim]}</th>
								<th scope="col" class="px-2 font-medium text-muted-foreground"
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
											class="min-w-16 rounded-md px-2 py-1.5 text-center {cell.low_sample ? 'border border-dashed' : ''}"
										>
											<span data-v class="block font-medium {cell.low_sample ? 'text-muted-foreground' : 'text-foreground'}"
												>{shown(cell)}</span
											>
											<span class="block text-muted-foreground">n={cell.n}</span>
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
			<p class="text-sm text-muted-foreground">
				Cells with n under {data.min_sample} are muted and untinted.{metric === 'win_rate'
					? ' Win rate tint is centred at 50%.'
					: ''}
			</p>
		{/if}
	{:else}
		<Loading kind="block" label="Loading breakdown" />
	{/if}
</div>
