<script lang="ts">
	import type { Role } from '#lib/api/types.ts';
	import { mock, resetMockState, saveMock } from './state.ts';

	const IDS: Record<Role, number> = { owner: 1001, operator: 1002, viewer: 1003 };
	let open = $state(false);

	function apply(reload = true) {
		saveMock();
		if (reload) location.reload();
	}
</script>

<div class="fixed right-3 bottom-24 z-50 text-sm md:bottom-3">
	{#if open}
		<div class="flex w-64 flex-col gap-3 rounded-base bg-clay p-4 shadow-extruded">
			<div class="flex items-center justify-between">
				<strong class="font-display">Mock API</strong>
				<button type="button" class="min-h-11 px-2" onclick={() => (open = false)}>Close</button>
			</div>
			<label class="flex flex-col gap-1">
				<span class="text-ink-muted">Signed in as</span>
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
					class="min-h-0"
					checked={mock.stale}
					onchange={(e) => {
						mock.stale = e.currentTarget.checked;
						apply(false);
					}}
				/>
				Bot stale
			</label>
			<label class="flex flex-col gap-1">
				<span class="text-ink-muted">Command outcome</span>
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
				class="min-h-11 rounded-base shadow-extruded-sm active:shadow-inset-sm"
				onclick={() => {
					resetMockState();
					location.reload();
				}}>Reset data</button
			>
		</div>
	{:else}
		<button
			type="button"
			class="min-h-11 rounded-full bg-clay px-4 font-medium shadow-extruded-sm"
			onclick={() => (open = true)}>Mock</button
		>
	{/if}
</div>
