<script lang="ts">
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import SignalsView from '#lib/signals/SignalsView.svelte';
</script>

<svelte:head><title>Signals · mon-ngepet</title></svelte:head>

<PageHeader title="Signals">
	{#snippet meta()}Newest first · times in WIB{/snippet}
</PageHeader>
<SignalsView
	url={new URL(page.url.href)}
	onquery={(q) => goto(`?${new URLSearchParams(q)}`, { replace: true, reset: false })}
/>
