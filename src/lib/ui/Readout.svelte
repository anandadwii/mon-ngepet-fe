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
		lowSample ? 'text-muted-foreground' : tone === 'pos' ? 'text-pos' : tone === 'neg' ? 'text-neg' : 'text-foreground'
	);
</script>

<div class="rounded-lg bg-muted px-4 py-3">
	<div class="text-xs font-medium text-muted-foreground">{label}</div>
	<div class="mt-1 flex items-baseline gap-2">
		<span class="text-lg font-semibold tracking-tight {ink}">{value}</span>
		<span class="text-xs text-muted-foreground">n={n}</span>
	</div>
</div>
