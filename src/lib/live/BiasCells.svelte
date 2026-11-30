<script lang="ts">
	import type { Bias } from '#lib/api/types.ts';

	let { bias }: { bias: Bias | null } = $props();
	const TFS = ['D1', 'H4', 'H1', 'M30'] as const;
	const MARK = { up: '▲', dn: '▼' } as const;
	const WORD = { up: 'up', dn: 'down' } as const;
</script>

<ul class="grid grid-cols-4 gap-2">
	{#each TFS as tf (tf)}
		{@const b = bias?.[tf] ?? null}
		<li class="flex flex-col items-center gap-0.5 rounded-base px-2 py-2 shadow-inset-sm">
			<span class="text-xs font-medium text-ink-muted">{tf}</span>
			<span
				class="font-display text-lg leading-none font-extrabold {b === 'up' ? 'text-teal-ink' : b === 'dn' ? 'text-fault-ink' : 'text-ink-muted'}"
				aria-hidden="true">{b ? MARK[b] : '–'}</span
			>
			<span class="sr-only">{tf} {b ? WORD[b] : 'no structure'}</span>
		</li>
	{/each}
</ul>
