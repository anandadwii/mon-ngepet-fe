<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		tone,
		children
	}: { tone: 'neutral' | 'pos' | 'neg' | 'fault' | 'accent'; children: Snippet } = $props();

	const ink = {
		neutral: 'text-ink-muted',
		pos: 'text-teal-ink',
		neg: 'text-loss-ink',
		fault: 'text-fault-ink',
		accent: 'text-violet-ink'
	};
</script>

<span class="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium shadow-inset-sm {ink[tone]}">
	{@render children()}
</span>
