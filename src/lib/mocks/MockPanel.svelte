<script lang="ts">
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import type { Role } from '#lib/api/types.ts';
	import { mock, resetMockState, saveMock } from './state.ts';

	const IDS: Record<Role, number> = { owner: 1001, operator: 1002, viewer: 1003 };
	let open = $state(false);

	function apply(reload = true) {
		saveMock();
		if (reload) location.reload();
	}
</script>

<div class="fixed right-3 bottom-36 z-50 text-sm md:bottom-24">
	{#if open}
		<div class="flex w-64 flex-col gap-3 rounded-xl border bg-popover p-4 shadow-lg">
			<div class="flex items-center justify-between">
				<strong class="font-semibold">Mock API</strong>
				<button type="button" class={buttonVariants({ variant: 'ghost', size: 'sm' })} onclick={() => (open = false)}>Close</button>
			</div>
			<label class="flex flex-col gap-1">
				<span class="text-muted-foreground">Signed in as</span>
				<select
					value={mock.role ?? ''}
					onchange={(e) => {
						const r = e.currentTarget.value as Role | '';
						mock.role = r || null;
						mock.userId = r ? IDS[r] : null;
						apply();
					}}
				>
					<option value="">Signed out</option>
					<option value="owner">owner</option>
					<option value="operator">operator</option>
					<option value="viewer">viewer</option>
				</select>
			</label>
			<label class="flex min-h-11 items-center gap-2">
				<input
					type="checkbox"
					
					checked={mock.stale}
					onchange={(e) => {
						mock.stale = e.currentTarget.checked;
						apply(false);
					}}
				/>
				Bot stale
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-muted-foreground">Command outcome</span>
				<select
					value={mock.commandOutcome}
					onchange={(e) => {
						mock.commandOutcome = e.currentTarget.value as typeof mock.commandOutcome;
						apply(false);
					}}
				>
					<option value="done">done</option>
					<option value="failed">failed</option>
					<option value="expired">expired</option>
				</select>
			</label>
			<button
				type="button"
				class={buttonVariants({ variant: 'outline', size: 'sm' })}
				onclick={() => {
					resetMockState();
					location.reload();
				}}>Reset data</button
			>
		</div>
	{:else}
		<button
			type="button"
			class={buttonVariants({ variant: 'outline', size: 'sm' })}
			onclick={() => (open = true)}>Mock</button
		>
	{/if}
</div>
