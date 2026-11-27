<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import SignalsView from '#lib/signals/SignalsView.svelte';
</script>

<svelte:head><title>Signals · mon-ngepet</title></svelte:head>

<h1 class="mb-6 text-3xl font-extrabold">Signals</h1>
<SignalsView
	url={page.url}
	onquery={(q) => goto(`?${new URLSearchParams(q)}`, { replaceState: true, keepFocus: true, noScroll: true })}
/>
