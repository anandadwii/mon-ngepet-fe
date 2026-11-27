<script lang="ts">
	import type { Signal } from '#lib/api/types.ts';
	import { fmtWib, price, signedR, tone } from '#lib/format.ts';

	let { rows }: { rows: Signal[] } = $props();
	const ink = { pos: 'text-teal-ink', neg: 'text-loss-ink', neutral: 'text-ink', muted: 'text-ink-muted' };
	const td = 'flex justify-between gap-4 py-1 md:table-cell md:px-3 md:py-3';
	const lbl = 'text-ink-muted md:hidden';
</script>

<table class="block w-full text-sm md:table">
	<thead class="hidden md:table-header-group">
		<tr class="text-left text-ink-muted">
			{#each ['Signal', 'Issued (WIB)', 'Mode', 'Status', 'Entry', 'SL', 'R', 'Cfg'] as h (h)}
				<th class="px-3 py-2 font-medium">{h}</th>
			{/each}
		</tr>
	</thead>
	<tbody class="flex flex-col gap-3 md:table-row-group">
		{#each rows as s (s.id)}
			<tr
				data-testid="signal-row-{s.id}"
				class="block rounded-base p-4 shadow-extruded-sm md:table-row md:rounded-none md:p-0 md:shadow-none"
			>
				<td class="block py-1 md:table-cell md:px-3 md:py-3">
					<a href="/signals/{s.id}" class="font-medium text-violet-ink hover:underline">#{s.id}</a>
					{s.direction === 'long' ? '▲ Long' : '▼ Short'}
					{#if s.engine}<span class="text-ink-muted">· {s.engine}</span>{/if}
					{#if s.shadow}<span class="text-ink-muted">· shadow</span>{/if}
				</td>
				<td class={td}><span class={lbl}>Issued</span>{fmtWib(s.created_at, 'short')}</td>
				<td class={td}><span class={lbl}>Mode</span>{s.mode}</td>
				<td class={td}><span class={lbl}>Status</span>{s.outcome ? `${s.status} · ${s.outcome}` : s.status}</td>
				<td class={td}><span class={lbl}>Entry</span>{price(s.entry)}</td>
				<td class={td}><span class={lbl}>SL</span>{price(s.sl)}</td>
				<td class="{td} {ink[tone(s.r_net)]}"><span class={lbl}>R</span>{signedR(s.r_net)}</td>
				<td class={td}><span class={lbl}>Cfg</span>{s.config_id != null ? `#${s.config_id}` : '—'}</td>
			</tr>
		{/each}
	</tbody>
</table>
