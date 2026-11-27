<script lang="ts">
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { Role, User } from '#lib/api/types.ts';
	import { can } from '#lib/auth/can.ts';
	import { fmtWib } from '#lib/format.ts';
	import Button from '#lib/ui/Button.svelte';
	import Card from '#lib/ui/Card.svelte';
	import ConfirmDialog from '#lib/ui/ConfirmDialog.svelte';

	let { role }: { role: Role | undefined } = $props();

	const owner = $derived(can(role, 'team'));
	let users = $state<User[]>([]);
	let error = $state<string | null>(null);
	let notice = $state<string | null>(null);
	let deactivating = $state<User | null>(null);

	let newId = $state<number | null>(null);
	let newName = $state('');
	let newRole = $state<Role>('viewer');

	const MESSAGES: Partial<Record<string, string>> = {
		last_owner: "The last active owner can't be demoted or deactivated.",
		user_exists: 'This Telegram id is already on the team.'
	};
	const message = (e: unknown) =>
		e instanceof ApiError ? (MESSAGES[e.code] ?? e.message) : 'Something went wrong';

	async function load() {
		try {
			users = (await unwrap(api.GET('/users'))).items;
		} catch (e) {
			error = message(e);
		}
	}

	$effect(() => {
		if (owner) load();
	});

	async function update(u: User, body: { role?: Role; active?: boolean }) {
		notice = null;
		try {
			await unwrap(api.PATCH('/users/{telegram_id}', { params: { path: { telegram_id: u.telegram_id } }, body }));
		} catch (e) {
			notice = message(e);
		}
		await load();
	}

	async function add() {
		notice = null;
		try {
			await unwrap(
				api.POST('/users', { body: { telegram_id: newId ?? 0, display_name: newName.trim(), role: newRole } })
			);
			newId = null;
			newName = '';
			newRole = 'viewer';
		} catch (e) {
			notice = message(e);
		}
		await load();
	}

	const canAdd = $derived(Number.isInteger(newId) && (newId ?? 0) > 0 && newName.trim() !== '');
	const field = 'flex flex-col gap-1 text-sm font-medium';
</script>

{#if !owner}
	<Card><p class="text-ink-muted">Owner only</p></Card>
{:else}
	<div class="flex flex-col gap-6">
		{#if notice}<p role="alert" class="text-fault-ink">{notice}</p>{/if}
		{#if error}<p role="alert" class="text-fault-ink">{error}</p>{/if}

		<Card>
			<h2 class="mb-4 text-xl">Members</h2>
			<table class="block w-full text-sm md:table">
				<thead class="hidden md:table-header-group">
					<tr class="text-left text-ink-muted">
						{#each ['Name', 'Telegram id', 'Role', 'Status', 'Added (WIB)', ''] as h (h)}
							<th class="px-3 py-2 font-medium">{h}</th>
						{/each}
					</tr>
				</thead>
				<tbody class="flex flex-col gap-3 md:table-row-group">
					{#each users as u (u.telegram_id)}
						<tr
							data-testid="user-{u.telegram_id}"
							class="block rounded-base p-4 shadow-extruded-sm md:table-row md:rounded-none md:p-0 md:shadow-none"
						>
							<td class="block py-1 md:table-cell md:px-3 md:py-3">
								<span class="font-medium">{u.display_name}</span>
								{#if u.username}<span class="text-ink-muted">@{u.username}</span>{/if}
							</td>
							<td class="block py-1 md:table-cell md:px-3 md:py-3">{u.telegram_id}</td>
							<td class="block py-1 md:table-cell md:px-3 md:py-3">
								<select
									aria-label="Role for {u.display_name}"
									value={u.role}
									disabled={!u.active}
									onchange={(e) => update(u, { role: e.currentTarget.value as Role })}
								>
									<option value="viewer">viewer</option>
									<option value="operator">operator</option>
									<option value="owner">owner</option>
								</select>
							</td>
							<td class="block py-1 md:table-cell md:px-3 md:py-3 {u.active ? '' : 'text-ink-muted'}">
								{u.active ? 'Active' : 'Deactivated'}
							</td>
							<td class="block py-1 md:table-cell md:px-3 md:py-3">{fmtWib(u.created_at, 'date')}</td>
							<td class="block pt-2 md:table-cell md:px-3 md:py-3">
								{#if u.active}
									<Button onclick={() => (deactivating = u)}>Deactivate</Button>
								{:else}
									<Button onclick={() => update(u, { active: true })}>Reactivate</Button>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</Card>

		<Card>
			<h2 class="mb-4 text-xl">Add a member</h2>
			<form
				class="grid gap-4 md:grid-cols-[1fr_1fr_auto_auto] md:items-end"
				onsubmit={(e) => {
					e.preventDefault();
					if (canAdd) add();
				}}
			>
				<label class={field}
					>Telegram user id
					<input type="number" inputmode="numeric" min="1" step="1" bind:value={newId} />
				</label>
				<label class={field}
					>Display name
					<input type="text" bind:value={newName} />
				</label>
				<label class={field}
					>Role
					<select bind:value={newRole}>
						<option value="viewer">viewer</option>
						<option value="operator">operator</option>
						<option value="owner">owner</option>
					</select>
				</label>
				<Button type="submit" variant="primary" disabledReason={canAdd ? null : 'Enter an id and a name'}>Add</Button>
			</form>
		</Card>
	</div>
{/if}

<ConfirmDialog
	open={deactivating != null}
	title="Deactivate {deactivating?.display_name}?"
	confirmLabel="Deactivate"
	oncancel={() => (deactivating = null)}
	onconfirm={() => {
		const u = deactivating!;
		deactivating = null;
		update(u, { active: false });
	}}>Deactivating signs them out everywhere.</ConfirmDialog
>
