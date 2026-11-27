<script lang="ts">
	let {
		options,
		value,
		onchange,
		label,
		nowrap = false
	}: {
		options: { value: string; label: string; disabled?: boolean }[];
		value: string;
		onchange: (v: string) => void;
		label: string;
		nowrap?: boolean;
	} = $props();

	const name = $props.id();
</script>

<div role="radiogroup" aria-label={label} class="inline-flex gap-1 rounded-base p-1 shadow-inset-sm {nowrap ? 'flex-nowrap' : 'flex-wrap'}">
	{#each options as o (o.value)}
		<label
			class="flex min-h-11 cursor-pointer items-center rounded-inner px-4 whitespace-nowrap text-sm font-medium transition duration-300
				has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-violet
				{o.value === value ? 'text-violet-ink shadow-inset' : 'text-ink'}
				{o.disabled ? 'cursor-not-allowed opacity-50' : ''}"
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
