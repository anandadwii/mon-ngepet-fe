<script lang="ts">
	import type { Snippet } from 'svelte';
	let { title, meta, actions }: { title: string; meta?: Snippet; actions?: Snippet } = $props();
</script>

<header class="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 md:mb-8">
	<div class="min-w-0">
		<h1 class="text-2xl leading-tight md:text-[1.75rem]">{title}</h1>
		{#if meta}
			<div class="mt-1.5 text-sm text-muted-foreground">{@render meta()}</div>
		{/if}
	</div>
	{@render actions?.()}
</header>
