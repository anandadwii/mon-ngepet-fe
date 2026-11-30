<script lang="ts">
	// One stroke family (24 grid, 2px, round caps) for the few marks the UI needs.
	let { name, class: cls = 'size-4' }: { name: 'up' | 'down' | 'check' | 'alert'; class?: string } = $props();
</script>

<svg
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="2"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
	class="shrink-0 {cls}"
>
	{#if name === 'up'}
		<path d="M12 19V5M5 12l7-7 7 7" />
	{:else if name === 'down'}
		<path d="M12 5v14M19 12l-7 7-7-7" />
	{:else if name === 'check'}
		<path d="M5 12.5l4.5 4.5L19 7.5" />
	{:else}
		<path d="M12 8v5M12 16.5v.01M10.3 3.9 2.6 17.3A2 2 0 0 0 4.3 20.3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
	{/if}
</svg>
