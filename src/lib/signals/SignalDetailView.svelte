<script lang="ts">
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { Role, SignalDetail, Status } from '#lib/api/types.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { fmtWib, pips, price, signedR, tone } from '#lib/format.ts';
	import { botDown, rowAction } from '#lib/live/status.ts';
	import LotCalculator from '#lib/lot/LotCalculator.svelte';
	import PriceChart from '#lib/chart/PriceChart.svelte';
	import Badge from '#lib/ui/Badge.svelte';
	import Card from '#lib/ui/Card.svelte';
	import { timeline } from './timeline.ts';

	let { id, role }: { id: number; role: Role | undefined } = $props();

	let s = $state<SignalDetail | null>(null);
	let status = $state<Status | null>(null);
	let error = $state<string | null>(null);

	async function load() {
		try {
			s = await unwrap(api.GET('/signals/{id}', { params: { path: { id } } }));
			error = null;
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Failed to load';
		}
	}

	$effect(() => {
		load();
		unwrap(api.GET('/status'))
			.then((x) => (status = x))
			.catch(() => {});
	});

	const ink = { pos: 'text-teal-ink', neg: 'text-loss-ink', neutral: 'text-ink', muted: 'text-ink-muted' };
	const act = $derived(s ? rowAction(s) : null);
	const tps = $derived(s ? [s.tp1, s.tp2, s.tp3, s.tp4] : []);
	const hitAt = (k: number) => s?.tp_hits.find((h) => h.k === k)?.at;
</script>

{#if error}
	<p role="alert" class="text-fault-ink">{error}</p>
{:else if s}
	<div class="flex flex-col gap-6 md:gap-8">
		<Card>
			<div class="flex flex-wrap items-baseline gap-3">
				<h1 class="text-3xl font-extrabold">#{s.id}</h1>
				<span class="text-lg">{s.direction === 'long' ? '▲ Long' : '▼ Short'}</span>
				<span class="text-ink-muted"
					>{s.source} · {s.mode}{s.engine ? ` · ${s.engine}` : ''}{s.config_id != null ? ` · cfg #${s.config_id}` : ''}</span
				>
				{#if s.shadow}<Badge tone="neutral">shadow</Badge>{/if}
			</div>
			<div class="mt-4 flex flex-wrap items-baseline gap-6">
				<span>{s.status}{s.outcome ? ` · ${s.outcome}` : ''}</span>
				<span class="font-display text-2xl font-bold {ink[tone(s.r_net)]}">{signedR(s.r_net)}</span>
				{#if s.source === 'bot-v4'}
					<span class="text-ink-muted">v3 rule {signedR(s.r_net_v3)}</span>
				{/if}
				<span class="text-sm text-ink-muted">Issued {fmtWib(s.created_at, 'datetime')}</span>
			</div>
			<div class="mt-5 flex flex-wrap gap-4">
				<a
					href="/chart?signal={s.id}&tf=M5"
					class="inline-flex min-h-12 items-center rounded-base px-5 font-medium shadow-extruded transition duration-300 hover:shadow-extruded-hover"
					>View on chart</a
				>
				{#if act}
					<CommandButton
						label={act === 'cancel' ? 'Cancel' : 'Close at market'}
						action="cancel"
						{role}
						botDown={status ? botDown(status) : true}
						request={() => ({ type: 'cancel', args: { signal_id: s!.id } })}
						confirmTitle={act === 'cancel' ? `Cancel signal #${s.id}?` : `Close signal #${s.id} at market?`}
						confirmLabel={act === 'cancel' ? 'Cancel signal' : 'Close at market'}
						ondone={load}
						>{act === 'cancel'
							? 'The pending order is withdrawn. No R is recorded.'
							: 'Closes at the last M1 close. The R is recorded.'}</CommandButton
					>
				{/if}
			</div>
		</Card>

		<Card class="!p-3 md:!p-4">
			<PriceChart tf="M5" source={s.source} mode={s.mode} shadow={s.shadow} focusSignalId={s.id} height={380} />
		</Card>

		<div class="grid gap-6 md:grid-cols-2 md:gap-8">
			<Card>
				<h2 class="mb-4 text-xl">Levels</h2>
				<dl class="grid grid-cols-[auto_1fr_auto] gap-x-4 gap-y-2 text-sm">
					<dt class="text-ink-muted">Entry</dt><dd>{price(s.entry)}</dd><dd></dd>
					<dt class="text-ink-muted">SL</dt><dd>{price(s.sl)}</dd><dd></dd>
					{#each tps as tp, i (i)}
						{#if tp != null}
							{@const at = hitAt(i + 1)}
							<dt class="text-ink-muted">TP{i + 1}</dt>
							<dd>{price(tp)}</dd>
							<dd class="text-right">{at ? `✓ ${fmtWib(at, 'time')}` : ''}</dd>
						{/if}
					{/each}
				</dl>
				<p class="mt-4 text-sm">
					MFE {pips(s.mfe_pips)} pips <span class="text-ink-muted">·</span> MAE {pips(s.mae_pips)} pips
				</p>
			</Card>

			<Card>
				<h2 class="mb-4 text-xl">Timeline (WIB)</h2>
				<ol class="flex flex-col gap-3 text-sm">
					{#each timeline(s) as t, i (i)}
						<li>
							<span class="text-ink-muted">{fmtWib(t.at, 'short')}</span>
							<span class="ml-2 font-medium">{t.label}</span>
							{#if t.detail}<span class="block text-ink-muted">{t.detail}</span>{/if}
						</li>
					{/each}
				</ol>
			</Card>
		</div>

		<Card>
			<h2 class="mb-4 text-xl">Why</h2>
			<dl class="grid gap-3 text-sm">
				{#if s.entry_reason}<div><dt class="text-ink-muted">Entry</dt><dd>{s.entry_reason}</dd></div>{/if}
				{#if s.sl_reason}<div><dt class="text-ink-muted">Stop</dt><dd>{s.sl_reason}</dd></div>{/if}
				{#if s.shadow_reason}<div><dt class="text-ink-muted">Shadow reason</dt><dd>{s.shadow_reason}</dd></div>{/if}
			</dl>
			{#if s.confluence?.items.length}
				<h3 class="mt-5 mb-2 text-base">Confluence (n={s.confluence.n})</h3>
				<ul class="flex flex-wrap gap-2 text-sm">
					{#each s.confluence.items as c, i (i)}
						<li class="rounded-inner px-3 py-2 shadow-inset-sm">
							{c.kinds.join('+')}{c.tf ? ` · ${c.tf}` : ''}{c.lo != null && c.hi != null
								? ` · ${price(c.lo)}–${price(c.hi)}`
								: ''}{c.name ? ` · ${c.name}` : ''}
						</li>
					{/each}
				</ul>
			{/if}
			{#if s.tg_message_id != null}
				<p class="mt-5 text-sm text-ink-muted">Telegram message #{s.tg_message_id}</p>
			{/if}
			{#if s.setup}
				<details class="mt-4 text-sm">
					<summary class="min-h-11 cursor-pointer py-2 font-medium">Raw setup</summary>
					<pre class="overflow-x-auto rounded-base p-4 text-xs shadow-inset-deep">{JSON.stringify(s.setup, null, 2)}</pre>
				</details>
			{/if}
		</Card>

		<Card>
			<h2 class="mb-4 text-xl">Lot calculator</h2>
			<LotCalculator entry={s.entry} sl={s.sl} tps={tps} />
		</Card>
	</div>
{:else}
	<p class="text-ink-muted">Loading…</p>
{/if}
