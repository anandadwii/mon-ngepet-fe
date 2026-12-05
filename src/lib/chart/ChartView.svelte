<script lang="ts">
	import { api, unwrap } from '#lib/api/client.ts';
	import type { Mode, Source, Timeframe } from '#lib/api/types.ts';
	import Card from '#lib/ui/Card.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';
	import type { Vela } from '@luxalgo/vela';
	import IndicatorPicker from './IndicatorPicker.svelte';
	import PriceChart from './PriceChart.svelte';
	import { TF_TO_VELA } from './provider.ts';

	let { url, onquery }: { url: URL; onquery: (q: Record<string, string>) => void } = $props();

	const TFS = Object.keys(TF_TO_VELA) as Timeframe[];
	const MODES: Mode[] = ['safe', 'moderate', 'aggressive'];
	const q = $derived(url.searchParams);
	const tf = $derived<Timeframe>(TFS.find((t) => t === q.get('tf')) ?? 'M30');
	const signalId = $derived(q.get('signal') ? Number(q.get('signal')) : undefined);
	const source = $derived<Source>(q.get('source') === 'bot-v3' ? 'bot-v3' : 'bot-v4');
	const mode = $derived<Mode>(MODES.find((m) => m === q.get('mode')) ?? 'moderate');
	const shadow = $derived(source === 'bot-v4' && q.get('shadow') === 'true');
	let chart = $state<Vela | null>(null);

	const go = (patch: Record<string, string | undefined>) => {
		const next: Record<string, string> = {};
		for (const [k, v] of Object.entries({ ...Object.fromEntries(q), ...patch })) if (v) next[k] = v;
		onquery(next);
	};

	// deep link: adopt the signal's own source and mode
	$effect(() => {
		const id = signalId;
		if (id == null) return;
		unwrap(api.GET('/signals/{id}', { params: { path: { id } } }))
			.then((s) => {
				if (s.source !== source || s.mode !== mode)
					go({ source: s.source, mode: s.mode, shadow: s.shadow ? 'true' : undefined });
			})
			.catch(() => {});
	});
</script>

<div class="flex flex-col gap-6 md:gap-8">
	<Card>
		<div class="flex flex-wrap items-center gap-x-6 gap-y-4">
			<Segmented
				label="Timeframe"
				value={tf}
				options={TFS.map((t) => ({ value: t, label: t }))}
				onchange={(v) => go({ tf: v })}
				fill
				nowrap
			/>
			<Segmented
				label="Source"
				value={source}
				options={[
					{ value: 'bot-v4', label: 'bot-v4' },
					{ value: 'bot-v3', label: 'bot-v3' }
				]}
				onchange={(v) => go({ source: v, shadow: undefined, signal: undefined })}
			/>
			<Segmented
				label="Mode"
				value={mode}
				options={MODES.map((m) => ({ value: m, label: m }))}
				onchange={(v) => go({ mode: v, signal: undefined })}
			/>
			<label class="flex min-h-11 items-center gap-2 text-sm font-medium {source === 'bot-v3' ? 'opacity-60' : ''}">
				<input
					type="checkbox"
					class="min-h-0"
					disabled={source === 'bot-v3'}
					checked={shadow}
					onchange={(e) => go({ shadow: e.currentTarget.checked ? 'true' : undefined })}
				/>
				Show shadow
			</label>
			<IndicatorPicker {chart} />
		</div>
	</Card>
	<Card class="!p-3 md:!p-4">
		<PriceChart {tf} {source} {mode} {shadow} focusSignalId={signalId} height={560} tools onready={(c) => (chart = c)} />
		<p class="mt-3 px-1 text-sm text-muted-foreground">Shadow signals are dashed and faded.</p>
	</Card>
</div>
