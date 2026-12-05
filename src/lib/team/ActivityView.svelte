<script lang="ts">
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { AuditEntry, Command, Role } from '#lib/api/types.ts';
	import { can } from '#lib/auth/can.ts';
	import { fmtWib } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Button from '#lib/ui/Button.svelte';
	import Card from '#lib/ui/Card.svelte';
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';

	let { role }: { role: Role | undefined } = $props();

	const owner = $derived(can(role, 'audit'));
	let tab = $state<'commands' | 'audit'>('commands');
	let commands = $state<Command[]>([]);
	let audit = $state<AuditEntry[]>([]);
	let cursor = $state<string | null>(null);
	let error = $state<string | null>(null);

	async function load(more = false) {
		const t = tab;
		try {
			const query = more && cursor ? { cursor } : {};
			if (t === 'commands') {
				const p = await unwrap(api.GET('/commands', { params: { query } }));
				commands = more ? [...commands, ...p.items] : p.items;
				cursor = p.next_cursor;
			} else {
				const p = await unwrap(api.GET('/audit', { params: { query } }));
				audit = more ? [...audit, ...p.items] : p.items;
				cursor = p.next_cursor;
			}
			error = null;
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Failed to load';
		}
	}

	$effect(() => {
		tab;
		cursor = null;
		load();
	});

	const statusTone = { queued: 'neutral', done: 'pos', failed: 'fault', expired: 'fault' } as const;
	const args = (a: Record<string, unknown>) =>
		Object.entries(a)
			.map(([k, v]) => `${k}=${typeof v === 'string' ? v : JSON.stringify(v)}`)
			.join(' · ') || '—';
</script>

<PageHeader title="Activity">
	{#snippet meta()}Commands sent from the web{owner ? ', and who did what' : ''} · times in WIB{/snippet}
	{#snippet actions()}
		{#if owner}
			<Segmented
				label="Activity"
				value={tab}
				options={[
					{ value: 'commands', label: 'Commands' },
					{ value: 'audit', label: 'Audit log' }
				]}
				onchange={(v) => (tab = v as 'commands' | 'audit')}
			/>
		{/if}
	{/snippet}
</PageHeader>

<Card title={tab === 'commands' ? 'Commands' : 'Audit log'}>
	{#snippet meta()}
		{#if tab === 'commands'}
			<span class="text-sm text-muted-foreground">Web commands only; Telegram commands are not journaled here.</span>
		{/if}
	{/snippet}
	{#if error}
		<p role="alert" class="text-fault">{error}</p>
	{:else if tab === 'commands'}
		<ul class="flex flex-col gap-3">
			{#each commands as c (c.id)}
				<li class="flex flex-col gap-1.5 rounded-lg border p-4 text-sm md:px-5">
					<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-medium">#{c.id} {c.type}</span>
							<Badge tone={statusTone[c.status]}>{c.status}</Badge>
							<span class="text-muted-foreground">by {c.requested_by_name}</span>
						</div>
						<span class="text-xs text-muted-foreground"
							>{fmtWib(c.created_at, 'datetime')}{c.finished_at ? ` → ${fmtWib(c.finished_at, 'time')}` : ''}</span
						>
					</div>
					<span class="font-mono text-xs break-all text-muted-foreground">{args(c.args)}</span>
					{#if c.result?.message}
						<p class={c.status === 'failed' || c.status === 'expired' ? 'text-fault' : ''}>{c.result.message}</p>
					{/if}
				</li>
			{:else}
				<li class="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">No commands yet.</li>
			{/each}
		</ul>
	{:else}
		<ul class="flex flex-col gap-3">
			{#each audit as a (a.id)}
				<li class="flex flex-col gap-1 rounded-lg border p-4 text-sm md:px-5">
					<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-medium">{a.display_name ?? (a.telegram_id ? `#${a.telegram_id}` : 'unknown')}</span>
							<span>{a.action}</span>
							{#if a.target}<span class="text-muted-foreground">{a.target}</span>{/if}
						</div>
						<span class="text-xs text-muted-foreground">{fmtWib(a.at, 'datetime')}</span>
					</div>
					{#if a.payload}
						<details>
							<summary class="min-h-11 cursor-pointer py-2 text-xs font-medium">Payload</summary>
							<pre class="overflow-x-auto rounded-md bg-muted p-3 text-xs">{JSON.stringify(a.payload, null, 2)}</pre>
						</details>
					{/if}
				</li>
			{:else}
				<li class="rounded-lg border border-dashed p-5 text-sm text-muted-foreground">No audit entries yet.</li>
			{/each}
		</ul>
	{/if}
	{#if cursor}
		<div class="mt-8 flex justify-center"><Button onclick={() => load(true)}>Load more</Button></div>
	{/if}
</Card>
