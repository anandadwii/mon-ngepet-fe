<script lang="ts">
	import type { Mode, Role, Status } from '#lib/api/types.ts';
	import { roleReason } from '#lib/auth/can.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { BOT_DOWN, createCommandRunner, WAITING } from '#lib/commands/runner.svelte.ts';
	import { age, fmtWib } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Card from '#lib/ui/Card.svelte';
	import ConfirmDialog from '#lib/ui/ConfirmDialog.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import { botDown, settingsMismatch } from './status.ts';

	let { status, role, onchange }: { status: Status; role: Role | undefined; onchange: () => void } =
		$props();

	const MODES: Mode[] = ['safe', 'moderate', 'aggressive'];
	const hb = $derived(status.v4.heartbeat);
	const st = $derived(status.v4.settings);
	const down = $derived(botDown(status));
	const now = $derived(Date.parse(status.server_time));
	const paused = $derived(st?.paused ?? hb?.payload.paused ?? false);
	const forward = $derived(st?.forward_mode ?? hb?.payload.forward_mode ?? 'moderate');

	// forward mode: owner only, each change confirmed
	const fwd = createCommandRunner();
	let pending = $state<Mode | null>(null);
	$effect(() => () => fwd.stop());
	$effect(() => {
		if (fwd.phase === 'done') onchange();
	});
	const fwdReason = $derived(
		roleReason(role, 'set_forward_mode') ??
			(down ? BOT_DOWN : null) ??
			(fwd.phase === 'queued' || fwd.phase === 'submitting' ? WAITING : null)
	);
	const fwdFault = $derived(fwd.phase === 'failed' || fwd.phase === 'expired' || fwd.phase === 'error');
</script>

<Card>
	<div class="flex flex-wrap items-center gap-3">
		<h2 class="text-xl">bot v4</h2>
		{#if !hb}
			<Badge tone="fault">No heartbeat yet</Badge>
		{:else if hb.stale}
			<Badge tone="fault">No heartbeat · {age(hb.at, now)}</Badge>
		{:else}
			<Badge tone="neutral">Heartbeat {age(hb.at, now)} ago</Badge>
		{/if}
		{#if hb}
			{#if hb.payload.feed.active === 'backup'}
				<Badge tone="fault"
					>cTrader backup{hb.payload.feed.switched_at
						? ` · since ${fmtWib(hb.payload.feed.switched_at, 'time')} WIB`
						: ''}</Badge
				>
			{:else}
				<Badge tone="neutral">{hb.payload.feed.provider}</Badge>
			{/if}
		{/if}
		<Badge tone={paused ? 'accent' : 'neutral'}>{paused ? 'Paused' : 'Running'}</Badge>
	</div>

	{#if settingsMismatch(status)}
		<p class="mt-3 text-sm text-ink-muted">Bot hasn't applied the latest setting yet</p>
	{/if}
	{#if hb?.payload.last_error}
		<p class="mt-3 text-sm text-fault-ink">{hb.payload.last_error}</p>
	{/if}

	{#if hb}
		<dl class="mt-5 grid gap-3 sm:grid-cols-3">
			{#each MODES as m (m)}
				{@const rt = hb.payload.modes[m]}
				<div class="rounded-base p-4 shadow-inset-sm">
					<dt class="text-sm font-medium text-ink-muted">
						{m}{m === forward ? ' · forward' : ''}
					</dt>
					<dd class="mt-1">
						cfg #{rt.config_id}
						{#if rt.draining.length}
							<span class="text-ink-muted">· draining {rt.draining.map((d) => `#${d}`).join(', ')}</span>
						{/if}
						<span class="text-ink-muted">· {rt.live} live</span>
					</dd>
				</div>
			{/each}
		</dl>
	{/if}

	<div class="mt-6 flex flex-wrap items-start gap-6">
		<!-- one button for both states so the bot's reply stays visible after the flip -->
		<CommandButton
			label={paused ? 'Resume all' : 'Pause all'}
			action={paused ? 'resume' : 'pause'}
			{role}
			botDown={down}
			request={() => (paused ? { type: 'resume', args: {} } : { type: 'pause', args: {} })}
			confirmTitle={paused ? 'Resume bot v4?' : 'Pause bot v4?'}
			confirmLabel={paused ? 'Resume' : 'Pause'}
			ondone={onchange}
			>{paused
				? 'New signals start again in every mode.'
				: 'No new signals in any mode until resumed. Live signals keep running.'}</CommandButton
		>

		<div class="flex flex-col gap-1">
			<span class="text-sm font-medium text-ink-muted">Forward mode</span>
			<Segmented
				label="Forward mode"
				value={forward}
				options={MODES.map((m) => ({ value: m, label: m, disabled: fwdReason != null }))}
				onchange={(v) => (pending = v as Mode)}
			/>
			{#if fwdReason}<span class="text-xs text-ink-muted">{fwdReason}</span>{/if}
			{#if fwd.message && fwd.phase !== 'queued'}
				<p role="status" class="text-sm {fwdFault ? 'text-fault-ink' : 'text-ink'}">{fwd.message}</p>
			{/if}
		</div>
	</div>
</Card>

<ConfirmDialog
	open={pending != null}
	title="Forward {pending} to Telegram?"
	confirmLabel="Switch"
	oncancel={() => (pending = null)}
	onconfirm={() => {
		const mode = pending!;
		pending = null;
		fwd.run({ type: 'set_forward_mode', args: { mode } });
	}}>The bot forwards this mode's signals to the Telegram group.</ConfirmDialog
>
