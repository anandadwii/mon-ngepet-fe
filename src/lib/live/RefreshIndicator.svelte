<script lang="ts">
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import { Button } from '#lib/components/ui/button/index.ts';

	let {
		now,
		nextAt,
		every,
		syncing,
		announce,
		onrefresh
	}: {
		now: number;
		nextAt: number;
		every: number;
		syncing: boolean;
		/** Read out once per refresh (e.g. "Updated · 2 changes"); the countdown itself stays silent. */
		announce: string;
		onrefresh: () => void;
	} = $props();

	const left = $derived(Math.max(0, Math.ceil((nextAt - now) / 1000)));
	// ring empties as the next update approaches
	const R = 8;
	const C = 2 * Math.PI * R;
	const frac = $derived(syncing ? 0 : Math.min(1, Math.max(0, (nextAt - now) / every)));
</script>

<div class="flex items-center gap-3">
	<span class="inline-flex items-center gap-2 text-sm text-muted-foreground tabular-nums">
		<svg viewBox="0 0 20 20" class="size-5 -rotate-90" aria-hidden="true">
			<circle cx="10" cy="10" r={R} fill="none" stroke="var(--border)" stroke-width="2" />
			<circle
				cx="10"
				cy="10"
				r={R}
				fill="none"
				stroke="var(--primary-ink)"
				stroke-width="2"
				stroke-linecap="round"
				stroke-dasharray={C}
				stroke-dashoffset={C * (1 - frac)}
				class="transition-[stroke-dashoffset] duration-1000 ease-linear {syncing ? 'opacity-0' : ''}"
			/>
		</svg>
		<span class="min-w-[9.5ch]">{syncing ? 'Updating…' : `Next in ${left}s`}</span>
	</span>
	<Button variant="outline" size="sm" onclick={onrefresh} disabled={syncing}>
		<RefreshCw class="size-4 {syncing ? 'animate-spin' : ''}" aria-hidden="true" />Refresh
	</Button>
	<span class="sr-only" aria-live="polite">{announce}</span>
</div>
