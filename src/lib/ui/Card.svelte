<script lang="ts">
	import type { Snippet } from 'svelte';
	let {
		class: cls = '',
		title,
		meta,
		actions,
		children
	}: {
		class?: string;
		/** Optional header row: title, then `meta` beside it, `actions` on the far side. */
		title?: string;
		meta?: Snippet;
		actions?: Snippet;
		children: Snippet;
	} = $props();

	const id = $props.id();
</script>

<section
	class="rounded-xl border bg-card p-5 text-card-foreground shadow-xs md:p-6 {cls}"
	aria-labelledby={title ? `${id}-title` : undefined}
>
	{#if title}
		<header class="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
			<div class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 {actions ? 'min-h-10' : ''}">
				<h2 id="{id}-title" class="text-base leading-tight">{title}</h2>
				{@render meta?.()}
			</div>
			{#if actions}
				<div class="flex w-full flex-wrap items-end gap-x-4 gap-y-3 empty:hidden lg:w-auto lg:justify-end">
					{@render actions()}
				</div>
			{/if}
		</header>
	{/if}
	{@render children()}
</section>
