<script lang="ts">
	import type { Vela } from '@luxalgo/vela';
	import Button from '#lib/ui/Button.svelte';
	import { SKIP_TYPES } from './indicators.ts';

	let { chart }: { chart: Vela | null } = $props();

	let dialog: HTMLDialogElement;
	let input = $state<HTMLInputElement>();
	let filter = $state('');
	let all = $state<{ type: string; title: string }[]>([]);

	const shown = $derived(all.filter((i) => i.title.toLowerCase().includes(filter.trim().toLowerCase())));

	async function open() {
		if (!chart) return;
		const list = await chart.availableNativeIndicators();
		all = list
			.filter((i) => i.supported && !SKIP_TYPES.has(i.type))
			.map(({ type, title }) => ({ type, title }))
			.sort((a, b) => a.title.localeCompare(b.title));
		filter = '';
		dialog.showModal();
		input?.focus();
	}

	function pick(type: string) {
		chart?.addNativeIndicator(type);
		dialog.close();
	}
</script>

<Button disabledReason={chart ? null : 'Chart loading'} onclick={open}>Indicators</Button>

<dialog
	bind:this={dialog}
	aria-label="Add indicator"
	class="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-container bg-clay p-6 text-ink shadow-extruded backdrop:bg-black/30"
>
	<div class="mb-4 flex items-center justify-between gap-4">
		<h2 class="text-lg">Indicators</h2>
		<button
			type="button"
			class="min-h-11 rounded-base px-4 text-sm shadow-extruded-sm active:shadow-inset-sm"
			onclick={() => dialog.close()}>Close</button
		>
	</div>
	<input
		bind:this={input}
		bind:value={filter}
		type="search"
		placeholder="Search, e.g. RSI"
		aria-label="Search indicators"
		class="mb-4 min-h-12 w-full rounded-base bg-clay px-4 shadow-inset placeholder:text-ink-muted"
		onkeydown={(e) => {
			if (e.key === 'Enter' && shown.length) pick(shown[0].type);
		}}
	/>
	<ul class="flex max-h-[min(24rem,60vh)] flex-col gap-1 overflow-y-auto rounded-base p-2 shadow-inset-deep">
		{#each shown as i (i.type)}
			<li>
				<button
					type="button"
					class="min-h-11 w-full rounded-base px-3 text-left text-sm hover:shadow-extruded-sm active:shadow-inset-sm"
					onclick={() => pick(i.type)}>{i.title}</button
				>
			</li>
		{:else}
			<li class="px-3 py-3 text-sm text-ink-muted">No indicator matches "{filter}".</li>
		{/each}
	</ul>
	<p class="mt-3 text-xs text-ink-muted">Settings and removal live on each indicator's row on the chart.</p>
</dialog>
