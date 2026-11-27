<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		variant = 'secondary',
		disabledReason = null,
		type = 'button',
		onclick,
		children
	}: {
		variant?: 'primary' | 'secondary';
		disabledReason?: string | null;
		type?: 'button' | 'submit';
		onclick?: (e: MouseEvent) => void;
		children: Snippet;
	} = $props();

	const id = $props.id();
	const disabled = $derived(disabledReason != null);
</script>

<span class="inline-flex flex-col gap-1">
	<button
		{type}
		{disabled}
		onclick={disabled ? undefined : onclick}
		aria-describedby={disabled ? `${id}-reason` : undefined}
		class="min-h-12 rounded-base px-5 font-medium transition duration-300 ease-out
			{variant === 'primary' ? 'bg-primary text-white' : 'bg-clay text-ink'}
			{disabled
			? 'cursor-not-allowed opacity-60 shadow-inset-sm'
			: 'shadow-extruded hover:-translate-y-px hover:shadow-extruded-hover active:translate-y-0.5 active:shadow-inset-sm'}"
	>
		{@render children()}
	</button>
	{#if disabled}
		<span id="{id}-reason" class="text-xs text-ink-muted">{disabledReason}</span>
	{/if}
</span>
