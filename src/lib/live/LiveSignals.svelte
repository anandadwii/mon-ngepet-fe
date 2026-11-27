<script lang="ts">
	import type { Role, Signal } from '#lib/api/types.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { age, fmtWib, price } from '#lib/format.ts';
	import { rowAction } from './status.ts';

	let {
		rows,
		role,
		botDown,
		nowMs,
		onchange
	}: { rows: Signal[]; role: Role | undefined; botDown: boolean; nowMs: number; onchange: () => void } =
		$props();

	const td = 'flex justify-between gap-4 py-1 md:table-cell md:px-3 md:py-3 md:text-right';
	const label = 'text-ink-muted md:hidden';
	const tps = (s: Signal) => [s.tp1, s.tp2, s.tp3, s.tp4];
</script>

{#if rows.length === 0}
	<p class="text-ink-muted">No live signals right now.</p>
{:else}
	<table class="block w-full text-sm md:table">
		<thead class="hidden md:table-header-group">
			<tr class="text-left text-ink-muted">
				<th class="px-3 py-2 font-medium">Signal</th>
				<th class="px-3 py-2 text-right font-medium">Status</th>
				<th class="px-3 py-2 text-right font-medium">Entry</th>
				<th class="px-3 py-2 text-right font-medium">SL</th>
				<th class="px-3 py-2 text-right font-medium">TP1–4</th>
				<th class="px-3 py-2 text-right font-medium">TP hits</th>
				<th class="px-3 py-2 text-right font-medium">Age</th>
				<th class="px-3 py-2 text-right font-medium">Cfg</th>
				<th class="px-3 py-2"><span class="sr-only">Action</span></th>
			</tr>
		</thead>
		<tbody class="flex flex-col gap-4 md:table-row-group">
			{#each rows as s (s.source + s.id)}
				{@const act = rowAction(s)}
				<tr
					data-testid="signal-{s.id}"
					data-source={s.source}
					class="block rounded-container p-5 shadow-extruded-sm md:table-row md:rounded-none md:p-0 md:shadow-none"
				>
					<td class="block py-1 md:table-cell md:px-3 md:py-3">
						<a href="/signals/{s.id}" class="font-medium text-violet-ink underline-offset-2 hover:underline"
							>#{s.id}</a
						>
						<span class="ml-1">
							{s.direction === 'long' ? '▲ Long' : '▼ Short'}
						</span>
						<span class="block text-ink-muted"
							>{s.source} · {s.mode}{s.engine ? ` · ${s.engine}` : ''}</span
						>
					</td>
					<td class={td}><span class={label}>Status</span>{s.status}</td>
					<td class={td}><span class={label}>Entry</span>{price(s.entry)}</td>
					<td class={td}><span class={label}>SL</span>{price(s.sl)}</td>
					<td class={td}
						><span class={label}>TP1–4</span>{tps(s)
							.filter((t) => t != null)
							.map((t) => price(t))
							.join(' · ')}</td
					>
					<td class={td}
						><span class={label}>TP hits</span>{s.tp_hits.length
							? s.tp_hits.map((h) => `TP${h.k} ✓ ${fmtWib(h.at, 'time')}`).join(', ')
							: '—'}</td
					>
					<td class={td}><span class={label}>Age</span>{age(s.created_at, nowMs)}</td>
					<td class={td}><span class={label}>Cfg</span>{s.config_id != null ? `#${s.config_id}` : '—'}</td>
					<td class="block pt-3 md:table-cell md:px-3 md:py-3 md:text-right">
						{#if act === 'cancel'}
							<CommandButton
								label="Cancel"
								action="cancel"
								{role}
								{botDown}
								request={() => ({ type: 'cancel', args: { signal_id: s.id } })}
								confirmTitle="Cancel signal #{s.id}?"
								confirmLabel="Cancel signal"
								ondone={onchange}>The pending order is withdrawn. No R is recorded.</CommandButton
							>
						{:else if act === 'close'}
							<CommandButton
								label="Close at market"
								action="cancel"
								{role}
								{botDown}
								request={() => ({ type: 'cancel', args: { signal_id: s.id } })}
								confirmTitle="Close signal #{s.id} at market?"
								confirmLabel="Close at market"
								ondone={onchange}>Closes at the last M1 close. The R is recorded.</CommandButton
							>
						{/if}
					</td>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}
