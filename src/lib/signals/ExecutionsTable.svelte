<script lang="ts">
	import type { Execution } from '#lib/api/types.ts';
	import { fmtWib, price, tone } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Card from '#lib/ui/Card.svelte';

	let { rows }: { rows: Execution[] } = $props();

	const ink = { pos: 'text-pos', neg: 'text-neg', neutral: 'text-foreground', muted: 'text-muted-foreground' };
	const usd = (x: number | null | undefined) => (x == null ? '—' : `${x >= 0 ? '+' : '−'}$${Math.abs(x).toFixed(2)}`);
	// P/L net of commission and swap, the figure the account actually moved by.
	const net = (e: Execution) => (e.profit == null ? null : e.profit + (e.commission ?? 0) + (e.swap ?? 0));
	const legs = (e: Execution) => (Array.isArray(e.legs) ? e.legs.length : 0);
	const stat = (s: Execution['status']) => (s === 'open' ? 'pos' : s === 'rejected' || s === 'blocked' ? 'fault' : 'neutral');
</script>

<Card title="Eksekusi Exness">
	{#snippet meta()}<span class="text-sm text-muted-foreground">{rows[0]?.is_demo === false ? 'akun REAL' : 'akun demo'} · WIB</span>{/snippet}
	<div class="overflow-x-auto">
		<table class="w-full text-sm">
			<thead>
				<tr class="text-left text-muted-foreground">
					<th class="py-2 pr-4 font-medium">Status</th>
					<th class="py-2 pr-4 font-medium">Entry</th>
					<th class="py-2 pr-4 font-medium">Diminta → fill</th>
					<th class="py-2 pr-4 font-medium">Lot</th>
					<th class="py-2 pr-4 font-medium">Leg</th>
					<th class="py-2 pr-4 font-medium">Penutupan</th>
					<th class="py-2 text-right font-medium">P/L</th>
				</tr>
			</thead>
			<tbody>
				{#each rows as e (e.id)}
					<tr class="border-t align-top">
						<td class="py-2.5 pr-4"><Badge tone={stat(e.status)}>{e.status}</Badge></td>
						<td class="py-2.5 pr-4">{e.entry_type ?? '—'}</td>
						<td class="py-2.5 pr-4 font-mono">{price(e.requested_price ?? null)} → {price(e.fill_price ?? null)}</td>
						<td class="py-2.5 pr-4 font-mono">{e.volume ?? '—'}</td>
						<td class="py-2.5 pr-4">{legs(e) || '—'}</td>
						<td class="py-2.5 pr-4">{e.close_reason ?? e.skip_reason ?? '—'}</td>
						<td class="py-2.5 text-right font-mono {ink[tone(net(e))]}">{usd(net(e))}</td>
					</tr>
					{#if e.events.length}
						<tr>
							<td colspan="7" class="pb-3">
								<ol class="grid grid-cols-[auto_auto_1fr] gap-x-4 gap-y-1 text-xs text-muted-foreground">
									{#each e.events as ev (ev.id)}
										<li class="contents">
											<span class="whitespace-nowrap">{fmtWib(ev.at, 'short')}</span>
											<span class="font-medium text-foreground">{ev.kind}</span>
											<span class="font-mono">{ev.price != null ? price(ev.price) : ''}{ev.volume != null ? ` · ${ev.volume} lot` : ''}</span>
										</li>
									{/each}
								</ol>
							</td>
						</tr>
					{/if}
				{/each}
			</tbody>
		</table>
	</div>
</Card>
