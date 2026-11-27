<script lang="ts">
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { ConfigList, Role, Status } from '#lib/api/types.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { botDown } from '#lib/live/status.ts';
	import Card from '#lib/ui/Card.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import ConfigCard from './ConfigCard.svelte';
	import DiffList from './DiffList.svelte';

	let {
		url,
		onquery,
		role
	}: { url: URL; onquery: (q: Record<string, string>) => void; role: Role | undefined } = $props();

	const version = $derived<'v3' | 'v4'>(url.searchParams.get('v') === 'v3' ? 'v3' : 'v4');
	let list = $state<ConfigList | null>(null);
	let status = $state<Status | null>(null);
	let error = $state<string | null>(null);

	async function load(v: 'v3' | 'v4') {
		try {
			const [l, s] = await Promise.all([
				unwrap(api.GET('/configs', { params: { query: { version: v } } })),
				unwrap(api.GET('/status'))
			]);
			list = l;
			status = s;
			error = null;
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Failed to load';
		}
	}

	$effect(() => {
		load(version);
	});

	const down = $derived(status ? botDown(status) : true);
</script>

<div class="flex flex-col gap-6">
	<Segmented
		label="Bot version"
		value={version}
		options={[
			{ value: 'v4', label: 'v4' },
			{ value: 'v3', label: 'v3' }
		]}
		onchange={(v) => onquery(v === 'v3' ? { v: 'v3' } : {})}
	/>

	{#if version === 'v3'}
		<p class="rounded-base px-4 py-3 text-sm shadow-inset-sm">v3 is frozen — read-only</p>
	{/if}

	{#if error}
		<p role="alert" class="text-fault-ink">{error}</p>
	{:else if list && list.version === version}
		{#each list.modes as g (g.mode)}
			<Card>
				<h2 class="mb-4 text-xl">{version} · {g.mode}</h2>
				<div class="flex flex-col gap-6">
					{#if g.active}
						<ConfigCard config={g.active} />
					{:else}
						<p class="text-ink-muted">No active config.</p>
					{/if}

					{#if g.proposed.length}
						<section class="flex flex-col gap-3">
							<h3 class="text-base">Proposed</h3>
							{#each g.proposed as c (c.id)}
								<ConfigCard config={c}>
									{#if version === 'v4'}
										<CommandButton
											label="Activate"
											action="activate"
											{role}
											botDown={down}
											variant="primary"
											request={() => ({ type: 'activate', args: { config_id: c.id } })}
											confirmTitle="Activate #{c.id} for {g.mode}?"
											confirmLabel="Activate"
											ondone={() => load(version)}
										>
											<DiffList diff={c.diff_vs_parent} />
											<p class="mt-3">Live signals finish on the old config.</p>
										</CommandButton>
										<CommandButton
											label="Reject"
											action="reject"
											{role}
											botDown={down}
											request={() => ({ type: 'reject', args: { config_id: c.id } })}
											confirmTitle="Reject #{c.id}?"
											confirmLabel="Reject"
											ondone={() => load(version)}>The proposal is closed. Nothing changes on the bot.</CommandButton
										>
									{/if}
								</ConfigCard>
							{/each}
						</section>
					{/if}

					{#if g.history.length}
						<details>
							<summary class="min-h-11 cursor-pointer py-2 font-medium">History ({g.history.length})</summary>
							<div class="mt-3 flex flex-col gap-3">
								{#each g.history as c (c.id)}<ConfigCard config={c} />{/each}
							</div>
						</details>
					{/if}
				</div>
			</Card>
		{/each}
	{:else}
		<p class="text-ink-muted">Loading…</p>
	{/if}
</div>
