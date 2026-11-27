<script lang="ts">
	import type { ExitValue } from './propose.ts';

	let { value, onchange, disabled = false }: { value: ExitValue; onchange: (v: ExitValue) => void; disabled?: boolean } =
		$props();

	const tps = $derived(value.tps ?? []);
	const steps = $derived(value.stopSteps ?? []);
	const stepOptions = $derived(['entry', ...tps.map((_, i) => `tp${i + 1}`)]);

	function setTp(i: number, k: 'r' | 'pct', v: number) {
		onchange({ ...value, tps: tps.map((t, j) => (j === i ? { ...t, [k]: v } : t)) });
	}
	const btn = 'min-h-11 rounded-base px-3 text-sm shadow-extruded-sm active:shadow-inset-sm disabled:opacity-50';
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
			<button type="button" class={btn} disabled={tps.length <= 1} onclick={() => onchange({ ...value, tps: tps.filter((_, j) => j !== i) })}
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
				<label class="flex flex-col gap-1 text-sm"
					>Stop after TP{i + 1}
					<select value={st} onchange={(e) => onchange({ ...value, stopSteps: steps.map((x, j) => (j === i ? e.currentTarget.value : x)) })}>
						{#each stepOptions as o (o)}<option value={o}>{o}</option>{/each}
					</select>
				</label>
			{/each}
		</div>
	{/if}
</fieldset>
