<script lang="ts">
	import type { Bias } from '#lib/api/types.ts';
	import Icon from '#lib/ui/Icon.svelte';

	let { bias }: { bias: Bias | null } = $props();
	const TFS = ['D1', 'H4', 'H1', 'M30'] as const;
	const WORD = { up: 'up', dn: 'down' } as const;
</script>

<ul class="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
	{#each TFS as tf (tf)}
		{@const b = bias?.[tf] ?? null}
		<li class="flex min-h-12 items-center justify-between gap-2 rounded-base px-4 shadow-inset-sm">
			<span class="sr-only">{tf} {b ? WORD[b] : 'neutral'}</span>
			<span class="text-sm font-medium text-ink-muted" aria-hidden="true">{tf}</span>
			<span
				class="flex items-center gap-1 text-sm font-medium {b === 'up' ? 'text-teal-ink' : b === 'dn' ? 'text-loss-ink' : 'text-ink-muted'}"
				aria-hidden="true"
			>
				{#if b}<Icon name={b === 'up' ? 'up' : 'down'} />{b === 'up' ? 'Up' : 'Down'}{:else}Neutral{/if}
			</span>
		</li>
	{/each}
</ul>
