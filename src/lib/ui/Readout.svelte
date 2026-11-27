<script lang="ts">
	let {
		label,
		value,
		n,
		lowSample = false,
		tone = 'neutral'
	}: {
		label: string;
		value: string;
		n: number;
		lowSample?: boolean;
		tone?: 'pos' | 'neg' | 'neutral';
	} = $props();

	const ink = $derived(
		lowSample ? 'text-ink-muted' : tone === 'pos' ? 'text-teal-ink' : tone === 'neg' ? 'text-loss-ink' : 'text-ink'
	);
</script>

<div class="rounded-base shadow-inset-deep px-4 py-3">
	<div class="text-sm font-medium text-ink-muted">{label}</div>
	<div class="flex items-baseline gap-2">
		<span class="font-display text-lg font-bold {ink}">{value}</span>
		<span class="text-xs font-medium text-ink-muted">n={n}</span>
	</div>
</div>
