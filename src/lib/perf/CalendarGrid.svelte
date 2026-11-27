<script lang="ts">
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { Calendar } from '#lib/api/types.ts';
	import { signedR, todayWib } from '#lib/format.ts';
	import { dayFill, monthGrid, shiftMonth } from './calendar.ts';
	import { scopeToQuery, type PerfScope } from './scope.ts';

	let { scope }: { scope: PerfScope } = $props();

	let month = $state(todayWib().slice(0, 7));
	let data = $state<Calendar | null>(null);
	let error = $state<string | null>(null);

	$effect(() => {
		const query = { ...scopeToQuery(scope), month };
		let stale = false;
		error = null;
		unwrap(api.GET('/performance/calendar', { params: { query: query as never } }))
			.then((d) => !stale && (data = d))
			.catch((e) => !stale && (error = e instanceof ApiError ? e.message : 'Failed to load'));
		return () => (stale = true);
	});

	const byDay = $derived(new Map((data?.days ?? []).map((d) => [d.date, d])));
	const maxAbs = $derived(Math.max(0, ...(data?.days ?? []).map((d) => Math.abs(d.total_r))));
	const label = $derived(
		new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
			new Date(`${month}-01T00:00:00Z`)
		)
	);
	const href = (d: string) =>
		`/signals?${new URLSearchParams({ source: scope.source, mode: scope.mode, from: d, to: d, ...(scope.shadow ? { shadow: 'true' } : {}) })}`;
	const nav = 'min-h-11 min-w-11 rounded-base px-3 shadow-extruded-sm active:shadow-inset-sm';
</script>

<div class="flex flex-col gap-4">
	<div class="flex items-center justify-between gap-4">
		<button type="button" class={nav} onclick={() => (month = shiftMonth(month, -1))} aria-label="Previous month">‹</button>
		<h3 class="text-lg">{label}</h3>
		<button type="button" class={nav} onclick={() => (month = shiftMonth(month, 1))} aria-label="Next month">›</button>
	</div>
	{#if error}
		<p role="alert" class="text-fault-ink">{error}</p>
	{:else}
		<div class="grid grid-cols-7 gap-1 text-center text-xs text-ink-muted md:gap-2">
			{#each ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as d (d)}<div>{d}</div>{/each}
		</div>
		<div class="grid gap-1 md:gap-2">
			{#each monthGrid(month) as week, i (i)}
				<div class="grid grid-cols-7 gap-1 md:gap-2">
					{#each week as d, j (j)}
						{@const c = d ? byDay.get(d) : undefined}
						{#if d && c}
							<a
								href={href(d)}
								data-testid="day-{d}"
								style:background={dayFill(c.total_r, maxAbs)}
								class="flex min-h-16 flex-col justify-between rounded-inner p-1.5 text-xs shadow-extruded-sm md:min-h-20 md:p-2 md:text-sm"
							>
								<span class="text-left">{Number(d.slice(8))}</span>
								<span class="font-medium">{signedR(c.total_r)}</span>
								<span class="text-ink-muted">n={c.n}</span>
							</a>
						{:else}
							<div class="min-h-16 rounded-inner p-1.5 text-left text-xs text-ink-muted md:min-h-20 md:p-2">
								{d ? Number(d.slice(8)) : ''}
							</div>
						{/if}
					{/each}
				</div>
			{/each}
		</div>
		<p class="text-sm text-ink-muted">Colour follows the day's total R. Days by issue time in WIB.</p>
	{/if}
</div>
