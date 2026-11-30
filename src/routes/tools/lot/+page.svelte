<script lang="ts">
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import LotCalculator from '#lib/lot/LotCalculator.svelte';
	import Card from '#lib/ui/Card.svelte';
</script>

<svelte:head><title>Lot calculator · mon-ngepet</title></svelte:head>

<PageHeader title="Lot calculator">
	{#snippet meta()}Lot is rounded down to 0.01. Nothing here places an order.{/snippet}
</PageHeader>
<Card>
	<LotCalculator />
</Card>
