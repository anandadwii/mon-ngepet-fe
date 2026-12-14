<script lang="ts">
	import Loading from '#lib/ui/Loading.svelte';
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { ConfigList, Role, RuntimeConfigList, Status, TradeSwitch } from '#lib/api/types.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { botDown } from '#lib/live/status.ts';
	import Card from '#lib/ui/Card.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import ConfigCard from './ConfigCard.svelte';
	import ExecutionCard from './ExecutionCard.svelte';
	import RuntimeConfigCard from './RuntimeConfigCard.svelte';
	import { getPath } from './summary.ts';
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
	let runtime = $state<RuntimeConfigList | null>(null);
	let sw = $state<TradeSwitch | null>(null);
	let error = $state<string | null>(null);

	async function load(v: 'v3' | 'v4') {
		try {
			const [l, s, r, x] = await Promise.all([
				unwrap(api.GET('/configs', { params: { query: { version: v } } })),
				unwrap(api.GET('/status')),
				unwrap(api.GET('/configs/runtime')).catch(() => null), // an old BE or a 503 must not hide the mode configs
				unwrap(api.GET('/execution/switch')).catch(() => null)
			]);
			list = l;
			status = s;
			runtime = r;
			sw = x;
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
		<p class="rounded-lg bg-muted px-4 py-3 text-sm">v3 is frozen — read-only</p>
	{/if}

	{#if error}
		<p role="alert" class="text-fault">{error}</p>
	{:else if list && list.version === version}
		{#if version === 'v4'}
			{#if runtime}
				<RuntimeConfigCard data={runtime} {role} botDown={down} feed={status?.v4.heartbeat?.payload.feed} onchange={() => load(version)} />
			{:else}
				<p class="rounded-lg bg-muted px-4 py-3 text-sm">Runtime config unavailable</p>
			{/if}
			{#if sw}
				<ExecutionCard
					{sw}
					execution={status?.v4.heartbeat?.payload.execution}
					maxLot={(getPath(runtime?.active?.params ?? {}, 'execution.maxLot') as number | undefined) ?? 1}
					{role}
					botDown={down}
					onchange={() => load(version)}
				/>
			{/if}
		{/if}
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
						<p class="text-muted-foreground">No active config.</p>
					{/if}

					{#if version === 'v4' && proposing === g.mode}
						<section class="flex flex-col gap-4 rounded-lg p-5 bg-muted">
							<div class="flex items-center justify-between gap-4">
								<h3 class="text-base">Propose a change · {g.mode}</h3>
								<button type="button" class="-mr-3 min-h-11 rounded-md px-3 text-sm font-medium hover:text-primary-ink" onclick={() => (proposing = null)}>Close</button>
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
		<Loading kind="panel" rows={3} label="Loading configs" />
	{/if}
</div>
