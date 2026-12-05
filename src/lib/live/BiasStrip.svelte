<script lang="ts">
	import type { Status } from '#lib/api/types.ts';
	import { fmtWib } from '#lib/format.ts';
	import Card from '#lib/ui/Card.svelte';
	import BiasCells from './BiasCells.svelte';
	import { biasView } from './bias.ts';

	let { status }: { status: Status } = $props();
	const v = $derived(biasView(status));
</script>

<Card title="Bias">
	{#snippet meta()}
		<span class="text-sm font-medium text-muted-foreground">
			{#if v.dim}
				{v.asOf ? `as of ${fmtWib(v.asOf, 'time')} WIB · not updating` : 'no bias yet'}
			{:else}
				market structure, last BOS/CHoCH · bot v4
			{/if}
		</span>
	{/snippet}
	<!-- dimmed when the bot stopped computing bias (feed down), even if its heartbeat is fresh -->
	<div class="flex flex-col gap-3 transition-opacity {v.dim ? 'opacity-45' : ''}" data-testid="bias-strip" data-dim={v.dim}>
		{#each v.rows as r (r.label)}
			<div class="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-4">
				{#if r.label}<span class="w-24 text-sm font-medium">{r.label}</span>{/if}
				<div class="flex-1"><BiasCells bias={r.bias} /></div>
			</div>
		{/each}
	</div>
</Card>
