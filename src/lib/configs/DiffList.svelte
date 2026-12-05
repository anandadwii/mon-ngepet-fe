<script lang="ts">
	import type { DiffEntry } from '#lib/api/types.ts';
	import { fmtValue } from './summary.ts';

	let { diff }: { diff: DiffEntry[] } = $props();
</script>

{#if diff.length === 0}
	<p class="text-sm text-muted-foreground">No changes from the parent.</p>
{:else}
	<ul class="flex flex-col gap-1 font-mono text-sm">
		{#each diff as d (d.path)}
			<li>
				{#if d.op === 'added'}+ {d.path}: {fmtValue(d.new)}{:else if d.op === 'removed'}− {d.path}: {fmtValue(
						d.old
					)}{:else}{d.path}: {fmtValue(d.old)} → {fmtValue(d.new)}{/if}
			</li>
		{/each}
	</ul>
{/if}
