<script lang="ts">
	import type { Status } from '#lib/api/types.ts';
	import { fmtWib } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Card from '#lib/ui/Card.svelte';

	let { status }: { status: Status } = $props();
	const MODES = ['safe', 'moderate', 'aggressive'] as const;
</script>

<Card>
	<div class="flex flex-wrap items-center gap-3">
		<h2 class="text-xl">bot v3</h2>
		<Badge tone="neutral">Frozen — live status unavailable</Badge>
	</div>
	<dl class="mt-5 grid gap-3 sm:grid-cols-3">
		{#each MODES as m (m)}
			{@const at = status.v3.last_signal_at[m]}
			<div class="rounded-base p-4 shadow-inset-sm">
				<dt class="text-sm font-medium text-ink-muted">{m} · last signal</dt>
				<dd class="mt-1">{at ? `${fmtWib(at, 'short')} WIB` : 'No signals yet'}</dd>
			</div>
		{/each}
	</dl>
</Card>
