<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Config } from '#lib/api/types.ts';
	import { fmtWib, pct, signedR, tone } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import DiffList from './DiffList.svelte';
	import { paramSummary } from './summary.ts';

	let { config, children }: { config: Config; children?: Snippet } = $props();

	const p = $derived(config.perf);
	const ink = { pos: 'text-pos', neg: 'text-neg', neutral: 'text-foreground', muted: 'text-muted-foreground' };
	const toneOf = { active: 'accent', proposed: 'neutral', retired: 'neutral', rejected: 'neutral' } as const;
</script>

<article class="flex flex-col gap-3 rounded-lg bg-muted p-5">
	<header class="flex flex-wrap items-baseline gap-2">
		<h4 class="text-lg font-semibold">#{config.id}</h4>
		<Badge tone={toneOf[config.status]}>{config.status}</Badge>
		{#if config.parent_id != null}<span class="text-sm text-muted-foreground">from #{config.parent_id}</span>{/if}
		<span class="text-sm text-muted-foreground"
			>{config.parent_id != null ? '· ' : ''}{config.created_by}{config.status === 'active' && config.activated_at
				? ` · active since ${fmtWib(config.activated_at, 'datetime')}`
				: ''}</span
		>
	</header>

	{#if config.rationale}<p class="text-sm">{config.rationale}</p>{/if}

	<p class="text-sm {p.low_sample ? 'text-muted-foreground' : ''}">
		n={p.n} · win rate {pct(p.win_rate)} ·
		<span class={ink[tone(p.total_r, p.low_sample)]}>total {signedR(p.total_r)}</span> ·
		<span class={ink[tone(p.expectancy_r, p.low_sample)]}>expectancy {signedR(p.expectancy_r)}</span>
	</p>

	{#if config.status === 'active'}
		<dl class="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
			{#each paramSummary(config.params) as row (row.path)}
				<dt class="text-muted-foreground">{row.path}</dt>
				<dd class="font-mono break-all">{row.value}</dd>
			{/each}
		</dl>
	{:else if config.diff_vs_parent.length}
		<DiffList diff={config.diff_vs_parent} />
	{/if}

	{#if children}<div class="flex flex-wrap gap-4 pt-2">{@render children()}</div>{/if}
</article>
