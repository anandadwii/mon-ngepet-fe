<script lang="ts">
	import type { Mode, Role, Status } from '#lib/api/types.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import { age, fmtWib } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Card from '#lib/ui/Card.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import { botDown, isMuted, isPaused, settingsMismatch } from './status.ts';

	let { status, role, onchange }: { status: Status; role: Role | undefined; onchange: () => void } =
		$props();

	const MODES: Mode[] = ['safe', 'moderate', 'aggressive'];
	const hb = $derived(status.v4.heartbeat);
	const down = $derived(botDown(status));
	const now = $derived(Date.parse(status.server_time));
	const paused = $derived(isPaused(status));
	const mismatch = $derived(settingsMismatch(status));
	const lastError = $derived(hb?.payload.last_error ?? null);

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
				{@const muted = isMuted(status, m)}
				<li class="rounded-base px-5 py-4 shadow-inset-deep sm:p-5">
					<div class="flex min-h-6 items-center justify-between gap-3">
						<span class="flex flex-wrap items-center gap-x-3 gap-y-1">
							<span class="font-medium">{m}</span>
							{#if muted}
								<span class="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted"
									><Icon name="bell-off" class="size-3.5" />Muted</span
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
					<!-- mute is Telegram only: the mode keeps running and journaling -->
					<div class="mt-3">
						<CommandButton
							label={muted ? 'Unmute' : 'Mute in Telegram'}
							action="set_muted"
							{role}
							botDown={down}
							request={() => ({ type: 'set_muted', args: { mode: m, muted: !muted } })}
							confirmTitle={muted ? `Unmute ${m}?` : `Mute ${m} in Telegram?`}
							confirmLabel={muted ? 'Unmute' : 'Mute'}
							ondone={onchange}
							>{muted
								? `New ${m} signals post to its topic again.`
								: `No new ${m} signals in its Telegram topic. The bot keeps running and journaling.`}</CommandButton
						>
					</div>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="rounded-base p-5 text-sm text-ink-muted shadow-inset-sm">
			Mode details appear once bot v4 reports a heartbeat.
		</p>
	{/if}
</Card>
