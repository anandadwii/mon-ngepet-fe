<script lang="ts">
	import type { Status } from '#lib/api/types.ts';
	import { fmtWib } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Card from '#lib/ui/Card.svelte';

	let { status }: { status: Status } = $props();
	const MODES = ['safe', 'moderate', 'aggressive'] as const;
</script>

<Card title="bot v3">
	{#snippet meta()}
		<Badge tone="neutral">Frozen — live status unavailable</Badge>
	{/snippet}
	<p class="mb-3 text-sm font-medium text-muted-foreground">Last signal</p>
	<dl class="flex flex-col gap-3 text-sm">
		{#each MODES as m (m)}
			{@const at = status.v3.last_signal_at[m]}
			<div class="flex items-baseline justify-between gap-4 rounded-lg border px-4 py-3">
				<dt class="font-medium">{m}</dt>
				<dd class="text-right {at ? '' : 'text-muted-foreground'}">{at ? `${fmtWib(at, 'short')} WIB` : 'No signals yet'}</dd>
			</div>
		{/each}
	</dl>
</Card>
