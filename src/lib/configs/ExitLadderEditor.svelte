<script lang="ts">
	import Select from '#lib/ui/Select.svelte';
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import type { ExitValue } from './propose.ts';

	let { value, onchange, disabled = false }: { value: ExitValue; onchange: (v: ExitValue) => void; disabled?: boolean } =
		$props();

	const tps = $derived(value.tps ?? []);
	const steps = $derived(value.stopSteps ?? []);
	const stepOptions = $derived(['entry', ...tps.map((_, i) => `tp${i + 1}`)]);

	function setTp(i: number, k: 'r' | 'pct', v: number) {
		onchange({ ...value, tps: tps.map((t, j) => (j === i ? { ...t, [k]: v } : t)) });
	}
	const btn = buttonVariants({ variant: 'outline', size: 'sm' });
	const uid = $props.id();
</script>

<fieldset class="flex flex-col gap-3" {disabled}>
	<legend class="mb-2 text-sm font-medium">Take-profit ladder</legend>
	{#each tps as t, i (i)}
		<div class="flex flex-wrap items-end gap-3">
			<label class="flex flex-col gap-1 text-sm"
				>TP{i + 1} R
				<input type="number" step="0.1" min="0" class="w-24" value={t.r} oninput={(e) => setTp(i, 'r', e.currentTarget.valueAsNumber)} />
			</label>
			<label class="flex flex-col gap-1 text-sm"
				>Close %
				<input type="number" step="1" min="0" max="100" class="w-24" value={t.pct} oninput={(e) => setTp(i, 'pct', e.currentTarget.valueAsNumber)} />
			</label>
			<button type="button" class={btn} aria-label="Remove TP{i + 1}" disabled={tps.length <= 1} onclick={() => onchange({ ...value, tps: tps.filter((_, j) => j !== i) })}
				>Remove</button
			>
		</div>
	{/each}
	<div>
		<button type="button" class={btn} onclick={() => onchange({ ...value, tps: [...tps, { r: (tps.at(-1)?.r ?? 0) + 1, pct: 0 }] })}
			>Add take-profit</button
		>
	</div>
	{#if steps.length}
		<div class="flex flex-wrap gap-3">
			{#each steps as st, i (i)}
				<div class="flex w-36 flex-col gap-1.5 text-sm">
					<label for="{uid}-stop-{i}">Stop after TP{i + 1}</label>
					<Select
						id="{uid}-stop-{i}"
						{disabled}
						value={st}
						onchange={(v) => onchange({ ...value, stopSteps: steps.map((x, j) => (j === i ? v : x)) })}
						options={stepOptions.map((o) => ({ value: o, label: o }))}
					/>
				</div>
			{/each}
		</div>
	{/if}
</fieldset>
