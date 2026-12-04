<script lang="ts">
	import { api, unwrap } from '#lib/api/client.ts';
	import type { BriefSummary } from '#lib/api/types.ts';
	import { fmtWib, todayWib } from '#lib/format.ts';
	import { poll } from '#lib/poll.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Card from '#lib/ui/Card.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { fmtValue, GRADE, groupCalendar } from './news.ts';

	type Cal = Awaited<ReturnType<typeof load>>;
	let cal = $state<Cal | null>(null);
	let failed = $state(false);

	function load() {
		return unwrap(api.GET('/news/calendar'));
	}

	$effect(() =>
		poll(async () => {
			try {
				cal = await load();
				failed = false;
			} catch (e) {
				failed = true;
				throw e;
			}
		}, 60_000)
	);

	const days = $derived(cal ? groupCalendar(cal.events, cal.briefs) : []);
	const dayFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', weekday: 'short', day: 'numeric', month: 'short' });
	const dayLabel = (iso: string) => (todayWib(Date.parse(iso)) === todayWib() ? 'Today' : dayFmt.format(new Date(iso)));
	// `to` is exclusive (00:00 WIB), so the last day shown is the one before it
	const lastDay = $derived(cal ? fmtWib(new Date(Date.parse(cal.to) - 1).toISOString(), 'date') : '');
</script>

{#snippet briefLink(b: BriefSummary)}
	<a
		href="/news/{b.id}"
		class="group -mx-3 flex min-h-11 flex-wrap items-center gap-2 rounded-inner px-3 py-1.5 transition duration-300 hover:shadow-inset-sm"
	>
		<span class="font-medium text-violet-ink underline-offset-2 group-hover:underline">{b.kind.toUpperCase()} brief</span>
		<Badge tone="accent">{b.verdict}</Badge>
		<Badge tone="neutral">Path {b.path}</Badge>
		{#if b.confidence !== null}<Badge tone="neutral">conf {b.confidence}/10</Badge>{/if}
		{#if b.tradeability !== null}<Badge tone="neutral">trade {b.tradeability}/10</Badge>{/if}
		{#if b.grade}<Badge tone={GRADE[b.grade].tone}>{GRADE[b.grade].label}</Badge>{:else}<span class="text-xs text-ink-muted"
				>not graded</span
			>{/if}
	</a>
{/snippet}

<Card title="Releases">
	{#snippet meta()}
		<span class="text-sm text-ink-muted">US · high impact · times in WIB</span>
	{/snippet}

	{#if failed && !cal}
		<p role="alert" class="flex items-start gap-1.5 text-fault-ink">
			<Icon name="alert" class="mt-0.5 size-4" />
			<span>Can't load releases · retrying every 60 s</span>
		</p>
	{:else if cal}
		{#if cal.calendar_error}
			<p role="alert" class="mb-4 flex items-start gap-1.5 text-sm text-fault-ink">
				<Icon name="alert" class="mt-0.5 size-4" />
				<span>Calendar unavailable from biquote{cal.briefs.length ? ' · briefs still listed' : ''}</span>
			</p>
		{/if}
		{#if days.length === 0}
			{#if !cal.calendar_error}
				<div class="rounded-base p-5 shadow-inset-sm">
					<p class="font-medium">No high-impact US releases through {lastDay}.</p>
				</div>
			{/if}
		{:else}
			<div class="flex flex-col gap-6">
				{#each days as d (d.day)}
					<section aria-label={dayLabel(d.slots[0].time)}>
						<h3 class="mb-3 text-base">{dayLabel(d.slots[0].time)}</h3>
						<div class="overflow-x-auto rounded-base p-4 shadow-inset-deep">
							<table class="w-full text-sm">
								<thead class="text-left text-xs text-ink-muted">
									<tr>
										<th class="w-14 pb-2 font-medium">Time</th>
										<th class="pb-2 font-medium">Event</th>
										<th class="pb-2 text-right font-medium">Actual</th>
										<th class="pb-2 text-right font-medium">Consensus</th>
										<th class="hidden pb-2 text-right font-medium sm:table-cell">Previous</th>
									</tr>
								</thead>
								{#each d.slots as s (s.time)}
									<tbody class="[&>tr:first-child>td]:pt-3">
										{#each s.events as e, i (e.id)}
											<tr>
												<td class="py-1.5 align-top text-ink-muted">
													{#if i === 0}{fmtWib(s.time, 'time')}{:else}<span class="sr-only">{fmtWib(s.time, 'time')}</span>{/if}
												</td>
												<td class="py-1.5 pr-3">{e.name}</td>
												<td class="py-1.5 text-right font-medium whitespace-nowrap">{fmtValue(e.actual, e.unit)}</td>
												<td class="py-1.5 text-right whitespace-nowrap">{fmtValue(e.consensus, e.unit)}</td>
												<td class="hidden py-1.5 text-right whitespace-nowrap text-ink-muted sm:table-cell"
													>{fmtValue(e.previous, e.unit)}</td
												>
											</tr>
										{/each}
										{#each s.briefs as b (b.id)}
											<tr>
												<td class="py-1 align-middle text-ink-muted">
													{#if s.events.length === 0}{fmtWib(s.time, 'time')}{/if}
												</td>
												<td colspan="4" class="py-1">{@render briefLink(b)}</td>
											</tr>
										{/each}
									</tbody>
								{/each}
							</table>
						</div>
					</section>
				{/each}
			</div>
		{/if}
	{:else}
		<div class="h-28 rounded-base shadow-inset-sm" aria-busy="true"><span class="sr-only">Loading releases</span></div>
	{/if}
</Card>
