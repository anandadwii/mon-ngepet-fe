<script lang="ts">
	import { api, unwrap } from '#lib/api/client.ts';
	import type { Mode, Signal, Status } from '#lib/api/types.ts';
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
	import { tick, untrack } from 'svelte';
	import { diffModes, diffSignals, type Change } from '#lib/live/changes.ts';
	import RefreshIndicator from '#lib/live/RefreshIndicator.svelte';
	import Card from '#lib/ui/Card.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import PageHeader from '#lib/ui/PageHeader.svelte';

	const DAY = 86_400_000;

	let status = $state<Status | null>(null);
	let rows = $state<Signal[]>([]);
	let recent = $state<Signal[]>([]);
	let offline = $state(false);

	const EVERY = 60_000;
	let now = $state(Date.now());
	let nextAt = $state(0);
	let syncing = $state(false);
	let changed = $state(new Map<string, Change>());
	let changedModes = $state(new Set<Mode>());
	let changeCount = $state<number | null>(null);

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
			const next = [...v4.items, ...v3.items];
			const fresh = diffSignals(status ? rows : null, next);
			const moved = diffModes(status, s);
			changeCount = status ? fresh.size + moved.size : null;
			// clear first so a row that changes twice in a row replays its highlight
			changed = new Map();
			changedModes = new Set();
			status = s;
			rows = next;
			recent = [...v4d.items, ...v3d.items];
			offline = false;
			await tick();
			changed = fresh;
			changedModes = moved;
		} catch (e) {
			offline = true;
			throw e;
		}
	}

	async function update() {
		if (syncing) return;
		syncing = true;
		try {
			await refresh();
		} catch {
			/* offline banner shows it; try again next round */
		} finally {
			syncing = false;
			nextAt = Date.now() + EVERY;
		}
	}

	// one 1 s clock drives the countdown ring and fires the 60 s refresh
	$effect(() => {
		untrack(update); // runs once on mount; update() reads state the effect must not track
		const id = setInterval(() => {
			now = Date.now();
			if (now >= nextAt) update();
		}, 1000);
		return () => clearInterval(id);
	});

	const changeText = $derived(
		changeCount == null ? '' : changeCount === 0 ? 'no changes' : `${changeCount} change${changeCount === 1 ? '' : 's'}`
	);

	const nowMs = $derived(status ? Date.parse(status.server_time) : 0);
	const paused = $derived(status ? isPaused(status) : false);
	const groups = $derived(status ? todayCloses(recent, nowMs) : []);
</script>

<svelte:head><title>Live · mon-ngepet</title></svelte:head>

<PageHeader title="Live">
	{#snippet meta()}
		{#if offline}
			<p role="alert" class="flex items-start gap-1.5 text-fault">
				<Icon name="alert" class="mt-0.5 size-4" />
				<span
					>Can't reach the server{status ? ` · last update ${fmtWib(status.server_time, 'time')} WIB` : ''} · retrying
					every 60 s</span
				>
			</p>
		{:else if status}
			<p>
				XAUUSD · updated {fmtWib(status.server_time, 'time')} WIB{#if changeText}
					· <span class={changeCount ? 'font-medium text-primary-ink' : ''}>{changeText}</span>{/if}
			</p>
		{:else}
			<p>XAUUSD · connecting…</p>
		{/if}
	{/snippet}
	{#snippet actions()}
		{#if status || offline}
			<RefreshIndicator
				{now}
				{nextAt}
				every={EVERY}
				{syncing}
				announce={status && changeText ? `Updated ${fmtWib(status.server_time, 'time')} WIB, ${changeText}` : ''}
				onrefresh={update}
			/>
		{/if}
	{/snippet}
</PageHeader>

{#if status}
	<div class="flex flex-col gap-6 md:gap-8">
		<BotV4Card {status} role={session.me?.role} {changedModes} onchange={update} />
		<BiasStrip {status} />

		<Card title="Live signals">
			{#snippet meta()}
				<span class="text-sm font-medium text-muted-foreground">{rows.length} open</span>
			{/snippet}
			<LiveSignals {rows} role={session.me?.role} botDown={botDown(status)} {paused} {nowMs} {changed} onchange={update} />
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
			<div class="rounded-xl border bg-card p-5 shadow-xs md:p-6" aria-hidden="true">
				<div class="h-5 w-32 animate-pulse rounded-md bg-muted"></div>
				<div class="mt-5 animate-pulse rounded-lg bg-muted {h}"></div>
			</div>
		{/each}
	</div>
{/if}
