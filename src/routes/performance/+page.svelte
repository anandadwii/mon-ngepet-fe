<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import PerformanceView from '#lib/perf/PerformanceView.svelte';
</script>

<svelte:head><title>Performance · mon-ngepet</title></svelte:head>

<h1 class="mb-6 text-3xl font-extrabold">Performance</h1>
<PerformanceView
	url={new URL(page.url.href)}
	onquery={(q) => goto(`?${new URLSearchParams(q)}`, { replace: true, reset: false })}
/>
