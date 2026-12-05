<script lang="ts">
	let {
		options,
		value,
		onchange,
		label,
		nowrap = false,
		fill = false,
		stretch = false
	}: {
		options: { value: string; label: string; disabled?: boolean }[];
		value: string;
		onchange: (v: string) => void;
		label: string;
		nowrap?: boolean;
		/** Stretch to full width below `sm`, options sharing the space (tighter padding there, so seven timeframes fit one row). */
		fill?: boolean;
		/** Full width at every size, options sharing the space. */
		stretch?: boolean;
	} = $props();

	const name = $props.id();
</script>

<div role="radiogroup" aria-label={label} class="{stretch ? 'flex w-full' : fill ? 'flex w-full sm:inline-flex sm:w-fit' : 'inline-flex w-fit max-w-full'} gap-0.5 rounded-lg bg-muted p-0.5 {nowrap ? 'flex-nowrap' : 'flex-wrap'}">
	{#each options as o (o.value)}
		<label
			class="press flex h-9 cursor-pointer items-center rounded-md pointer-coarse:h-11 {stretch ? 'flex-1 justify-center px-4' : fill ? 'flex-1 justify-center px-2 sm:flex-none sm:px-4' : 'px-4'} whitespace-nowrap text-sm font-medium transition-[background-color,color]
				has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring
				{o.value === value ? 'bg-card text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'}
				{o.disabled ? 'cursor-not-allowed opacity-50' : 'hover:bg-card/60'}"
		>
			<input
				type="radio"
				class="sr-only"
				{name}
				value={o.value}
				checked={o.value === value}
				disabled={o.disabled}
				onchange={() => onchange(o.value)}
			/>
			{o.label}
		</label>
	{/each}
</div>
