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
	const th = 'px-3 pb-3 font-medium';
	const cell = 'md:table-cell md:px-3 md:py-3 md:align-middle';
</script>

{#if !owner}
	<Card><p class="text-ink-muted">Owner only</p></Card>
{:else}
	<div class="flex flex-col gap-6 md:gap-8">
		{#if notice}<p role="alert" class="text-fault-ink">{notice}</p>{/if}
		{#if error}<p role="alert" class="text-fault-ink">{error}</p>{/if}

		<Card title="Members">
			{#snippet meta()}
				{#if users.length}
					<span class="text-sm text-ink-muted">{users.filter((u) => u.active).length} active · {users.length} total</span>
				{/if}
			{/snippet}
			<table class="block w-full text-sm md:table">
				<thead class="hidden md:table-header-group">
					<tr class="text-left text-ink-muted">
						<th class="{th} pl-0">Name</th>
						<th class={th}>Telegram id</th>
						<th class={th}>Role</th>
						<th class={th}>Status</th>
						<th class={th}>Added (WIB)</th>
						<th class="{th} pr-0"><span class="sr-only">Action</span></th>
					</tr>
				</thead>
				<tbody class="grid gap-3 md:table-row-group">
					{#each users as u (u.telegram_id)}
						<tr
							data-testid="user-{u.telegram_id}"
							class="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-base p-4 shadow-inset-sm md:table-row md:rounded-none md:p-0 md:shadow-none"
						>
							<td class="col-span-2 {cell} md:pl-0">
								<span class="font-medium">{u.display_name}</span>
								{#if u.username}<span class="text-ink-muted">@{u.username}</span>{/if}
								<span class="block text-ink-muted md:hidden"
									>{u.telegram_id} · {u.active ? 'Active' : 'Deactivated'} · added {fmtWib(u.created_at, 'date')}</span
								>
							</td>
							<td class="hidden {cell}">{u.telegram_id}</td>
							<td class="row-start-2 {cell}">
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
							<td class="hidden {cell} {u.active ? '' : 'text-ink-muted'}">
								{u.active ? 'Active' : 'Deactivated'}
							</td>
							<td class="hidden {cell}">{fmtWib(u.created_at, 'date')}</td>
							<td class="row-start-2 justify-self-end {cell} md:pr-0 md:text-right">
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

		<Card title="Add a member">
			<form
				class="grid gap-4 md:grid-cols-[1fr_1fr_auto_auto] md:items-start md:gap-x-5"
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
				<!-- top-aligned so the hint under the button doesn't lift it off the inputs' line -->
				<div class="md:mt-[22px]">
					<Button type="submit" variant="primary" disabledReason={canAdd ? null : 'Enter an id and a name'}>Add</Button>
				</div>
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
