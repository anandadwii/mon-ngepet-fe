<script lang="ts">
	import type { Mode, Role, Status, TradeSwitch } from '#lib/api/types.ts';
	import { roleReason } from '#lib/auth/can.ts';
	import CommandButton from '#lib/commands/CommandButton.svelte';
	import Badge from '#lib/ui/Badge.svelte';
	import Card from '#lib/ui/Card.svelte';
	import Select from '#lib/ui/Select.svelte';
	import { exampleLot, sizingCommand, sizingError, type SizingKind } from './execution.ts';

	type Execution = NonNullable<Status['v4']['heartbeat']>['payload']['execution'];
	let {
		sw,
		execution,
		maxLot = 1,
		role,
		botDown,
		onchange
	}: { sw: TradeSwitch; execution?: Execution; maxLot?: number; role: Role | undefined; botDown: boolean; onchange: () => void } = $props();

	const MODES: Mode[] = ['safe', 'moderate', 'aggressive'];
	const id = $props.id();
	const equity = $derived(execution?.equity ?? null);

	let kind = $state<SizingKind>('fixed');
	let value = $state<number | null>(null);
	$effect(() => {
		kind = sw.sizing.kind;
		value = sw.sizing.value;
	});
	const err = $derived(value == null ? 'Isi nilainya' : sizingError({ kind, value }, maxLot));
	const sample = $derived(value != null && !err && equity != null ? exampleLot({ kind, value }, equity) : null);
	const sizeLabel = (s: { kind: SizingKind; value: number }) => (s.kind === 'fixed' ? `${s.value} lot` : `risk ${s.value}%`);
</script>

<Card title="Eksekusi Exness">
	{#snippet meta()}
		{#if execution}
			<Badge tone={execution.is_demo ? 'neutral' : 'fault'}>{execution.is_demo ? 'DEMO' : 'REAL'}</Badge>
		{:else}
			<Badge tone="neutral">tidak aktif</Badge>
		{/if}
	{/snippet}
	<div class="flex flex-col gap-6">
		<dl class="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
			<dt class="text-muted-foreground">Posisi terbuka</dt>
			<dd class="font-mono">{execution ? `${execution.open_positions} (+${execution.pending_orders} pending)` : '—'}</dd>
			<dt class="text-muted-foreground">Equity</dt>
			<dd class="font-mono">{equity != null ? `$${equity.toFixed(2)}` : '—'}</dd>
			<dt class="text-muted-foreground">Sizing aktif</dt>
			<dd class="font-mono">{sizeLabel(sw.sizing)}</dd>
			<dt class="text-muted-foreground">Diubah</dt>
			<dd>{sw.updated_by ?? '—'}</dd>
		</dl>

		<section class="flex flex-wrap items-center gap-4 rounded-lg bg-muted p-5">
			<h3 class="text-base">Trading</h3>
			<Badge tone={sw.allow_trade ? 'pos' : 'neutral'}>{sw.allow_trade ? 'on' : 'off'}</Badge>
			<CommandButton
				label={sw.allow_trade ? 'Matikan trading' : 'Aktifkan trading'}
				action="trade"
				{role}
				{botDown}
				variant={sw.allow_trade ? 'secondary' : 'primary'}
				request={() => ({ type: 'set_allow_trade', args: { on: !sw.allow_trade } })}
				confirmTitle={sw.allow_trade ? 'Matikan trading?' : 'Aktifkan trading?'}
				confirmLabel={sw.allow_trade ? 'Matikan' : 'Aktifkan'}
				ondone={onchange}
			>
				<p>
					{sw.allow_trade
						? 'Order baru berhenti dikirim ke broker. Posisi yang sudah terbuka tetap dikelola.'
						: 'Sinyal dari mode yang eksekusinya on akan dikirim sebagai order ke akun Exness.'}
				</p>
			</CommandButton>
		</section>

		<section class="flex flex-col gap-3 rounded-lg bg-muted p-5">
			<h3 class="text-base">Eksekusi per mode</h3>
			{#each MODES as m (m)}
				{@const on = sw.execute_modes.includes(m)}
				<div class="flex flex-wrap items-center gap-4">
					<span class="w-28 font-medium">{m}</span>
					<Badge tone={on ? 'pos' : 'neutral'}>{on ? 'on' : 'off'}</Badge>
					<CommandButton
						label={on ? 'Matikan' : 'Aktifkan'}
						action="trade"
						{role}
						{botDown}
						request={() => ({ type: 'set_execute', args: { mode: m, on: !on } })}
						confirmTitle="{on ? 'Matikan' : 'Aktifkan'} eksekusi {m}?"
						confirmLabel={on ? 'Matikan' : 'Aktifkan'}
						ondone={onchange}
					>
						<p>Berlaku untuk sinyal baru di mode {m}.</p>
					</CommandButton>
				</div>
			{/each}
		</section>

		<section class="flex flex-col gap-4 rounded-lg bg-muted p-5">
			<h3 class="text-base">Sizing</h3>
			<form class="flex flex-wrap items-end gap-4" onsubmit={(e) => e.preventDefault()}>
				<div class="flex flex-col gap-1.5 text-sm font-medium">
					<label for="{id}-kind">Jenis</label>
					<Select
						id="{id}-kind"
						disabled={roleReason(role, 'trade') != null}
						value={kind}
						onchange={(v) => (kind = v as SizingKind)}
						options={[
							{ value: 'fixed', label: 'Lot tetap' },
							{ value: 'riskPct', label: 'Risiko % equity' }
						]}
					/>
				</div>
				<div class="flex flex-col gap-1 text-sm font-medium">
					<label for="{id}-value">{kind === 'fixed' ? 'Lot' : 'Risiko (%)'}</label>
					<input
						id="{id}-value"
						type="number"
						step={kind === 'fixed' ? 0.01 : 'any'}
						disabled={roleReason(role, 'trade') != null}
						value={value ?? ''}
						oninput={(e) => (value = e.currentTarget.value === '' ? null : e.currentTarget.valueAsNumber)}
					/>
				</div>
				<CommandButton
					label="Simpan sizing"
					action="trade"
					{role}
					{botDown}
					variant="primary"
					blockedReason={err}
					request={() => sizingCommand(kind, value ?? 0)}
					confirmTitle="Ubah sizing?"
					confirmLabel="Simpan"
					ondone={onchange}
				>
					<p class="font-mono">{sizeLabel(sw.sizing)} → {sizeLabel({ kind, value: value ?? 0 })}</p>
				</CommandButton>
			</form>
			<p class="text-sm" class:text-fault={err && value != null}>
				{#if err && value != null}{err}{:else if sample != null}Contoh: SL $5 → {sample.toFixed(2)} lot (equity ${equity?.toFixed(2)}){:else}Maks {maxLot} lot per order.{/if}
			</p>
		</section>
	</div>
</Card>
