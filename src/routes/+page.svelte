<script lang="ts">
	import { api, unwrap } from '#lib/api/client.ts';
	import type { Signal, Status } from '#lib/api/types.ts';
	import { session } from '#lib/auth/session.svelte.ts';
	import BotV3Card from '#lib/live/BotV3Card.svelte';
	import BotV4Card from '#lib/live/BotV4Card.svelte';
	import LiveSignals from '#lib/live/LiveSignals.svelte';
	import { botDown } from '#lib/live/status.ts';
	import { poll } from '#lib/poll.ts';
	import Card from '#lib/ui/Card.svelte';

	let status = $state<Status | null>(null);
	let rows = $state<Signal[]>([]);
	let offline = $state(false);

	async function refresh() {
		try {
			const [s, v4, v3] = await Promise.all([
				unwrap(api.GET('/status')),
				unwrap(api.GET('/signals', { params: { query: { source: 'bot-v4', status: 'open' } } })),
				unwrap(api.GET('/signals', { params: { query: { source: 'bot-v3', status: 'open' } } }))
			]);
			status = s;
			rows = [...v4.items, ...v3.items];
			offline = false;
		} catch (e) {
			offline = true;
			throw e;
		}
	}

	$effect(() => poll(refresh, 15_000));
</script>

<svelte:head><title>Live · mon-ngepet</title></svelte:head>

<h1 class="mb-6 text-3xl font-extrabold">Live</h1>

{#if offline}
	<p role="alert" class="mb-4 text-fault-ink">Can't reach the server. Retrying every 15 s.</p>
{/if}

{#if status}
	<div class="flex flex-col gap-6 md:gap-8">
		<BotV4Card {status} role={session.me?.role} onchange={refresh} />
		<BotV3Card {status} />
		<Card>
			<h2 class="mb-4 text-xl">Live signals</h2>
			<LiveSignals
				{rows}
				role={session.me?.role}
				botDown={botDown(status)}
				nowMs={Date.parse(status.server_time)}
				onchange={refresh}
			/>
		</Card>
	</div>
{:else if !offline}
	<p class="text-ink-muted">Loading…</p>
{/if}
