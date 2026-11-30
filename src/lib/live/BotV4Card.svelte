<script lang="ts">
	import type { Mode, Role, Status } from '#lib/api/types.ts';
	import { roleReason } from '#lib/auth/can.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { BOT_DOWN, createCommandRunner, WAITING } from '#lib/commands/runner.svelte.ts';
	import { age, fmtWib } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Card from '#lib/ui/Card.svelte';
	import ConfirmDialog from '#lib/ui/ConfirmDialog.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import { botDown, isPaused, settingsMismatch } from './status.ts';

	let { status, role, onchange }: { status: Status; role: Role | undefined; onchange: () => void } =
		$props();

	const MODES: Mode[] = ['safe', 'moderate', 'aggressive'];
	const hb = $derived(status.v4.heartbeat);
	const st = $derived(status.v4.settings);
	const down = $derived(botDown(status));
	const now = $derived(Date.parse(status.server_time));
	const paused = $derived(isPaused(status));
	const forward = $derived(st?.forward_mode ?? hb?.payload.forward_mode ?? 'moderate');
	const mismatch = $derived(settingsMismatch(status));
	const lastError = $derived(hb?.payload.last_error ?? null);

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

<Card title="bot v4">
	{#snippet meta()}
		<div class="flex basis-full flex-wrap items-center gap-2">
			<!-- 'Running' is only claimed while the heartbeat is fresh; Paused is the desired setting either way -->
			{#if paused || !down}<Badge tone={paused ? 'accent' : 'neutral'}>{paused ? 'Paused' : 'Running'}</Badge>{/if}
			{#if !hb}
				<Badge tone="fault"><Icon name="alert" class="size-3.5" />No heartbeat yet</Badge>
			{:else if hb.stale}
				<Badge tone="fault"><Icon name="alert" class="size-3.5" />No heartbeat · {age(hb.at, now)}</Badge>
			{:else}
				<Badge tone="neutral"
					><span class="size-2 rounded-full bg-teal" aria-hidden="true"></span>Heartbeat {age(hb.at, now)} ago</Badge
				>
			{/if}
			{#if hb}
				{#if hb.payload.feed.active === 'backup'}
					<Badge tone="fault"
						>cTrader backup{hb.payload.feed.switched_at
							? ` · since ${fmtWib(hb.payload.feed.switched_at, 'time')} WIB`
							: ''}</Badge
					>
				{:else}
					<Badge tone="neutral">Feed · {hb.payload.feed.provider}</Badge>
				{/if}
			{/if}
		</div>
	{/snippet}

	{#snippet actions()}
		<!-- one button for both states so the bot's reply stays visible after the flip -->
		<div class="grid w-full sm:w-auto">
			<CommandButton
				label={paused ? 'Resume all' : 'Pause all'}
				action={paused ? 'resume' : 'pause'}
				{role}
				botDown={down}
				variant={paused ? 'primary' : 'secondary'}
				request={() => (paused ? { type: 'resume', args: {} } : { type: 'pause', args: {} })}
				confirmTitle={paused ? 'Resume bot v4?' : 'Pause bot v4?'}
				confirmLabel={paused ? 'Resume' : 'Pause'}
				ondone={onchange}
				>{paused
					? 'New signals start again in every mode.'
					: 'No new signals in any mode until resumed. Live signals keep running.'}</CommandButton
			>
		</div>

		<div class="flex w-full flex-col gap-1.5 sm:w-auto">
			<span class="text-sm font-medium text-ink-muted"
				>Forward to Telegram{#if fwdReason}<span class="font-normal">{` · ${fwdReason}`}</span>{/if}</span
			>
			<Segmented
				label="Forward mode"
				value={forward}
				options={MODES.map((m) => ({ value: m, label: m, disabled: fwdReason != null }))}
				onchange={(v) => (pending = v as Mode)}
				fill
			/>
			{#if fwd.message && fwd.phase !== 'queued'}
				<p role="status" class="max-w-xs text-sm {fwdFault ? 'text-fault-ink' : 'text-ink'}">{fwd.message}</p>
			{/if}
		</div>
	{/snippet}

	{#if mismatch || lastError}
		<div class="-mt-1 mb-6 flex flex-col gap-1.5 text-sm">
			{#if lastError}
				<p class="flex items-start gap-2 text-fault-ink"><Icon name="alert" class="mt-0.5 size-4" />{lastError}</p>
			{/if}
			{#if mismatch}
				<p class="text-ink-muted">Bot hasn't applied the latest setting yet</p>
			{/if}
		</div>
	{/if}

	{#if hb}
		<ul class="grid gap-4 sm:grid-cols-3 md:gap-5">
			{#each MODES as m (m)}
				{@const rt = hb.payload.modes[m]}
				<li class="rounded-base px-5 py-4 shadow-inset-deep sm:p-5">
					<div class="flex min-h-6 items-center justify-between gap-3">
						<span class="flex flex-wrap items-center gap-x-3 gap-y-1">
							<span class="font-medium">{m}</span>
							{#if m === forward}
								<span class="inline-flex items-center gap-1.5 text-xs font-medium text-violet-ink"
									><span class="size-2 rounded-full bg-violet" aria-hidden="true"></span>Forwarding</span
								>
							{/if}
							{#if rt.paused}<span class="text-xs font-medium text-ink-muted">Paused</span>{/if}
						</span>
						<!-- phone: count sits on the name row so three modes fit one glance -->
						<span class="flex items-baseline gap-1.5 sm:hidden">
							<span class="font-display text-2xl leading-none font-extrabold">{rt.live}</span>
							<span class="text-sm text-ink-muted">live</span>
						</span>
					</div>
					<p class="mt-4 hidden items-baseline gap-2 sm:flex">
						<span class="font-display text-3xl leading-none font-extrabold">{rt.live}</span>
						<span class="text-sm text-ink-muted">live</span>
					</p>
					<p class="mt-1.5 text-sm text-ink-muted sm:mt-3">
						cfg #{rt.config_id}{rt.draining.length
							? ` · draining ${rt.draining.map((d) => `#${d}`).join(', ')}`
							: ''}
					</p>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="rounded-base p-5 text-sm text-ink-muted shadow-inset-sm">
			Mode details appear once bot v4 reports a heartbeat.
		</p>
	{/if}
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
