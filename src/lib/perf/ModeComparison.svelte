<script lang="ts">
	import Loading from '#lib/ui/Loading.svelte';
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { PerformanceSummary } from '#lib/api/types.ts';
	import { compareRows, MODES } from './compare.ts';
	import type { PerfScope } from './scope.ts';

	let { scope }: { scope: PerfScope } = $props();

	let data = $state<PerformanceSummary | null>(null);
	let error = $state<string | null>(null);

	$effect(() => {
		if (scope.source !== 'bot-v4') return;
		const query: Record<string, string> = { source: 'bot-v4', group_by: 'mode' };
		if (scope.shadow) query.shadow = 'true';
		if (scope.engine) query.engine = scope.engine; // config_id stays out: ids are per mode
		if (scope.from) query.from = scope.from;
		if (scope.to) query.to = scope.to;
		let stale = false;
		error = null;
		unwrap(api.GET('/performance/summary', { params: { query: query as never } }))
			.then((d) => !stale && (data = d))
			.catch((e) => !stale && (error = e instanceof ApiError ? e.message : 'Failed to load'));
		return () => (stale = true);
	});

	const low = $derived(new Set((data?.rows ?? []).filter((r) => r.metrics.low_sample).map((r) => r.key)));
	const rows = $derived(data ? compareRows(data.rows) : []);
</script>

{#if scope.source !== 'bot-v4'}
	<p class="text-muted-foreground">Mode comparison is v4 only</p>
{:else if error}
	<p role="alert" class="text-fault">{error}</p>
{:else if data}
	<div class="flex flex-col gap-4">
		<p class="text-sm text-muted-foreground">
			{scope.shadow ? 'Shadow' : 'Issued'} rows, each mode on its own; never summed.{low.size
				? ` Greyed: fewer than ${data.min_sample} signals.`
				: ''}
		</p>
		<div class="overflow-x-auto">
			<table class="w-full min-w-[28rem] text-sm" data-testid="mode-compare">
				<thead>
					<tr class="text-left text-muted-foreground">
						<th class="px-3 pb-3 pl-0 font-medium"></th>
						{#each MODES as m (m)}<th class="px-3 pb-3 text-right font-medium">{m}</th>{/each}
					</tr>
				</thead>
				<tbody>
					{#each rows as r (r.metric)}
						<tr class="border-t border-border">
							<th scope="row" class="py-2.5 pr-3 text-left font-medium">{r.metric}</th>
							{#each MODES as m (m)}
								<td class="px-3 py-2.5 text-right tabular-nums {low.has(m) ? 'text-muted-foreground' : ''}">{r[m]}</td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
{:else}
	<Loading kind="table" rows={3} label="Loading mode comparison" />
{/if}
