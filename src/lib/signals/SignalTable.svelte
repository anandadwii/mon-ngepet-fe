<script lang="ts">
	import type { Signal } from '#lib/api/types.ts';
	import { fmtWib, price, signedR, tone } from '#lib/format.ts';
	import Icon from '#lib/ui/Icon.svelte';
	import { d1Alignment } from './review.ts';

	let { rows }: { rows: Signal[] } = $props();
	const ink = { pos: 'text-pos', neg: 'text-neg', neutral: 'text-foreground', muted: 'text-muted-foreground' };
	// desk: the header sticks while 50+ rows scroll; its hairline is a shadow because borders don't stick
	const th = 'px-3 pt-2 pb-3 font-medium md:sticky md:top-0 md:z-10 md:bg-card md:shadow-[inset_0_-1px_0_var(--border)]';
	const cell = 'md:table-cell md:px-3 md:py-3 md:align-middle';
	// phone: issued/mode/cfg ride on the meta line under the id, so their own cells hide
	const deskOnly = `hidden ${cell}`;
	const lbl = 'mr-1.5 text-muted-foreground md:hidden';
	const LIVE = new Set(['open', 'pending', 'triggered']);
	// bot-v3 has no reviews: drop the column rather than show it empty
	const reviews = $derived(rows.some((r) => r.source === 'bot-v4'));
</script>

<table class="block w-full text-sm md:table md:border-collapse">
	<thead class="hidden md:table-header-group">
		<tr class="text-left text-muted-foreground">
			<th class="{th} pl-0">Signal</th>
			<th class={th}>Issued (WIB)</th>
			<th class={th}>Mode</th>
			<th class={th}>Status</th>
			<th class="{th} text-right">Entry</th>
			<th class="{th} text-right">SL</th>
			<th class="{th} text-right">R</th>
			{#if reviews}<th class="{th} md:pl-6">Review</th>{/if}
			<th class="{th} pr-0 text-right">Cfg</th>
		</tr>
	</thead>
	<tbody class="grid gap-3 md:table-row-group">
		{#each rows as s (s.id)}
			<!-- the id link stretches over the whole row (after:inset-0), so any point of the row opens the signal -->
			<tr
				data-testid="signal-row-{s.id}"
				class="relative grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg border p-4 transition-colors hover:bg-muted/60 md:table-row md:rounded-none md:border-x-0 md:border-t-0 md:p-0 md:last:border-b-0"
			>
				<td class="col-span-2 {cell} md:pr-3 md:pl-0">
					<!-- phone: only this line shares its width with the R in the corner -->
					<span class="flex flex-wrap items-center gap-x-2.5 pr-16 md:inline-flex md:pr-0">
						<a
							href="/signals/{s.id}"
							class="-mx-1 -my-3 inline-flex min-h-11 items-center px-1 font-medium text-primary-ink underline-offset-2 after:absolute after:inset-0 after:content-[''] hover:underline"
							>#{s.id}</a
						>
						<span class="inline-flex items-center gap-1">
							<Icon name={s.direction === 'long' ? 'up' : 'down'} class="size-3.5" />
							{s.direction === 'long' ? 'Long' : 'Short'}
						</span>
						{#if s.engine || s.shadow}
							<span class="text-muted-foreground"
								>{[s.engine, s.shadow ? 'shadow' : null].filter(Boolean).join(' · ')}</span
							>
						{/if}
					</span>
					<span class="mt-0.5 flex flex-wrap gap-x-1 text-muted-foreground md:hidden">
						<span>{fmtWib(s.created_at, 'short')}</span>
						<span>· {s.mode}</span>
						{#if s.config_id != null}<span>· cfg&nbsp;#{s.config_id}</span>{/if}
					</span>
				</td>
				<td class="{deskOnly} whitespace-nowrap">{fmtWib(s.created_at, 'short')}</td>
				<td class={deskOnly}>{s.mode}</td>
				<td class="col-span-2 whitespace-nowrap {cell}">
					{#if s.status === 'closed' && s.outcome}
						<span class="text-muted-foreground">closed ·</span> {s.outcome}
					{:else}
						<span
							class={LIVE.has(s.status) ? 'font-medium' : 'text-muted-foreground'}
							>{s.status}{s.outcome ? ` · ${s.outcome}` : ''}</span
						>
					{/if}
				</td>
				<td class="{cell} md:text-right"><span class={lbl}>Entry</span>{price(s.entry)}</td>
				<td class="{cell} md:text-right"><span class={lbl}>SL</span>{price(s.sl)}</td>
				<!-- phone: R sits top-right of the card; no R yet means no mark there at all -->
				<td
					class="pointer-events-none absolute top-4 right-4 font-medium md:pointer-events-auto md:static md:font-normal {cell} md:text-right {s.r_net ==
					null
						? 'hidden text-muted-foreground'
						: ink[tone(s.r_net)]}">{signedR(s.r_net)}</td
				>
				{#if reviews}<td class="col-span-2 {cell} md:pl-6">
					{#if s.source === 'bot-v4'}
						{@const v = s.review?.verdict ?? 'none'}
						{@const al = d1Alignment(s)}
						<span class={lbl}>Review</span><span class="inline-flex items-center gap-2 align-middle"
							><span
								data-review={v}
								class="relative inline-flex w-4 justify-center {v === 'valid'
									? 'text-pos'
									: v === 'invalid'
										? 'text-neg'
										: 'text-muted-foreground'}"
								title={v === 'none' ? 'Not reviewed' : v === 'valid' ? 'Reviewed valid' : 'Reviewed invalid'}
								>{#if v === 'valid'}<Icon name="check" />{:else if v === 'invalid'}<Icon name="x" />{:else}—{/if}<span
									class="sr-only">{v === 'none' ? 'not reviewed' : v}</span
								></span
							>{#if al}<span class="text-muted-foreground">{al} D1</span>{/if}</span
						>
					{/if}
				</td>{/if}
				<td class="{deskOnly} md:pr-0 md:text-right"
					>{#if s.config_id != null}#{s.config_id}{:else}<span class="text-muted-foreground">—</span>{/if}</td
				>
			</tr>
		{/each}
	</tbody>
</table>
