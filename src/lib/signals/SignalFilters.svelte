<script lang="ts">
	import { api, unwrap } from '#lib/api/client.ts';
	import Segmented from '#lib/ui/Segmented.svelte';
	import type { SignalFilters } from './filters.ts';

	let { value, onchange }: { value: SignalFilters; onchange: (f: SignalFilters) => void } = $props();

	const v3 = $derived(value.source === 'bot-v3');
	let configIds = $state<number[]>([]);

	$effect(() => {
		const version = v3 ? 'v3' : 'v4';
		unwrap(api.GET('/configs', { params: { query: { version } } }))
			.then((l) => {
				configIds = l.modes
					.filter((g) => !value.mode || g.mode === value.mode)
					.flatMap((g) => [g.active, ...g.proposed, ...g.history])
					.filter((c) => c != null)
					.map((c) => c.id)
					.sort((a, b) => b - a);
			})
			.catch(() => (configIds = []));
	});

	function set<K extends keyof SignalFilters>(k: K, v: SignalFilters[K] | '') {
		const next = { ...value, [k]: v === '' ? undefined : v };
		if (k === 'source' && v === 'bot-v3') {
			delete next.engine;
			delete next.review;
			delete next.d1_bias;
			next.shadow = false;
			delete next.config_id;
		}
		if (k === 'source' && v === 'bot-v4') delete next.config_id;
		onchange(next);
	}

	const field = 'flex flex-col gap-1 text-sm font-medium';
	const id = $props.id();
</script>

<div class="flex flex-col gap-5">
	<div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
		<Segmented
			label="Source"
			value={value.source}
			options={[
				{ value: 'bot-v4', label: 'bot-v4' },
				{ value: 'bot-v3', label: 'bot-v3' }
			]}
			onchange={(v) => set('source', v as SignalFilters['source'])}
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
	<div class="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-8">
		<label class={field}
			>Mode
			<select value={value.mode ?? ''} onchange={(e) => set('mode', e.currentTarget.value as SignalFilters['mode'])}>
				<option value="">Any mode</option>
				<option value="safe">safe</option>
				<option value="moderate">moderate</option>
				<option value="aggressive">aggressive</option>
			</select>
		</label>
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
				aria-describedby={v3 ? `${id}-engine-r` : undefined}
				value={value.engine ?? ''}
				onchange={(e) => set('engine', e.currentTarget.value as SignalFilters['engine'])}
			>
				<option value="">Any engine</option>
				<option value="smc">smc</option>
				<option value="structure">structure</option>
				<option value="fib">fib</option>
			</select>
			{#if v3}<span id="{id}-engine-r" class="text-xs font-normal text-ink-muted">v4 only</span>{/if}
		</div>
		<div class={field}>
			<label for="{id}-review">Review</label>
			<select
				id="{id}-review"
				disabled={v3}
				value={value.review ?? ''}
				onchange={(e) => set('review', e.currentTarget.value as SignalFilters['review'])}
			>
				<option value="">Any review</option>
				<option value="valid">valid</option>
				<option value="invalid">invalid</option>
				<option value="none">not reviewed</option>
			</select>
		</div>
		<div class={field}>
			<label for="{id}-d1">D1 bias</label>
			<select
				id="{id}-d1"
				disabled={v3}
				value={value.d1_bias ?? ''}
				onchange={(e) => set('d1_bias', e.currentTarget.value as SignalFilters['d1_bias'])}
			>
				<option value="">Any D1 bias</option>
				<option value="with">with D1</option>
				<option value="against">against D1</option>
			</select>
		</div>
		<label class={field}
			>Status
			<select value={value.status ?? ''} onchange={(e) => set('status', e.currentTarget.value as SignalFilters['status'])}>
				<option value="">Any status</option>
				{#each ['open', 'pending', 'triggered', 'closed', 'cancelled'] as s (s)}<option value={s}>{s}</option>{/each}
			</select>
		</label>
		<label class={field}
			>Outcome
			<select value={value.outcome ?? ''} onchange={(e) => set('outcome', e.currentTarget.value as SignalFilters['outcome'])}>
				<option value="">Any outcome</option>
				{#each ['tp1', 'tp2', 'tp3', 'tp4', 'partial', 'win', 'breakeven', 'loss'] as o (o)}<option value={o}>{o}</option>{/each}
			</select>
		</label>
		<label class={field}
			>Direction
			<select
				value={value.direction ?? ''}
				onchange={(e) => set('direction', e.currentTarget.value as SignalFilters['direction'])}
			>
				<option value="">Both</option>
				<option value="long">Long</option>
				<option value="short">Short</option>
			</select>
		</label>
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
