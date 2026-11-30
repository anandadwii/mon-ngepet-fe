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
	class="rounded-container bg-clay p-6 shadow-extruded md:p-8 {cls}"
	aria-labelledby={title ? `${id}-title` : undefined}
>
	{#if title}
		<header class="mb-6 flex flex-wrap items-start justify-between gap-x-8 gap-y-5">
			<div class="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3 {actions ? 'min-h-12' : ''}">
				<h2 id="{id}-title" class="text-xl leading-tight">{title}</h2>
				{@render meta?.()}
			</div>
			{#if actions}
				<div class="flex w-full flex-wrap items-end gap-x-6 gap-y-4 empty:hidden lg:w-auto lg:justify-end">
					{@render actions()}
				</div>
			{/if}
		</header>
	{/if}
	{@render children()}
</section>
