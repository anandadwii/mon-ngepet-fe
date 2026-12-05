<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.ts';

	let {
		variant = 'secondary',
		disabledReason = null,
		type = 'button',
		full = false,
		onclick,
		children
	}: {
		variant?: 'primary' | 'secondary';
		disabledReason?: string | null;
		type?: 'button' | 'submit';
		full?: boolean;
		onclick?: (e: MouseEvent) => void;
		children: Snippet;
	} = $props();

	const id = $props.id();
	const disabled = $derived(disabledReason != null);
</script>

<!-- aria-disabled, not disabled: the button stays focusable so the reason is announced -->
<span class="{full ? 'flex w-full' : 'inline-flex'} flex-col gap-1.5">
	<Button
		{type}
		variant={variant === 'primary' ? 'default' : 'outline'}
		aria-disabled={disabled || undefined}
		aria-describedby={disabled ? `${id}-reason` : undefined}
		class="{full ? 'w-full' : ''} aria-disabled:cursor-not-allowed aria-disabled:opacity-50 aria-disabled:shadow-none"
		onclick={(e: MouseEvent) => {
			if (disabled) e.preventDefault();
			else onclick?.(e);
		}}
	>
		{@render children()}
	</Button>
	{#if disabled}
		<span id="{id}-reason" class="text-xs text-muted-foreground">{disabledReason}</span>
	{/if}
</span>
