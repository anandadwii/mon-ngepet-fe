<script lang="ts">
	import { api, unwrap } from '#lib/api/client.ts';
	import type { Signal, Status } from '#lib/api/types.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import { fmtWib, todayWib } from '#lib/format.ts';
	import BotV3Card from '#lib/live/BotV3Card.svelte';
	import BiasStrip from '#lib/live/BiasStrip.svelte';
	import BotV4Card from '#lib/live/BotV4Card.svelte';
	import LiveSignals from '#lib/live/LiveSignals.svelte';
	import NewsCalendar from '#lib/news/NewsCalendar.svelte';
	import TodayCloses from '#lib/live/TodayCloses.svelte';
	import { botDown, isPaused } from '#lib/live/status.ts';
	import { todayCloses } from '#lib/live/today.ts';
	import { poll } from '#lib/poll.ts';
	import Card from '#lib/ui/Card.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import PageHeader from '#lib/ui/PageHeader.svelte';

	const DAY = 86_400_000;

	let status = $state<Status | null>(null);
	let rows = $state<Signal[]>([]);
	let recent = $state<Signal[]>([]);
	let offline = $state(false);

	async function refresh() {
		// Today's closes: rows created yesterday..tomorrow (WIB), so a signal opened yesterday and
		// closed today is kept; todayCloses() then keeps only closed_at on the server's WIB day.
		const win = { from: todayWib(Date.now() - DAY), to: todayWib(Date.now() + DAY), limit: 500 };
		try {
			const [s, v4, v3, v4d, v3d] = await Promise.all([
				unwrap(api.GET('/status')),
				unwrap(api.GET('/signals', { params: { query: { source: 'bot-v4', status: 'open' } } })),
				unwrap(api.GET('/signals', { params: { query: { source: 'bot-v3', status: 'open' } } })),
				unwrap(api.GET('/signals', { params: { query: { source: 'bot-v4', ...win } } })),
				unwrap(api.GET('/signals', { params: { query: { source: 'bot-v3', ...win } } }))
			]);
			status = s;
			rows = [...v4.items, ...v3.items];
			recent = [...v4d.items, ...v3d.items];
			offline = false;
		} catch (e) {
			offline = true;
			throw e;
		}
	}

	$effect(() => poll(refresh, 15_000));

	const nowMs = $derived(status ? Date.parse(status.server_time) : 0);
	const paused = $derived(status ? isPaused(status) : false);
	const groups = $derived(status ? todayCloses(recent, nowMs) : []);
</script>

<svelte:head><title>Live · mon-ngepet</title></svelte:head>

<PageHeader title="Live">
	{#snippet meta()}
		{#if offline}
			<p role="alert" class="flex items-start gap-1.5 text-fault-ink">
				<Icon name="alert" class="mt-0.5 size-4" />
				<span
					>Can't reach the server{status ? ` · last update ${fmtWib(status.server_time, 'time')} WIB` : ''} · retrying
					every 15 s</span
				>
			</p>
		{:else if status}
			<p>XAUUSD · updated {fmtWib(status.server_time, 'time')} WIB · refreshes every 15 s</p>
		{:else}
			<p>XAUUSD · connecting…</p>
		{/if}
	{/snippet}
</PageHeader>

{#if status}
	<div class="flex flex-col gap-6 md:gap-8">
		<BotV4Card {status} role={session.me?.role} onchange={refresh} />
		<BiasStrip {status} />

		<Card title="Live signals">
			{#snippet meta()}
				<span class="text-sm font-medium text-ink-muted">{rows.length} open</span>
			{/snippet}
			<LiveSignals {rows} role={session.me?.role} botDown={botDown(status)} {paused} {nowMs} onchange={refresh} />
		</Card>

		<NewsCalendar />

		<div class="grid gap-6 md:gap-8 lg:grid-cols-12 lg:items-start">
			<div class="lg:col-span-8"><TodayCloses {groups} /></div>
			<div class="lg:col-span-4"><BotV3Card {status} /></div>
		</div>
	</div>
{:else if !offline}
	<div class="flex flex-col gap-6 md:gap-8" aria-busy="true">
		<span class="sr-only">Loading the live board</span>
		{#each ['h-36', 'h-48', 'h-28'] as h (h)}
			<div class="rounded-container p-6 shadow-extruded md:p-8" aria-hidden="true">
				<div class="h-6 w-32 rounded-base shadow-inset-sm"></div>
				<div class="mt-6 rounded-base shadow-inset-sm {h}"></div>
			</div>
		{/each}
	</div>
{/if}
