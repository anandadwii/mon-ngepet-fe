<script lang="ts">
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
	const field = 'flex flex-col gap-1 text-sm font-medium';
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
			{#if v3}<span class="text-xs text-ink-muted">v4 only</span>{/if}
		</div>
	</div>
	<div class="grid grid-cols-2 gap-4 md:grid-cols-4">
		<label class={field}
			>Config
			<select
				value={value.config_id ?? ''}
				onchange={(e) => set('config_id', e.currentTarget.value ? Number(e.currentTarget.value) : '')}
			>
				<option value="">Any config</option>
				{#each configIds as c (c)}<option value={c}>#{c}</option>{/each}
			</select>
		</label>
		<div class={field}>
			<label for="{id}-engine">Engine</label>
			<select
				id="{id}-engine"
				disabled={v3}
				value={value.engine ?? ''}
				onchange={(e) => set('engine', e.currentTarget.value as PerfScope['engine'])}
			>
				<option value="">Any engine</option>
				<option value="smc">smc</option>
				<option value="structure">structure</option>
				<option value="fib">fib</option>
			</select>
			{#if v3}<span class="text-xs font-normal text-ink-muted">v4 only</span>{/if}
		</div>
		<label class={field}
			>From (WIB)
			<input type="date" value={value.from ?? ''} onchange={(e) => set('from', e.currentTarget.value)} />
		</label>
		<label class={field}
			>To (WIB)
			<input type="date" value={value.to ?? ''} onchange={(e) => set('to', e.currentTarget.value)} />
		</label>
	</div>
</div>
