<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		tone,
		children
	}: { tone: 'neutral' | 'pos' | 'neg' | 'fault' | 'accent'; children: Snippet } = $props();

	const look = {
		neutral: 'bg-muted text-muted-foreground',
		pos: 'bg-pos/10 text-pos',
		neg: 'bg-neg/10 text-neg',
		fault: 'bg-fault/12 text-fault',
		accent: 'bg-accent text-accent-foreground'
	};
</script>

<span class="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium {look[tone]}">
	{@render children()}
</span>
