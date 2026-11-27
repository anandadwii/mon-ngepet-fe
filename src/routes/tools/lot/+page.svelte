<script lang="ts">
	import LotCalculator from '#lib/lot/LotCalculator.svelte';
	import Card from '#lib/ui/Card.svelte';
</script>

<svelte:head><title>Lot calculator · mon-ngepet</title></svelte:head>

<h1 class="mb-6 text-3xl font-extrabold">Lot calculator</h1>
<Card>
	<LotCalculator />
	<p class="mt-6 text-sm text-ink-muted">Lot is rounded down to 0.01. Nothing here places an order.</p>
</Card>
