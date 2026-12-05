<script lang="ts">
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { ConfigModeGroup, EditableDescriptor, Role } from '#lib/api/types.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { BOT_DOWN } from '#lib/commands/runner.svelte.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import { clientCheck, getPath, groupOf, groupRank, labelOf, replaceWarning } from './propose.ts';
	import { fmtValue } from './summary.ts';
	import ValueInput from './ValueInput.svelte';

	let {
		group,
		role,
		botDown,
		ondone
	}: { group: ConfigModeGroup; role: Role | undefined; botDown: boolean; ondone?: () => void } = $props();

	let desc = $state<EditableDescriptor | null>(null);
	let stale = $state(false);
	let loadError = $state<string | null>(null);
	let values = $state<Record<string, unknown>>({});
	let rationale = $state('');

	// null, not undefined: rows from before a key existed (e.g. engines.amd) must not read as "changed".
	const currentOf = (p: string) => (group.active ? getPath(group.active.params, p) : undefined) ?? null;
	const reset = (p: string) => (values[p] = structuredClone($state.snapshot(currentOf(p))));

	$effect(() => {
		unwrap(api.GET('/configs/v4/editable'))
			.then((d) => {
				Object.keys(d.editable).forEach(reset);
				desc = d;
			})
			.catch((e) => {
				if (e instanceof ApiError && e.code === 'bot_stale') stale = true;
				else loadError = e instanceof ApiError ? e.message : 'Failed to load the editable settings';
			});
	});

	type Row = { path: string; locked: boolean };
	const groups = $derived.by(() => {
		const rows: Row[] = [
			...Object.keys(desc?.editable ?? {}).map((path) => ({ path, locked: false })),
			...(desc?.locked ?? []).map((path) => ({ path, locked: true }))
		].sort((a, b) => groupRank(groupOf(a.path)) - groupRank(groupOf(b.path))); // stable: keeps the bot's key order
		return Map.groupBy(rows, (r) => groupOf(r.path));
	});

	// One change per proposal: the first path whose value differs from the active config.
	const path = $derived(Object.keys(desc?.editable ?? {}).find((p) => fmtValue(values[p]) !== fmtValue(currentOf(p))) ?? '');
	const d = $derived(desc && path ? desc.editable[path] : null);
	const disabled = $derived(stale || botDown);

	const problem = $derived(
		!d
			? 'Change a setting first'
			: (clientCheck(d, values[path]) ?? (rationale.trim() ? null : 'Add a rationale'))
	);
	const warning = $derived(replaceWarning(group));
	const id = $props.id();
</script>

<form class="flex flex-col gap-4" onsubmit={(e) => e.preventDefault()}>
	{#if stale}<p class="text-sm text-fault">{BOT_DOWN}</p>{/if}
	{#if loadError}<p role="alert" class="text-sm text-fault">{loadError}</p>{/if}

	{#if !group.active}
		<p class="text-sm text-muted-foreground">No active config to change.</p>
	{:else if desc}
		<p class="text-sm text-muted-foreground">
			{path ? 'One change per proposal — reset to edit another setting.' : 'Values below are the active config. Change one setting.'}
		</p>
		<div class="flex flex-col gap-3">
			{#each groups as [name, rows] (name)}
				<details class="rounded-lg border px-4">
					<summary class="min-h-11 cursor-pointer py-3 font-medium"
						>{name} <span class="text-sm font-normal text-muted-foreground">· {rows.length} settings{rows.some((r) => r.path === path) ? ' · 1 change' : ''}</span></summary
					>
					<div class="flex flex-col gap-5 pb-4">
						{#each rows as r (r.path)}
							<div class="flex flex-col gap-1">
								{#if r.locked}
									<p class="flex flex-wrap items-center gap-2 text-sm font-medium">
										{labelOf(r.path)} <span class="font-mono font-normal">{fmtValue(currentOf(r.path))}</span>
										<Badge tone="neutral">Locked</Badge>
									</p>
								{:else}
									<ValueInput
										descriptor={desc.editable[r.path]}
										label={labelOf(r.path)}
										value={values[r.path]}
										onchange={(v) => (values[r.path] = v)}
										disabled={disabled || (!!path && path !== r.path)}
									/>
								{/if}
								<span class="font-mono text-xs text-muted-foreground">{r.path}</span>
								{#if r.path === path}
									<div class="flex flex-wrap items-center gap-3 text-sm">
										<Badge tone="accent">Changed</Badge>
										<span class="text-muted-foreground">was <span class="font-mono">{fmtValue(currentOf(path))}</span></span>
										<button type="button" class={buttonVariants({ variant: 'ghost', size: 'sm' })} onclick={() => reset(path)}
											>Reset</button
										>
									</div>
								{/if}
							</div>
						{/each}
					</div>
				</details>
			{/each}
		</div>
	{/if}

	<label class="flex flex-col gap-1 text-sm font-medium" for="{id}-why"
		>Rationale
		<textarea id="{id}-why" rows="3" {disabled} bind:value={rationale} placeholder="Why this one change?"></textarea>
	</label>

	{#if warning}<p class="text-sm">{warning}</p>{/if}

	<CommandButton
		label="Submit proposal"
		action="propose"
		{role}
		botDown={disabled}
		blockedReason={problem}
		variant="primary"
		request={() => ({
			type: 'propose',
			args: { mode: group.mode, path, value: $state.snapshot(values[path]), rationale: rationale.trim() }
		})}
		confirmTitle="Propose a change to {group.mode}?"
		confirmLabel="Propose"
		ondone={() => ondone?.()}
	>
		<p>{labelOf(path)} <span class="font-mono">({path})</span></p>
		<p class="font-mono">{fmtValue(currentOf(path))} → {fmtValue(values[path])}</p>
		{#if warning}<p class="mt-3">{warning}</p>{/if}
		<p class="mt-3">The bot validates it and creates a proposal. An owner activates it.</p>
	</CommandButton>
</form>
