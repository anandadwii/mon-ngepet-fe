<script lang="ts">
	import type { Snippet } from 'svelte';
	let { title, meta, actions }: { title: string; meta?: Snippet; actions?: Snippet } = $props();
</script>

<header class="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 md:mb-10 md:pt-2">
	<div class="min-w-0">
		<h1 class="text-3xl leading-tight font-extrabold md:text-4xl">{title}</h1>
		{#if meta}
			<div class="mt-2 text-sm text-ink-muted">{@render meta()}</div>
		{/if}
	</div>
	{@render actions?.()}
</header>
