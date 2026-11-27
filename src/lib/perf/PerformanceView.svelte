<script lang="ts">
	import Card from '#lib/ui/Card.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import ShadowBanner from '#lib/ui/ShadowBanner.svelte';
	import ScopeBar from './ScopeBar.svelte';
	import { scopeFromUrl, scopeToQuery } from './scope.ts';
	import SummaryTable from './SummaryTable.svelte';
	import EquityChart from './EquityChart.svelte';
	import CalendarGrid from './CalendarGrid.svelte';
	import Heatmap from './Heatmap.svelte';

	let { url, onquery }: { url: URL; onquery: (q: Record<string, string>) => void } = $props();

	const TABS = ['summary', 'equity', 'breakdown', 'calendar'] as const;
	type Tab = (typeof TABS)[number];
	const scope = $derived(scopeFromUrl(url));
	const tab = $derived<Tab>(TABS.find((t) => t === url.searchParams.get('tab')) ?? 'summary');

	const go = (s = scope, t: Tab = tab) => onquery({ ...scopeToQuery(s), ...(t === 'summary' ? {} : { tab: t }) });
</script>

<div class="flex flex-col gap-6">
	<Card>
		<ScopeBar value={scope} onchange={(s) => go(s)} />
	</Card>
	<Segmented
		label="View"
		value={tab}
		options={[
			{ value: 'summary', label: 'Summary' },
			{ value: 'equity', label: 'Equity' },
			{ value: 'breakdown', label: 'Breakdown' },
			{ value: 'calendar', label: 'Calendar' }
		]}
		onchange={(t) => go(scope, t as Tab)}
	/>
	{#if scope.shadow}<ShadowBanner />{/if}
	<Card>
		{#if tab === 'summary'}
			<SummaryTable {scope} />
		{:else if tab === 'equity'}
			<EquityChart {scope} />
		{:else if tab === 'breakdown'}
			<Heatmap {scope} />
		{:else if tab === 'calendar'}
			<CalendarGrid {scope} />
		{/if}
	</Card>
</div>
