<script lang="ts">
	import DatePicker from '#lib/ui/DatePicker.svelte';
	import Select from '#lib/ui/Select.svelte';
	import { api, unwrap } from '#lib/api/client.ts';
	import Segmented from '#lib/ui/Segmented.svelte';
	import type { PerfScope } from './scope.ts';

	let { value, onchange }: { value: PerfScope; onchange: (s: PerfScope) => void } = $props();

	const v3 = $derived(value.source === 'bot-v3');
	let configIds = $state<number[]>([]);
	const id = $props.id();

	$effect(() => {
		const version = v3 ? 'v3' : 'v4';
		const mode = value.mode;
		unwrap(api.GET('/configs', { params: { query: { version, mode } } }))
			.then((l) => {
				configIds = l.modes
					.flatMap((g) => [g.active, ...g.proposed, ...g.history])
					.filter((c) => c != null)
					.map((c) => c.id)
					.sort((a, b) => b - a);
			})
			.catch(() => (configIds = []));
	});

	function set<K extends keyof PerfScope>(k: K, v: PerfScope[K] | '') {
		const next: PerfScope = { ...value, [k]: v === '' ? undefined : v };
		if (k === 'source' || k === 'mode') delete next.config_id;
		if (k === 'source' && v === 'bot-v3') {
			delete next.engine;
			next.shadow = false;
		}
		onchange(next);
	}
	const field = 'flex min-w-0 flex-col gap-1.5 text-sm font-medium';
</script>

<div class="flex flex-col gap-5">
	<div class="flex flex-wrap items-center gap-x-6 gap-y-3">
		<Segmented
			label="Source"
			value={value.source}
			options={[
				{ value: 'bot-v4', label: 'bot-v4' },
				{ value: 'bot-v3', label: 'bot-v3' }
			]}
			onchange={(v) => set('source', v as PerfScope['source'])}
		/>
		<Segmented
			label="Mode"
			value={value.mode}
			options={[
				{ value: 'safe', label: 'safe' },
				{ value: 'moderate', label: 'moderate' },
				{ value: 'aggressive', label: 'aggressive' }
			]}
			onchange={(v) => set('mode', v as PerfScope['mode'])}
		/>
		<div class="flex items-center gap-2">
			<label class="flex min-h-11 items-center gap-2 text-sm font-medium {v3 ? 'opacity-60' : ''}">
				<input
					type="checkbox"
					class="min-h-0"
					disabled={v3}
					checked={value.shadow}
					onchange={(e) => set('shadow', e.currentTarget.checked)}
				/>
				Shadow rows only
			</label>
			{#if v3}<span class="text-xs text-muted-foreground">v4 only</span>{/if}
		</div>
	</div>
	<div class="grid grid-cols-2 gap-4 md:grid-cols-4">
		<div class={field}>
			<label for="{id}-cfg">Config</label>
			<Select
				id="{id}-cfg"
				value={String(value.config_id ?? '')}
				onchange={(v) => set('config_id', v ? Number(v) : '')}
				options={[{ value: '', label: 'Any config' }, ...configIds.map((c) => ({ value: String(c), label: `#${c}` }))]}
			/>
		</div>
		<div class={field}>
			<label for="{id}-engine">Engine</label>
			<Select
				id="{id}-engine"
				disabled={v3}
				value={value.engine ?? ''}
				onchange={(v) => set('engine', v as PerfScope['engine'])}
				options={[
					{ value: '', label: 'Any engine' },
					{ value: 'smc', label: 'smc' },
					{ value: 'structure', label: 'structure' },
					{ value: 'fib', label: 'fib' }
				]}
			/>
			{#if v3}<span class="text-xs font-normal text-muted-foreground">v4 only</span>{/if}
		</div>
		<div class={field}>
			<label for="{id}-from">From (WIB)</label>
			<DatePicker id="{id}-from" label="From" value={value.from ?? ''} onchange={(v) => set('from', v)} />
		</div>
		<div class={field}>
			<label for="{id}-to">To (WIB)</label>
			<DatePicker id="{id}-to" label="To" value={value.to ?? ''} onchange={(v) => set('to', v)} />
		</div>
	</div>
</div>
