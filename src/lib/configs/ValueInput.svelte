<script lang="ts">
	import Select from '#lib/ui/Select.svelte';
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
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
	const btn = buttonVariants({ variant: 'outline', size: 'sm' });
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
		<span id="{id}-hint" class="font-normal text-muted-foreground">Between {d.lo} and {d.hi}</span>
	</div>
{:else if d.kind === 'bool'}
	<label class="flex min-h-11 items-center gap-2 text-sm font-medium">
		<input type="checkbox" class="min-h-0" {disabled} checked={value === true} onchange={(e) => onchange(e.currentTarget.checked)} />
		{label}: {value === true ? 'on' : 'off'}
	</label>
{:else if d.kind === 'enum'}
	<div class="flex flex-col gap-1.5 text-sm font-medium">
		<label for="{id}-enum">{label}</label>
		<Select
			id="{id}-enum"
			{disabled}
			value={String((d.options ?? []).findIndex((o) => same(o, value)))}
			onchange={(v) => onchange((d.options ?? [])[Number(v)])}
			options={(d.options ?? []).map((o, i) => ({ value: String(i), label: optionLabel(o) }))}
		/>
	</div>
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
				<li class="flex items-center gap-3 rounded-md border px-3 py-1">
					<span class="flex-1">{i + 1}. {optionLabel(o)}</span>
					<button type="button" class={btn} disabled={i === 0} onclick={() => move(i, -1)} aria-label="Move {optionLabel(o)} up">Move up</button>
					<button type="button" class={btn} disabled={i === list.length - 1} onclick={() => move(i, 1)} aria-label="Move {optionLabel(o)} down"
						>Move down</button
					>
				</li>
			{/each}
		</ol>
	</fieldset>
{:else if d.kind === 'orderedSubset'}
	<fieldset class="flex flex-col gap-2" {disabled}>
		<legend class="mb-2 text-sm font-medium">{label} (in order)</legend>
		<div class="flex flex-wrap gap-3">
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
		</div>
		<ol class="flex flex-col gap-2">
			{#each list as o, i (String(o))}
				<li class="flex items-center gap-3 rounded-md border px-3 py-1">
					<span class="flex-1">{i + 1}. {optionLabel(o)}</span>
					<button type="button" class={btn} disabled={i === 0} onclick={() => move(i, -1)} aria-label="Move {optionLabel(o)} up">Move up</button>
					<button type="button" class={btn} disabled={i === list.length - 1} onclick={() => move(i, 1)} aria-label="Move {optionLabel(o)} down"
						>Move down</button
					>
				</li>
			{/each}
		</ol>
	</fieldset>
{:else if d.kind === 'symbol' || d.kind === 'time'}
	<div class="flex flex-col gap-1 text-sm font-medium">
		<label for="{id}-t">{label}</label>
		<input
			id="{id}-t"
			type="text"
			class="font-mono"
			placeholder={d.kind === 'time' ? 'HH:MM' : ''}
			{disabled}
			value={typeof value === 'string' ? value : ''}
			oninput={(e) => onchange(e.currentTarget.value)}
		/>
	</div>
{:else if d.kind === 'exit'}
	<ExitLadderEditor value={(value ?? { tps: [] }) as ExitValue} {onchange} {disabled} />
{/if}
