<script lang="ts">
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { AuditEntry, Command, Role } from '#lib/api/types.ts';
	import { can } from '#lib/auth/can.ts';
	import { fmtWib } from '#lib/format.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Button from '#lib/ui/Button.svelte';
	import Card from '#lib/ui/Card.svelte';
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

<div class="flex flex-col gap-6">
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

	<Card>
		{#if error}
			<p role="alert" class="text-fault-ink">{error}</p>
		{:else if tab === 'commands'}
			<h2 class="mb-1 text-xl">Commands</h2>
			<p class="mb-4 text-sm text-ink-muted">Web commands only; Telegram commands are not journaled here.</p>
			<ul class="flex flex-col gap-3">
				{#each commands as c (c.id)}
					<li class="flex flex-col gap-1 rounded-base p-4 shadow-extruded-sm text-sm">
						<div class="flex flex-wrap items-center gap-2">
							<span class="font-medium">#{c.id} {c.type}</span>
							<Badge tone={statusTone[c.status]}>{c.status}</Badge>
							<span class="text-ink-muted">by {c.requested_by_name}</span>
						</div>
						<span class="font-mono text-xs break-all text-ink-muted">{args(c.args)}</span>
						{#if c.result?.message}
							<p class={c.status === 'failed' || c.status === 'expired' ? 'text-fault-ink' : ''}>{c.result.message}</p>
						{/if}
						<span class="text-xs text-ink-muted"
							>{fmtWib(c.created_at, 'datetime')}{c.finished_at ? ` → ${fmtWib(c.finished_at, 'time')}` : ''}</span
						>
					</li>
				{:else}
					<li class="text-ink-muted">No commands yet.</li>
				{/each}
			</ul>
		{:else}
			<h2 class="mb-4 text-xl">Audit log</h2>
			<ul class="flex flex-col gap-3">
				{#each audit as a (a.id)}
					<li class="flex flex-col gap-1 rounded-base p-4 shadow-extruded-sm text-sm">
						<div class="flex flex-wrap items-center gap-2">
							<span class="text-ink-muted">{fmtWib(a.at, 'datetime')}</span>
							<span class="font-medium">{a.display_name ?? (a.telegram_id ? `#${a.telegram_id}` : 'unknown')}</span>
							<span>{a.action}</span>
							{#if a.target}<span class="text-ink-muted">{a.target}</span>{/if}
						</div>
						{#if a.payload}
							<details>
								<summary class="min-h-11 cursor-pointer py-2 text-xs font-medium">Payload</summary>
								<pre class="overflow-x-auto rounded-inner p-3 text-xs shadow-inset-sm">{JSON.stringify(a.payload, null, 2)}</pre>
							</details>
						{/if}
					</li>
				{:else}
					<li class="text-ink-muted">No audit entries yet.</li>
				{/each}
			</ul>
		{/if}
		{#if cursor}
			<div class="mt-6 flex justify-center"><Button onclick={() => load(true)}>Load more</Button></div>
		{/if}
	</Card>
</div>
