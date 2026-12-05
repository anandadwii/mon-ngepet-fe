<script lang="ts">
	import { Skeleton } from '#lib/components/ui/skeleton/index.ts';

	// Placeholders shaped like what's coming, so the page doesn't jump when data lands.
	let {
		kind = 'table',
		label,
		rows = 5
	}: { kind?: 'table' | 'chart' | 'stats' | 'panel' | 'block'; label: string; rows?: number } = $props();
</script>

<div aria-busy="true" class="flex flex-col gap-4">
	<span class="sr-only">{label}</span>
	{#if kind === 'stats' || kind === 'chart'}
		<div class="grid gap-4 sm:grid-cols-3">
			{#each [0, 1, 2] as i (i)}<Skeleton class="h-[4.25rem] rounded-lg" />{/each}
		</div>
	{/if}
	{#if kind === 'chart'}
		<Skeleton class="h-72 rounded-lg" />
	{:else if kind === 'table'}
		<div class="flex flex-col">
			<Skeleton class="mb-3 h-4 w-2/3 max-w-md" />
			{#each Array(rows) as _, i (i)}
				<div class="flex items-center gap-6 border-b py-3.5 last:border-b-0">
					<Skeleton class="h-4 w-20" />
					<Skeleton class="h-4 flex-1" />
					<Skeleton class="hidden h-4 w-24 sm:block" />
					<Skeleton class="h-4 w-14" />
				</div>
			{/each}
		</div>
	{:else if kind === 'panel'}
		{#each Array(rows) as _, i (i)}
			<div class="rounded-xl border bg-card p-5 shadow-xs md:p-6">
				<Skeleton class="h-5 w-40" />
				<Skeleton class="mt-5 h-28 rounded-lg" />
			</div>
		{/each}
	{:else if kind === 'block'}
		<Skeleton class="h-28 rounded-lg" />
	{/if}
</div>
