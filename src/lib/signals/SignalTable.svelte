<script lang="ts">
	import type { Signal } from '#lib/api/types.ts';
	import { fmtWib, price, signedR, tone } from '#lib/format.ts';
	import Icon from '#lib/ui/Icon.svelte';
	import { d1Alignment } from './review.ts';

	let { rows }: { rows: Signal[] } = $props();
	const ink = { pos: 'text-pos', neg: 'text-neg', neutral: 'text-foreground', muted: 'text-muted-foreground' };
	const th = 'px-3 pb-3 font-medium';
	const cell = 'md:table-cell md:px-3 md:py-3 md:align-middle';
	// phone: issued/mode/cfg ride on the meta line under the id, so their own cells hide
	const deskOnly = `hidden ${cell}`;
	const lbl = 'mr-1.5 text-muted-foreground md:hidden';
</script>

<table class="block w-full text-sm md:table md:border-collapse">
	<thead class="hidden md:table-header-group">
		<tr class="text-left text-muted-foreground md:border-b">
			<th class="{th} pl-0">Signal</th>
			<th class={th}>Issued (WIB)</th>
			<th class={th}>Mode</th>
			<th class={th}>Status</th>
			<th class="{th} text-right">Entry</th>
			<th class="{th} text-right">SL</th>
			<th class="{th} text-right">R</th>
			<th class={th}>Review</th>
			<th class="{th} pr-0 text-right">Cfg</th>
		</tr>
	</thead>
	<tbody class="grid gap-3 md:table-row-group">
		{#each rows as s (s.id)}
			<tr
				data-testid="signal-row-{s.id}"
				class="relative grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-lg p-4 border md:table-row md:rounded-none md:border-x-0 md:border-t-0 md:last:border-b-0 md:p-0"
			>
				<td class="col-span-2 pr-20 {cell} md:pr-3 md:pl-0">
					<span class="inline-flex flex-wrap items-center gap-x-2.5">
						<a
							href="/signals/{s.id}"
							class="-mx-1 -my-3 inline-flex min-h-11 items-center px-1 font-medium text-primary-ink underline-offset-2 hover:underline"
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
					<span class="mt-0.5 block text-muted-foreground md:hidden"
						>{fmtWib(s.created_at, 'short')} · {s.mode}{s.config_id != null ? ` · cfg\u00a0#${s.config_id}` : ''}</span
					>
				</td>
				<td class="{deskOnly} whitespace-nowrap">{fmtWib(s.created_at, 'short')}</td>
				<td class={deskOnly}>{s.mode}</td>
				<td class="col-span-2 {cell}">{s.outcome ? `${s.status} · ${s.outcome}` : s.status}</td>
				<td class="{cell} md:text-right"><span class={lbl}>Entry</span>{price(s.entry)}</td>
				<td class="{cell} md:text-right"><span class={lbl}>SL</span>{price(s.sl)}</td>
				<td class="absolute top-4 right-4 font-medium md:static md:font-normal {cell} md:text-right {ink[tone(s.r_net)]}"
					>{signedR(s.r_net)}</td
				>
				<td class={cell}>
					{#if s.source === 'bot-v4'}
						{@const v = s.review?.verdict ?? 'none'}
						{@const al = d1Alignment(s)}
						<span class={lbl}>Review</span><span
							data-review={v}
							class="font-medium {v === 'valid' ? 'text-pos' : v === 'invalid' ? 'text-neg' : 'text-muted-foreground'}"
							title={v === 'none' ? 'not reviewed' : v}>{v === 'valid' ? '✓' : v === 'invalid' ? '✗' : '–'}<span class="sr-only"
								>{v === 'none' ? ' not reviewed' : ` ${v}`}</span
							></span
						>{#if al}<span class="ml-2 text-xs text-muted-foreground">{al} D1</span>{/if}
					{/if}
				</td>
				<td class="{deskOnly} md:pr-0 md:text-right">{s.config_id != null ? `#${s.config_id}` : '—'}</td>
			</tr>
		{/each}
	</tbody>
</table>
