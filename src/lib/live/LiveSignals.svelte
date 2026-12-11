<script lang="ts">
	import type { Role, Signal } from '#lib/api/types.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { age, fmtWib, price } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { changeKey, type Change } from './changes.ts';
	import { rowAction } from './status.ts';

	let {
		rows,
		role,
		botDown,
		paused,
		nowMs,
		changed = new Map(),
		onchange
	}: {
		rows: Signal[];
		role: Role | undefined;
		botDown: boolean;
		paused: boolean;
		nowMs: number;
		/** Rows that moved since the last refresh; they glow once and carry a label. */
		changed?: Map<string, Change>;
		onchange: () => void;
	} = $props();

	const th = 'px-3 pb-3 text-sm font-medium text-muted-foreground';
	const lbl = 'mr-1.5 text-muted-foreground xl:hidden';
	const tps = (s: Signal) =>
		[s.tp1, s.tp2, s.tp3, s.tp4].flatMap((p, i) =>
			p == null ? [] : [{ k: i + 1, p, hit: s.tp_hits.find((h) => h.k === i + 1) }]
		);
	const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
</script>

{#if rows.length === 0}
	<div class="rounded-lg border border-dashed p-5">
		<p class="font-medium">No live signals right now.</p>
		<p class="mt-1 text-sm text-muted-foreground">
			{#if botDown}
				bot v4 isn't reporting, so new signals can't arrive until it's back.
			{:else if paused}
				bot v4 is paused. New signals start again after Resume all.
			{:else}
				bot v4 is watching all three modes. New signals show here within a minute.
			{/if}
		</p>
	</div>
{:else}
	<table class="block w-full text-sm xl:table xl:border-collapse">
		<thead class="hidden xl:table-header-group">
			<tr class="text-left xl:border-b">
				<th class="{th} pl-0">Signal</th>
				<th class={th}>Status</th>
				<th class="{th} text-right">Entry</th>
				<th class="{th} text-right">SL</th>
				<th class={th}>TP1–4</th>
				<th class="{th} text-right">Age</th>
				<th class="{th} pr-0"><span class="sr-only">Action</span></th>
			</tr>
		</thead>
		<tbody class="grid gap-4 xl:table-row-group">
			{#each rows as s (s.source + s.id)}
				{@const act = rowAction(s)}
				{@const ch = changed.get(changeKey(s))}
				<tr
					data-testid="signal-{s.id}"
					data-source={s.source}
					data-changed={ch}
					class="{ch ? 'settle-bg' : ''} relative grid grid-cols-2 gap-x-4 gap-y-2.5 rounded-lg p-5 border transition-colors hover:bg-muted/60 md:grid-cols-[minmax(8rem,auto)_minmax(8rem,auto)_1fr_auto] md:gap-x-6 xl:table-row xl:rounded-none xl:border-x-0 xl:border-t-0 xl:last:border-b-0 xl:p-0"
				>
					<td class="col-span-2 md:col-span-3 xl:py-3.5 xl:pr-3 xl:pl-0 xl:align-middle">
						<!-- phone: only this line shares its width with the status badge in the corner -->
						<div class="flex flex-wrap items-center gap-x-3 gap-y-1 pr-24 md:pr-0">
							<a
								href="/signals/{s.id}"
								class="-mx-1 -my-3 inline-flex min-h-11 items-center px-1 font-medium text-primary-ink underline-offset-2 after:absolute after:inset-0 after:content-[''] hover:underline">#{s.id}</a
							>
							<span class="inline-flex items-center gap-1 font-medium">
								<Icon name={s.direction === 'long' ? 'up' : 'down'} class="size-3.5" />
								{s.direction === 'long' ? 'Long' : 'Short'}
							</span>
							{#if ch}<Badge tone="accent">{ch === 'new' ? 'New' : 'Updated'}</Badge>{/if}
						</div>
						<span class="mt-0.5 flex flex-wrap gap-x-1 text-muted-foreground">
							<span>{s.source}</span>
							<span>· {s.mode}</span>
							{#if s.engine}<span>· {s.engine}</span>{/if}
							{#if s.config_id != null}<span>· cfg&nbsp;#{s.config_id}</span>{/if}
							<span class="xl:hidden">· {age(s.created_at, nowMs)} ago</span>
						</span>
					</td>
					<td class="pointer-events-none absolute top-5 right-5 md:static md:col-start-4 md:row-start-1 md:justify-self-end xl:px-3 xl:py-3.5 xl:align-middle">
						<Badge tone="neutral">{cap(s.status)}</Badge>
					</td>
					<td class="md:col-start-1 md:row-start-2 xl:px-3 xl:py-3.5 xl:text-right xl:align-middle"
						><span class={lbl}>Entry</span>{price(s.entry)}</td
					>
					<td class="md:col-start-2 md:row-start-2 xl:px-3 xl:py-3.5 xl:text-right xl:align-middle"
						><span class={lbl}>SL</span>{price(s.sl)}</td
					>
					<td class="col-span-2 flex items-baseline md:col-span-3 md:col-start-1 md:row-start-3 xl:table-cell xl:px-3 xl:py-3.5 xl:align-middle">
						<span class={lbl}>TP</span>
						<span class="relative inline-flex min-w-0 flex-wrap gap-x-3 gap-y-1">
							{#each tps(s) as t (t.k)}
								<span
									class="inline-flex items-center gap-1 {t.hit ? 'font-medium text-pos' : ''}"
									title={t.hit ? `TP${t.k} hit ${fmtWib(t.hit.at, 'time')} WIB` : `TP${t.k}`}
								>
									{#if t.hit}<Icon name="check" class="size-3.5" /><span class="sr-only"
											>TP{t.k} hit at {fmtWib(t.hit.at, 'time')} WIB:</span
										>{/if}{price(t.p)}
								</span>
							{/each}
						</span>
					</td>
					<td class="hidden whitespace-nowrap xl:table-cell xl:px-3 xl:py-3.5 xl:text-right xl:align-middle"
						>{age(s.created_at, nowMs)}</td
					>
					<td class="{act ? 'relative' : ''} col-span-2 pt-1.5 empty:hidden md:col-span-1 md:col-start-4 md:row-span-2 md:row-start-2 md:self-end md:justify-self-end md:pt-0 xl:empty:table-cell xl:py-3.5 xl:pr-0 xl:pl-3 xl:text-right xl:align-middle"
						>{#if act === 'cancel'}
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
						{/if}</td
					>
				</tr>
			{/each}
		</tbody>
	</table>
{/if}
