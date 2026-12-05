<script lang="ts">
	import type { Vela } from '@luxalgo/vela';
	import * as Dialog from '#lib/components/ui/dialog/index.ts';
	import Button from '#lib/ui/Button.svelte';
	import { matchIndicator, SKIP_TYPES } from './indicators.ts';

	let { chart }: { chart: Vela | null } = $props();

	let isOpen = $state(false);
	let filter = $state('');
	let all = $state<{ type: string; title: string }[]>([]);

	const shown = $derived(all.filter((i) => matchIndicator(i, filter)));

	async function open() {
		if (!chart) return;
		const list = await chart.availableNativeIndicators();
		all = list
			.filter((i) => i.supported && !SKIP_TYPES.has(i.type))
			.map(({ type, title }) => ({ type, title }))
			.sort((a, b) => a.title.localeCompare(b.title));
		filter = '';
		isOpen = true;
	}

	function pick(type: string) {
		chart?.addNativeIndicator(type);
		isOpen = false;
	}
</script>

<Button disabledReason={chart ? null : 'Chart loading'} onclick={open}>Indicators</Button>

<Dialog.Root bind:open={isOpen}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title class="text-base font-semibold">Indicators</Dialog.Title>
		</Dialog.Header>
		<input
			bind:value={filter}
			type="search"
			placeholder="Search, e.g. RSI"
			aria-label="Search indicators"
			class="w-full"
			onkeydown={(e) => {
				if (e.key === 'Enter' && shown.length) pick(shown[0].type);
			}}
		/>
		<ul class="-mx-2 flex max-h-[min(24rem,60vh)] flex-col overflow-y-auto">
			{#each shown as i (i.type)}
				<li>
					<button
						type="button"
						class="press flex h-9 w-full items-center rounded-md px-2 text-left text-sm hover:bg-muted pointer-coarse:h-11"
						onclick={() => pick(i.type)}>{i.title}</button
					>
				</li>
			{:else}
				<li class="px-2 py-3 text-sm text-muted-foreground">No indicator matches "{filter}".</li>
			{/each}
		</ul>
		<p class="text-xs text-muted-foreground">Settings and removal live on each indicator's row on the chart.</p>
	</Dialog.Content>
</Dialog.Root>
