<script lang="ts">
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ChartView from '#lib/chart/ChartView.svelte';
</script>

<svelte:head><title>Chart · mon-ngepet</title></svelte:head>

<PageHeader title="Chart">
	{#snippet meta()}XAUUSD · candles from the bots' feed · times in WIB{/snippet}
</PageHeader>
<ChartView
	url={new URL(page.url.href)}
	onquery={(q) => goto(`?${new URLSearchParams(q)}`, { replace: true, reset: false })}
/>
