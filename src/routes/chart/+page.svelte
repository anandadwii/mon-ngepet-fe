<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ChartView from '#lib/chart/ChartView.svelte';
</script>

<svelte:head><title>Chart · mon-ngepet</title></svelte:head>

<h1 class="mb-6 text-3xl font-extrabold">Chart</h1>
<ChartView
	url={new URL(page.url.href)}
	onquery={(q) => goto(`?${new URLSearchParams(q)}`, { replace: true, reset: false })}
/>
