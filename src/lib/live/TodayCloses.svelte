<script lang="ts">
	import type { Source } from '#lib/api/types.ts';
	import { fmtWib, signedPips, tone } from '#lib/format.ts';
	import Card from '#lib/ui/Card.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { MIN_SAMPLE, outcomeLabel, type CloseGroup } from './today.ts';

	let { groups }: { groups: CloseGroup[] } = $props();

	const SOURCES: { source: Source; label: string }[] = [
		{ source: 'bot-v4', label: 'bot v4' },
		{ source: 'bot-v3', label: 'bot v3' }
	];
	const INK = { pos: 'text-teal-ink', neg: 'text-loss-ink', neutral: 'text-ink', muted: 'text-ink-muted' };
</script>

<Card title="Today's closes">
	{#snippet meta()}
		<span class="text-sm text-ink-muted">Since 00:00 WIB · in pips</span>
	{/snippet}

	{#if groups.length === 0}
		<div class="rounded-base p-5 shadow-inset-sm">
			<p class="font-medium">Nothing has closed yet today.</p>
			<p class="mt-1 text-sm text-ink-muted">Each close since 00:00 WIB shows here with its pips.</p>
		</div>
	{:else}
		<div class="grid items-start gap-8 xl:grid-cols-2">
			{#each SOURCES as b (b.source)}
				{@const mine = groups.filter((g) => g.source === b.source)}
				{#if mine.length}
					<section aria-label="{b.label} closes today">
						<h3 class="mb-3 text-base">{b.label}</h3>
						<div class="flex flex-col gap-4">
							{#each mine as g (g.mode)}
								{@const low = g.n < MIN_SAMPLE}
								<div class="rounded-base p-5 shadow-inset-deep">
									<div class="flex items-baseline justify-between gap-4">
										<span class="font-medium">{g.mode}</span>
										<span class="flex items-baseline gap-2 whitespace-nowrap">
											{#if g.n}
												<span class="font-display text-lg font-bold {INK[tone(g.pips, low)]}"
													>{signedPips(g.pips)} pips</span
												>
											{/if}
											<span class="text-xs font-medium text-ink-muted">n={g.n}</span>
										</span>
									</div>
									{#if g.rows.length}
										<ol class="mt-3 flex flex-col text-sm">
											{#each g.rows as s (s.id)}
												<li>
													<a
														href="/signals/{s.id}"
														class="group -mx-3 flex min-h-11 items-center justify-between gap-3 rounded-inner px-3 transition duration-300 hover:shadow-inset-sm"
													>
														<span class="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-0.5">
															<span class="font-medium text-violet-ink underline-offset-2 group-hover:underline">#{s.id}</span>
															<span class="inline-flex items-center gap-1">
																<Icon name={s.direction === 'long' ? 'up' : 'down'} class="size-3.5" />
																<span class="sr-only">{s.direction}</span>
																{outcomeLabel(s.outcome)}
															</span>
															<span class="text-ink-muted">{fmtWib(s.closed_at!, 'time')}</span>
														</span>
														<span class="font-medium whitespace-nowrap {INK[tone(s.pnl_pips)]}"
															>{signedPips(s.pnl_pips)}</span
														>
													</a>
												</li>
											{/each}
										</ol>
									{/if}
									{#if g.cancelled}
										<p class="mt-3 text-xs text-ink-muted">
											{g.cancelled} cancelled · no pips
										</p>
									{/if}
								</div>
							{/each}
						</div>
					</section>
				{/if}
			{/each}
		</div>
	{/if}
</Card>
