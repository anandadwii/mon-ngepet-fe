<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Command, CommandRequest, Role } from '#lib/api/types.ts';
	import { roleReason, type Action } from '#lib/auth/can.ts';
	import Button from '#lib/ui/Button.svelte';
	import ConfirmDialog from '#lib/ui/ConfirmDialog.svelte';
	import { BOT_DOWN, createCommandRunner, WAITING } from './runner.svelte.ts';

	let {
		label,
		action,
		role,
		botDown,
		request,
		confirmTitle,
		confirmLabel,
		variant = 'secondary',
		ondone,
		blockedReason = null,
		children
	}: {
		label: string;
		action: Action;
		role: Role | undefined;
		botDown: boolean;
		request: () => CommandRequest;
		confirmTitle: string;
		confirmLabel: string;
		variant?: 'primary' | 'secondary';
		ondone?: (c: Command) => void;
		/** A caller-side reason the request can't go yet (e.g. form validation). */
		blockedReason?: string | null;
		children?: Snippet;
	} = $props();

	const runner = createCommandRunner();
	let confirming = $state(false);

	const reason = $derived(
		roleReason(role, action) ??
			(botDown ? BOT_DOWN : null) ??
			blockedReason ??
			(runner.phase === 'queued' || runner.phase === 'submitting' ? WAITING : null)
	);

	$effect(() => {
		if (runner.phase === 'done' && runner.command) ondone?.(runner.command);
	});
	$effect(() => () => runner.stop());

	const fault = $derived(runner.phase === 'failed' || runner.phase === 'expired' || runner.phase === 'error');
</script>

<div class="inline-flex flex-col gap-1">
	<Button {variant} disabledReason={reason} onclick={() => (confirming = true)}>{label}</Button>
	{#if runner.message && runner.phase !== 'queued' && runner.phase !== 'submitting'}
		<p role="status" class="max-w-xs text-sm {fault ? 'text-fault' : 'text-foreground'}">
			{runner.message}
		</p>
	{/if}
</div>

<ConfirmDialog
	open={confirming}
	title={confirmTitle}
	{confirmLabel}
	oncancel={() => (confirming = false)}
	onconfirm={() => {
		confirming = false;
		runner.run(request());
	}}
>
	{@render children?.()}
</ConfirmDialog>
