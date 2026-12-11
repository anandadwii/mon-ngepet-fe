<script lang="ts">
	import Loading from '#lib/ui/Loading.svelte';
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { Metrics, PerformanceSummary } from '#lib/api/types.ts';
	import { pct, signedPips, signedR, tone } from '#lib/format.ts';
	import Segmented from '#lib/ui/Segmented.svelte';
	import { scopeToQuery, type PerfScope } from './scope.ts';

	let { scope }: { scope: PerfScope } = $props();

	let groupBy = $state<'day' | 'week'>('day');
	let data = $state<PerformanceSummary | null>(null);
	let byConfig = $state<PerformanceSummary | null>(null);
	let error = $state<string | null>(null);

	$effect(() => {
		const query = scopeToQuery(scope);
		const g = groupBy;
		let stale = false;
		error = null;
		const get = (group_by: 'day' | 'week' | 'config') =>
			unwrap(api.GET('/performance/summary', { params: { query: { ...query, group_by } as never } }));
		Promise.all([get(g), get('config')])
			.then(([a, b]) => {
				if (stale) return;
				data = a;
				byConfig = b;
			})
			.catch((e) => !stale && (error = e instanceof ApiError ? e.message : 'Failed to load'));
		return () => (stale = true);
	});

	const v4 = $derived(scope.source === 'bot-v4');
	const ink = { pos: 'text-pos', neg: 'text-neg', neutral: 'text-foreground', muted: 'text-muted-foreground' };
	const val = (m: Metrics, x: number | null) => ink[tone(x, m.low_sample)];
	const plain = (m: Metrics) => (m.low_sample ? 'text-muted-foreground' : '');
	const td = 'flex justify-between gap-3 md:table-cell md:px-3 md:py-2.5 md:text-right md:last:pr-0';
	const lbl = 'text-muted-foreground md:hidden';
	// desk: the header sticks while long day lists scroll; its hairline is a shadow because borders don't stick
	const th = 'px-3 pt-2 pb-3 font-medium md:sticky md:top-0 md:z-10 md:bg-card md:shadow-[inset_0_-1px_0_var(--border)]';
	// `start` is a WIB calendar day (YYYY-MM-DD): format it as-is, in UTC, so no zone shifts it
	const thisYear = String(new Date().getFullYear());
	const dayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
	const day = (start: string) =>
		dayFmt.format(new Date(`${start}T00:00:00Z`)).replace(',', '') + (start.startsWith(thisYear) ? '' : ` ${start.slice(0, 4)}`);
	const period = (key: string, start: string | null) =>
		!start ? key : key.includes('-W') ? `Week of ${day(start).slice(4)}` : day(start);
	const heads = $derived([
		'n', 'Filled', 'Resolved', 'Wins', 'Losses', 'Win rate', 'Total R', 'Expectancy',
		...(v4 ? ['v3-rule R'] : []), 'Pips'
	]);
</script>

{#snippet cells(m: Metrics)}
	{#snippet cell(label: string, value: string, cls: string, col?: string)}
		<td class={td}><span class={lbl}>{label}</span><span class={cls} data-col={col}>{value}</span></td>
	{/snippet}
	{@render cell('n', String(m.n), plain(m), 'n')}
	{@render cell('Filled', String(m.filled), plain(m))}
	{@render cell('Resolved', String(m.resolved), plain(m))}
	{@render cell('Wins', String(m.wins), plain(m))}
	{@render cell('Losses', String(m.losses), plain(m))}
	{@render cell('Win rate', pct(m.win_rate), plain(m), 'win_rate')}
	{@render cell('Total R', signedR(m.total_r), val(m, m.total_r), 'total_r')}
	{@render cell('Expectancy', signedR(m.expectancy_r), val(m, m.expectancy_r))}
	{#if v4}
		{@render cell('v3-rule R', signedR(m.total_r_v3rule), val(m, m.total_r_v3rule))}
	{/if}
	{@render cell('Pips', signedPips(m.pips), plain(m))}
{/snippet}

{#snippet table(title: string, s: PerformanceSummary, first: string, label: (key: string, start: string | null) => string, totals: boolean, testid: string)}
	<table class="block w-full text-sm md:table md:border-collapse">
		<caption class="sr-only">{title}</caption>
		<thead class="hidden md:table-header-group">
			<tr class="text-muted-foreground">
				<th class="{th} pl-0 text-left">{first}</th>
				{#each heads as h (h)}<th class="{th} text-right last:pr-0">{h}</th>{/each}
			</tr>
		</thead>
		<tbody class="grid gap-3 md:table-row-group">
			{#each s.rows as r (r.key)}
				<tr
					data-testid="{testid}-{r.key}"
					data-low={r.metrics.low_sample}
					class="grid grid-cols-2 gap-x-6 gap-y-1 rounded-lg p-4 border md:table-row md:rounded-none md:border-x-0 md:border-t-0 md:last:border-b-0 md:p-0"
				>
					<th scope="row" class="col-span-2 pb-1 text-left font-medium md:table-cell md:px-3 md:py-2.5 md:pl-0">{label(r.key, r.start)}</th>
					{@render cells(r.metrics)}
				</tr>
			{/each}
			{#if totals && s.totals}
				<!-- desk: no fill (text would sit flush on its edge); weight and the hairline above set totals apart -->
				<tr class="grid grid-cols-2 gap-x-6 gap-y-1 rounded-lg bg-muted p-4 font-medium md:table-row md:rounded-none md:bg-transparent md:p-0">
					<th scope="row" class="col-span-2 pb-1 text-left font-semibold md:table-cell md:px-3 md:py-3 md:pl-0"
						>Totals · {scope.mode}</th
					>
					{@render cells(s.totals)}
				</tr>
			{/if}
		</tbody>
	</table>
{/snippet}

{#if error}
	<p role="alert" class="text-fault">{error}</p>
{:else if data && (data.totals?.n ?? 0) === 0}
	<p class="text-muted-foreground">No signals in this scope yet</p>
{:else if data}
	<div class="flex flex-col gap-6">
		<div class="flex flex-wrap items-center justify-between gap-4">
			<Segmented
				label="Group by"
				value={groupBy}
				options={[
					{ value: 'day', label: 'Day' },
					{ value: 'week', label: 'Week' }
				]}
				onchange={(v) => (groupBy = v as 'day' | 'week')}
			/>
			<p class="text-sm text-muted-foreground">Muted rows have n under {data.min_sample}. Days and weeks in WIB.</p>
		</div>
		{@render table('Summary', data, groupBy === 'day' ? 'Day' : 'Week', period, true, 'summary-row')}
		{#if data.totals?.review}
			{@const r = data.totals.review}
			{@const won = (w: number, of: number) => (of ? `${w}/${of} won (${Math.round((w / of) * 100)}%)` : 'none yet')}
			<dl class="flex flex-wrap gap-x-8 gap-y-2 text-sm" data-testid="review-counts">
				<div><dt class="mr-1.5 inline text-muted-foreground">Reviewed</dt><dd class="inline font-medium">{r.reviewed}</dd></div>
				<div><dt class="mr-1.5 inline text-muted-foreground">Valid</dt><dd class="inline font-medium">{r.valid} · {won(r.valid_won, r.valid)}</dd></div>
				<div><dt class="mr-1.5 inline text-muted-foreground">Invalid</dt><dd class="inline font-medium">{r.invalid} · {won(r.invalid_won, r.invalid)}</dd></div>
			</dl>
		{/if}
		{#if byConfig && byConfig.rows.length}
			<h3 class="mt-6 text-lg">By config</h3>
			{@render table('By config', byConfig, 'Config', (k) => `#${k}`, false, 'config-row')}
		{/if}
	</div>
{:else}
	<Loading kind="table" rows={8} label="Loading summary" />
{/if}
