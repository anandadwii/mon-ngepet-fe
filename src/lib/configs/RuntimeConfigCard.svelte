<script lang="ts">
	import type { FeedState, Role, RuntimeConfigList } from '#lib/api/types.ts';
	import { roleReason } from '#lib/auth/can.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { fmtWib } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Button from '#lib/ui/Button.svelte';
	import Card from '#lib/ui/Card.svelte';
	import Select from '#lib/ui/Select.svelte';
	import DiffList from './DiffList.svelte';
	import { toProposeArgs, type RtKey } from './runtime.ts';
	import { getPath, fmtValue } from './summary.ts';
	import ValueInput from './ValueInput.svelte';

	let {
		data,
		role,
		botDown,
		feed,
		onchange
	}: { data: RuntimeConfigList; role: Role | undefined; botDown: boolean; feed?: FeedState | null; onchange: () => void } = $props();

	const editable = $derived(data.editable as unknown as Record<string, RtKey>);
	const paths = $derived(Object.keys(editable));
	const active = $derived(data.active);
	const chain = $derived((getPath(active?.params ?? {}, 'feed.chain') as string[] | undefined) ?? []);
	const sessionRows = ['session.tz', 'session.breakStart', 'session.breakEnd', 'session.fridayCutoff'];

	let proposing = $state(false);
	let path = $state('');
	let value = $state<unknown>(null);
	let rationale = $state('');
	const id = $props.id();

	function pick(p: string) {
		path = p;
		value = structuredClone($state.snapshot(getPath(active?.params ?? {}, p))) ?? null;
	}
	function open() {
		pick(paths[0] ?? '');
		proposing = true;
	}

	const problem = $derived.by(() => {
		if (!path) return 'Pick a setting';
		try {
			const a = toProposeArgs(path, value, editable);
			if (fmtValue(a.value) === fmtValue(getPath(active?.params ?? {}, path))) return 'Change the value first';
		} catch (e) {
			return (e as Error).message;
		}
		return rationale.trim() ? null : 'Add a rationale';
	});
</script>

<Card title="Feed & sesi">
	{#snippet actions()}
		{#if !proposing}
			<Button disabledReason={roleReason(role, 'propose') ?? (paths.length ? null : 'Bot has not published its settings')} onclick={open}
				>Propose a change</Button
			>
		{/if}
	{/snippet}
	<div class="flex flex-col gap-6">
		{#if active}
			<article class="flex flex-col gap-3 rounded-lg bg-muted p-5">
				<header class="flex flex-wrap items-baseline gap-2">
					<h4 class="text-lg font-semibold">#{active.id}</h4>
					<Badge tone="accent">active</Badge>
					<span class="text-sm text-muted-foreground"
						>{active.created_by}{active.activated_at ? ` · active since ${fmtWib(active.activated_at, 'datetime')}` : ''}</span
					>
				</header>
				{#if active.rationale}<p class="text-sm">{active.rationale}</p>{/if}
				<p class="flex flex-wrap items-center gap-2 text-sm">
					<span class="text-muted-foreground">Feed chain</span>
					{#each chain as p, i (p)}
						<span class="font-mono">{i + 1}. {p}</span>
						{#if feed?.provider === p}<Badge tone="accent">{feed.active === 'backup' ? 'serving · backup' : 'serving'}</Badge>{/if}
					{/each}
				</p>
				<dl class="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
					{#each sessionRows as r (r)}
						<dt class="text-muted-foreground">{r}</dt>
						<dd class="font-mono">{fmtValue(getPath(active.params, r))}</dd>
					{/each}
				</dl>
			</article>
		{:else}
			<p class="text-muted-foreground">No active runtime config.</p>
		{/if}

		{#if proposing}
			<section class="flex flex-col gap-4 rounded-lg bg-muted p-5">
				<div class="flex items-center justify-between gap-4">
					<h3 class="text-base">Propose a change · feed & sesi</h3>
					<button type="button" class="-mr-3 min-h-11 rounded-md px-3 text-sm font-medium hover:text-primary-ink" onclick={() => (proposing = false)}>Close</button>
				</div>
				<form class="flex flex-col gap-4" onsubmit={(e) => e.preventDefault()}>
					<div class="flex flex-col gap-1.5 text-sm font-medium">
						<label for="{id}-path">Setting</label>
						<Select id="{id}-path" value={path} onchange={pick} options={paths.map((p) => ({ value: p, label: p }))} />
					</div>
					{#if path}
						{#key path}
							<ValueInput descriptor={editable[path]} label={path} {value} onchange={(v) => (value = v)} />
						{/key}
					{/if}
					<label class="flex flex-col gap-1 text-sm font-medium" for="{id}-why"
						>Rationale
						<textarea id="{id}-why" rows="3" bind:value={rationale} placeholder="Why this one change?"></textarea>
					</label>
					<CommandButton
						label="Submit proposal"
						action="propose"
						{role}
						{botDown}
						blockedReason={problem}
						variant="primary"
						request={() => ({
							type: 'propose_runtime',
							args: { ...toProposeArgs(path, $state.snapshot(value), editable), rationale: rationale.trim() }
						})}
						confirmTitle="Propose a change to feed & sesi?"
						confirmLabel="Propose"
						ondone={() => {
							proposing = false;
							rationale = '';
							onchange();
						}}
					>
						<p class="font-mono">{path}: {fmtValue(getPath(active?.params ?? {}, path))} → {fmtValue(value)}</p>
						<p class="mt-3">The bot validates it and creates a proposal. An owner activates it.</p>
					</CommandButton>
				</form>
			</section>
		{/if}

		{#if data.proposed.length}
			<section class="flex flex-col gap-3">
				<h3 class="text-base">Proposed</h3>
				{#each data.proposed as c (c.id)}
					<article class="flex flex-col gap-3 rounded-lg bg-muted p-5">
						<header class="flex flex-wrap items-baseline gap-2">
							<h4 class="text-lg font-semibold">#{c.id}</h4>
							<Badge tone="neutral">proposed</Badge>
							{#if c.parent_id != null}<span class="text-sm text-muted-foreground">from #{c.parent_id}</span>{/if}
							<span class="text-sm text-muted-foreground">· {c.created_by}</span>
						</header>
						{#if c.rationale}<p class="text-sm">{c.rationale}</p>{/if}
						<DiffList diff={c.diff} />
						<div class="flex flex-wrap gap-4 pt-2">
							<CommandButton
								label="Activate"
								action="activate"
								{role}
								{botDown}
								variant="primary"
								request={() => ({ type: 'activate_runtime', args: { config_id: c.id } })}
								confirmTitle="Activate #{c.id} for feed & sesi?"
								confirmLabel="Activate"
								ondone={onchange}
							>
								<DiffList diff={c.diff} />
								<p class="mt-3">Applies to all modes on the bot's next tick.</p>
							</CommandButton>
							<CommandButton
								label="Reject"
								action="reject"
								{role}
								{botDown}
								request={() => ({ type: 'reject_runtime', args: { config_id: c.id } })}
								confirmTitle="Reject #{c.id}?"
								confirmLabel="Reject"
								ondone={onchange}>The proposal is closed. Nothing changes on the bot.</CommandButton
							>
						</div>
					</article>
				{/each}
			</section>
		{/if}
	</div>
</Card>
