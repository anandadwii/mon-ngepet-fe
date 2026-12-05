<script lang="ts">
	import { api, unwrap } from '#lib/api/client.ts';
	import DatePicker from '#lib/ui/DatePicker.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import Select from '#lib/ui/Select.svelte';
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

	const field = 'flex min-w-0 flex-col gap-1.5 text-sm font-medium';
	const MODES = ['safe', 'moderate', 'aggressive'];
	const STATUSES = ['open', 'pending', 'triggered', 'closed', 'cancelled'];
	const OUTCOMES = ['tp1', 'tp2', 'tp3', 'tp4', 'partial', 'win', 'breakeven', 'loss'];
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
			{#if v3}<span class="text-xs text-muted-foreground">v4 only</span>{/if}
		</div>
	</div>
	<div class="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-5">
		<div class={field}>
			<label for="{id}-mode">Mode</label>
			<Select
				id="{id}-mode"
				value={value.mode ?? ''}
				onchange={(v) => set('mode', v as SignalFilters['mode'])}
				options={[{ value: '', label: 'Any mode' }, ...MODES.map((m) => ({ value: m, label: m }))]}
			/>
		</div>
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
				describedby={v3 ? `${id}-engine-r` : undefined}
				value={value.engine ?? ''}
				onchange={(v) => set('engine', v as SignalFilters['engine'])}
				options={[
					{ value: '', label: 'Any engine' },
					{ value: 'smc', label: 'smc' },
					{ value: 'structure', label: 'structure' },
					{ value: 'fib', label: 'fib' }
				]}
			/>
			{#if v3}<span id="{id}-engine-r" class="text-xs font-normal text-muted-foreground">v4 only</span>{/if}
		</div>
		<div class={field}>
			<label for="{id}-review">Review</label>
			<Select
				id="{id}-review"
				disabled={v3}
				value={value.review ?? ''}
				onchange={(v) => set('review', v as SignalFilters['review'])}
				options={[
					{ value: '', label: 'Any review' },
					{ value: 'valid', label: 'valid' },
					{ value: 'invalid', label: 'invalid' },
					{ value: 'none', label: 'not reviewed' }
				]}
			/>
		</div>
		<div class={field}>
			<label for="{id}-d1">D1 bias</label>
			<Select
				id="{id}-d1"
				disabled={v3}
				value={value.d1_bias ?? ''}
				onchange={(v) => set('d1_bias', v as SignalFilters['d1_bias'])}
				options={[
					{ value: '', label: 'Any D1 bias' },
					{ value: 'with', label: 'with D1' },
					{ value: 'against', label: 'against D1' }
				]}
			/>
		</div>
		<div class={field}>
			<label for="{id}-status">Status</label>
			<Select
				id="{id}-status"
				value={value.status ?? ''}
				onchange={(v) => set('status', v as SignalFilters['status'])}
				options={[{ value: '', label: 'Any status' }, ...STATUSES.map((x) => ({ value: x, label: x }))]}
			/>
		</div>
		<div class={field}>
			<label for="{id}-outcome">Outcome</label>
			<Select
				id="{id}-outcome"
				value={value.outcome ?? ''}
				onchange={(v) => set('outcome', v as SignalFilters['outcome'])}
				options={[{ value: '', label: 'Any outcome' }, ...OUTCOMES.map((x) => ({ value: x, label: x }))]}
			/>
		</div>
		<div class={field}>
			<label for="{id}-dir">Direction</label>
			<Select
				id="{id}-dir"
				value={value.direction ?? ''}
				onchange={(v) => set('direction', v as SignalFilters['direction'])}
				options={[
					{ value: '', label: 'Both' },
					{ value: 'long', label: 'Long' },
					{ value: 'short', label: 'Short' }
				]}
			/>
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
