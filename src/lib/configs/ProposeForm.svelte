<script lang="ts">
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { ConfigModeGroup, EditableDescriptor, Role } from '#lib/api/types.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { BOT_DOWN } from '#lib/commands/runner.svelte.ts';
	import { clientCheck, getPath, replaceWarning } from './propose.ts';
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
	let path = $state('');
	let value = $state<unknown>(null);
	let rationale = $state('');

	$effect(() => {
		unwrap(api.GET('/configs/v4/editable'))
			.then((d) => (desc = d))
			.catch((e) => {
				if (e instanceof ApiError && e.code === 'bot_stale') stale = true;
				else loadError = e instanceof ApiError ? e.message : 'Failed to load the editable settings';
			});
	});

	const keys = $derived(desc ? Object.keys(desc.editable).sort() : []);
	const d = $derived(desc && path ? desc.editable[path] : null);
	const current = $derived(path && group.active ? getPath(group.active.params, path) : undefined);
	const disabled = $derived(stale || botDown);

	function pick(p: string) {
		path = p;
		value = p && group.active ? structuredClone($state.snapshot(getPath(group.active.params, p)) ?? null) : null;
	}

	const problem = $derived(
		!d
			? 'Pick a setting'
			: (clientCheck(d, value) ??
				(fmtValue(value) === fmtValue(current) ? 'Change the value first' : null) ??
				(rationale.trim() ? null : 'Add a rationale'))
	);
	const warning = $derived(replaceWarning(group));
	const id = $props.id();
</script>

<form class="flex flex-col gap-4" onsubmit={(e) => e.preventDefault()}>
	{#if stale}<p class="text-sm text-fault-ink">{BOT_DOWN}</p>{/if}
	{#if loadError}<p role="alert" class="text-sm text-fault-ink">{loadError}</p>{/if}

	<label class="flex flex-col gap-1 text-sm font-medium" for="{id}-path"
		>Setting
		<select id="{id}-path" disabled={disabled || !desc} value={path} onchange={(e) => pick(e.currentTarget.value)}>
			<option value="">Choose a setting…</option>
			{#each keys as k (k)}<option value={k}>{k}</option>{/each}
			{#each desc?.locked ?? [] as k (k)}<option value={k} disabled>{k} · Locked</option>{/each}
		</select>
	</label>

	{#if d}
		<p class="text-sm text-ink-muted">Current: <span class="font-mono">{fmtValue(current)}</span></p>
		{#key path}
			<ValueInput descriptor={d} {value} onchange={(v) => (value = v)} {disabled} />
		{/key}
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
			args: { mode: group.mode, path, value: $state.snapshot(value), rationale: rationale.trim() }
		})}
		confirmTitle="Propose a change to {group.mode}?"
		confirmLabel="Propose"
		ondone={() => ondone?.()}
	>
		<p class="font-mono">{path}: {fmtValue(current)} → {fmtValue(value)}</p>
		{#if warning}<p class="mt-3">{warning}</p>{/if}
		<p class="mt-3">The bot validates it and creates a proposal. An owner activates it.</p>
	</CommandButton>
</form>
