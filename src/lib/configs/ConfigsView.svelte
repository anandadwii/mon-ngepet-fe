<script lang="ts">
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { ConfigList, Role, Status } from '#lib/api/types.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { botDown } from '#lib/live/status.ts';
	import Card from '#lib/ui/Card.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import ConfigCard from './ConfigCard.svelte';
	import DiffList from './DiffList.svelte';
	import ProposeForm from './ProposeForm.svelte';
	import { roleReason } from '#lib/auth/can.ts';
	import Button from '#lib/ui/Button.svelte';
	import PageHeader from '#lib/ui/PageHeader.svelte';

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
	let proposing = $state<string | null>(null);
</script>

<PageHeader title="Configs">
	{#snippet meta()}Active, proposed and past parameters per mode{/snippet}
	{#snippet actions()}
		<Segmented
			label="Bot version"
			value={version}
			options={[
				{ value: 'v4', label: 'v4' },
				{ value: 'v3', label: 'v3' }
			]}
			onchange={(v) => onquery(v === 'v3' ? { v: 'v3' } : {})}
		/>
	{/snippet}
</PageHeader>

<div class="flex flex-col gap-6 md:gap-8">
	{#if version === 'v3'}
		<p class="rounded-base px-5 py-4 text-sm shadow-inset-sm">v3 is frozen — read-only</p>
	{/if}

	{#if error}
		<p role="alert" class="text-fault-ink">{error}</p>
	{:else if list && list.version === version}
		{#each list.modes as g (g.mode)}
			<Card title="{version} · {g.mode}">
				{#snippet actions()}
					{#if version === 'v4' && proposing !== g.mode}
						<Button disabledReason={roleReason(role, 'propose')} onclick={() => (proposing = g.mode)}
							>Propose a change</Button
						>
					{/if}
				{/snippet}
				<div class="flex flex-col gap-6">
					{#if g.active}
						<ConfigCard config={g.active} />
					{:else}
						<p class="text-ink-muted">No active config.</p>
					{/if}

					{#if version === 'v4' && proposing === g.mode}
						<section class="flex flex-col gap-4 rounded-base p-5 shadow-inset-deep">
							<div class="flex items-center justify-between gap-4">
								<h3 class="text-base">Propose a change · {g.mode}</h3>
								<button type="button" class="-mr-3 min-h-11 rounded-inner px-3 text-sm font-medium hover:text-violet-ink" onclick={() => (proposing = null)}>Close</button>
							</div>
							<ProposeForm group={g} {role} botDown={down} ondone={() => load(version)} />
						</section>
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
