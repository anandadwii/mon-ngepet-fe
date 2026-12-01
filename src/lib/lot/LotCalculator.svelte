<script lang="ts">
	import { lotSize, rMultiples, slPipsFrom } from './calc.ts';

	let { entry, sl, tps }: { entry?: number; sl?: number; tps?: (number | null)[] } = $props();

	const KEY = 'lot.inputs';
	type Saved = { balance: number; riskPct: number; contractSize: number };
	function load(): Partial<Saved> {
		try {
			return JSON.parse(localStorage.getItem(KEY) ?? '{}');
		} catch {
			return {};
		}
	}
	const saved = load();
	const id = $props.id();

	let balance = $state<number | null>(saved.balance ?? null);
	let riskPct = $state<number>(saved.riskPct ?? 1);
	let contractSize = $state<number>(saved.contractSize ?? 100);
	// svelte-ignore state_referenced_locally
	let slPips = $state<number | null>(entry != null && sl != null ? slPipsFrom(entry, sl) : null);

	$effect(() => {
		try {
			localStorage.setItem(KEY, JSON.stringify({ balance, riskPct, contractSize }));
		} catch {
			/* storage blocked */
		}
	});

	const rs = $derived(entry != null && sl != null && tps ? rMultiples(entry, sl, tps) : []);
	const result = $derived(
		lotSize({ balance: balance ?? 0, riskPct, slPips: slPips ?? 0, contractSize, rs })
	);
	const usd = (x: number) => `$${x.toFixed(2)}`;
	const field = 'flex flex-col gap-1 text-sm font-medium';
</script>

<div class="grid gap-6 md:grid-cols-2 md:gap-8">
	<form class="grid gap-4" onsubmit={(e) => e.preventDefault()}>
		<label class={field} for="{id}-bal"
			>Balance (USD)
			<input id="{id}-bal" type="number" inputmode="decimal" min="0" step="any" bind:value={balance} />
		</label>
		<label class={field} for="{id}-risk"
			>Risk per trade (%)
			<input id="{id}-risk" type="number" inputmode="decimal" min="0" step="0.1" bind:value={riskPct} />
		</label>
		<label class={field} for="{id}-sl"
			>Stop distance (pips)
			<input id="{id}-sl" type="number" inputmode="decimal" min="0" step="0.1" bind:value={slPips} />
		</label>
		<label class={field} for="{id}-cs"
			>Contract size (oz per lot)
			<input id="{id}-cs" type="number" inputmode="decimal" min="0" step="any" bind:value={contractSize} />
			<span class="font-normal text-ink-muted">Broker-dependent. 1 pip = $0.10 per oz.</span>
		</label>
	</form>

	<div class="flex flex-col gap-4" aria-live="polite">
		{#if 'error' in result}
			<div class="rounded-base p-5 shadow-inset-deep">
				<div class="text-sm font-medium text-ink-muted">Lot size</div>
				<div class="font-display text-3xl font-bold text-ink-muted">–</div>
				<p class="text-sm text-ink-muted">{result.error}</p>
			</div>
		{:else}
			<div class="rounded-base p-5 shadow-inset-deep">
				<div class="text-sm font-medium text-ink-muted">Lot size</div>
				<div class="font-display text-3xl font-bold">{result.lot.toFixed(2)}</div>
				{#if result.lot === 0}
					<p class="text-sm text-ink-muted">Below the 0.01 minimum lot at this risk.</p>
				{/if}
			</div>
			<p class="text-sm">
				Money at risk <strong>{usd(result.riskUsd)}</strong>
				<span class="text-ink-muted">· pip value {usd(result.pipValuePerLot)} per lot</span>
			</p>
			{#if result.ladder.length}
				<ul class="grid gap-2 text-sm">
					{#each result.ladder as l (l.k)}
						<li class="flex justify-between rounded-inner px-4 py-2.5 shadow-inset-sm">
							<span>TP{l.k} · {l.r.toFixed(2)}R</span><span class="font-medium text-teal-ink">+{usd(l.usd)}</span>
						</li>
					{/each}
				</ul>
			{/if}
		{/if}
	</div>
</div>
