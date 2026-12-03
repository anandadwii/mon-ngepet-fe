<script lang="ts">
	import type { EditableKey } from '#lib/api/types.ts';
	import ExitLadderEditor from './ExitLadderEditor.svelte';
	import { optionLabel, type ExitValue } from './propose.ts';

	let {
		descriptor,
		value,
		onchange,
		label,
		disabled = false
	}: { descriptor: EditableKey; value: unknown; onchange: (v: unknown) => void; label: string; disabled?: boolean } = $props();

	const id = $props.id();
	const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
	const list = $derived(Array.isArray(value) ? (value as unknown[]) : []);
	function move(i: number, by: number) {
		const next = [...list];
		[next[i], next[i + by]] = [next[i + by], next[i]];
		onchange(next);
	}
	const btn = 'min-h-11 rounded-base px-3 text-sm shadow-extruded-sm active:shadow-inset-sm disabled:opacity-50';
	const d = $derived(descriptor);
</script>

{#if d.kind === 'num' || d.kind === 'int'}
	<div class="flex flex-col gap-1 text-sm font-medium">
		<label for="{id}-v">{label}</label>
		<input
			id="{id}-v"
			type="number"
			min={d.lo}
			max={d.hi}
			step={d.kind === 'int' ? 1 : 'any'}
			aria-describedby="{id}-hint"
			{disabled}
			value={typeof value === 'number' ? value : ''}
			oninput={(e) => onchange(e.currentTarget.value === '' ? null : e.currentTarget.valueAsNumber)}
		/>
		<span id="{id}-hint" class="font-normal text-ink-muted">Between {d.lo} and {d.hi}</span>
	</div>
{:else if d.kind === 'bool'}
	<label class="flex min-h-11 items-center gap-2 text-sm font-medium">
		<input type="checkbox" class="min-h-0" {disabled} checked={value === true} onchange={(e) => onchange(e.currentTarget.checked)} />
		{label}: {value === true ? 'on' : 'off'}
	</label>
{:else if d.kind === 'enum'}
	<label class="flex flex-col gap-1 text-sm font-medium"
		>{label}
		<select
			{disabled}
			value={String((d.options ?? []).findIndex((o) => same(o, value)))}
			onchange={(e) => onchange((d.options ?? [])[Number(e.currentTarget.value)])}
		>
			{#each d.options ?? [] as o, i (i)}<option value={String(i)}>{optionLabel(o)}</option>{/each}
		</select>
	</label>
{:else if d.kind === 'subset'}
	<fieldset class="flex flex-wrap gap-3" {disabled}>
		<legend class="mb-2 text-sm font-medium">{label}</legend>
		{#each d.options ?? [] as o (String(o))}
			<label class="flex min-h-11 items-center gap-2 text-sm">
				<input
					type="checkbox"
					class="min-h-0"
					checked={list.some((x) => same(x, o))}
					onchange={(e) => onchange(e.currentTarget.checked ? [...list, o] : list.filter((x) => !same(x, o)))}
				/>
				{optionLabel(o)}
			</label>
		{/each}
	</fieldset>
{:else if d.kind === 'permutation'}
	<fieldset {disabled}>
		<legend class="mb-2 text-sm font-medium">{label}</legend>
		<ol class="flex flex-col gap-2">
			{#each list as o, i (String(o))}
				<li class="flex items-center gap-3 rounded-inner px-3 py-1 shadow-inset-sm">
					<span class="flex-1">{i + 1}. {optionLabel(o)}</span>
					<button type="button" class={btn} disabled={i === 0} onclick={() => move(i, -1)} aria-label="Move {optionLabel(o)} up">Move up</button>
					<button type="button" class={btn} disabled={i === list.length - 1} onclick={() => move(i, 1)} aria-label="Move {optionLabel(o)} down"
						>Move down</button
					>
				</li>
			{/each}
		</ol>
	</fieldset>
{:else if d.kind === 'exit'}
	<ExitLadderEditor value={(value ?? { tps: [] }) as ExitValue} {onchange} {disabled} />
{/if}
