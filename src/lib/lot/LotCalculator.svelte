<script lang="ts">
	import { api, unwrap } from '#lib/api/client.ts';
	import Icon from '#lib/ui/Icon.svelte';
	import Select from '#lib/ui/Select.svelte';
	import { LEVERAGES, lotSize, rMultiples, slPipsFrom } from './calc.ts';

	let { entry, sl, tps }: { entry?: number; sl?: number; tps?: (number | null)[] } = $props();

	const KEY = 'lot.inputs';
	type Saved = { balance: number; riskPct: number; contractSize: number; leverage: string };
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
	let leverage = $state<string>(saved.leverage ?? '100');
	// svelte-ignore state_referenced_locally
	let slPips = $state<number | null>(entry != null && sl != null ? slPipsFrom(entry, sl) : null);
	// svelte-ignore state_referenced_locally
	let price = $state<number | null>(entry ?? null);
	// svelte-ignore state_referenced_locally
	let priceSource = $state<'entry' | 'latest' | 'manual' | null>(entry != null ? 'entry' : null);

	// no signal entry: start from the latest XAUUSD close so margin reflects today's price
	$effect(() => {
		if (entry != null) return;
		unwrap(api.GET('/market/bars', { params: { query: { tf: 'M1', limit: 1 } } }))
			.then((b) => {
				const last = (b.forming ?? b.bars.at(-1))?.[4];
				if (last != null && price == null) {
					price = Math.round(last * 100) / 100;
					priceSource = 'latest';
				}
			})
			.catch(() => {});
	});

	$effect(() => {
		try {
			localStorage.setItem(KEY, JSON.stringify({ balance, riskPct, contractSize, leverage }));
		} catch {
			/* storage blocked */
		}
	});

	const rs = $derived(entry != null && sl != null && tps ? rMultiples(entry, sl, tps) : []);
	const lev = $derived(leverage === 'none' ? undefined : Number(leverage));
	const result = $derived(
		lotSize({
			balance: balance ?? 0,
			riskPct,
			slPips: slPips ?? 0,
			contractSize,
			rs,
			leverage: lev,
			price: price ?? undefined
		})
	);
	const usd = (x: number) => `$${x.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
	const field = 'flex flex-col gap-1.5 text-sm font-medium';
	const hint = 'font-normal text-muted-foreground';
	const LEV_OPTIONS = [
		...LEVERAGES.map((n) => ({ value: String(n), label: `1:${n}` })),
		{ value: 'none', label: 'Not set (skip margin)' }
	];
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
		<div class="grid gap-4 sm:grid-cols-2">
			<div class={field}>
				<label for="{id}-lev">Leverage</label>
				<Select id="{id}-lev" value={leverage} onchange={(v) => (leverage = v)} options={LEV_OPTIONS} />
			</div>
			<label class={field} for="{id}-px"
				>Price (USD/oz)
				<input
					id="{id}-px"
					type="number"
					inputmode="decimal"
					min="0"
					step="0.01"
					bind:value={price}
					oninput={() => (priceSource = 'manual')}
					aria-describedby="{id}-px-src"
				/>
				<span id="{id}-px-src" class={hint}
					>{priceSource === 'entry'
						? 'Signal entry'
						: priceSource === 'latest'
							? 'Latest XAUUSD close'
							: priceSource === 'manual'
								? 'Entered by you'
								: 'Needed for margin'}</span
				>
			</label>
		</div>
		<label class={field} for="{id}-cs"
			>Contract size (oz per lot)
			<input id="{id}-cs" type="number" inputmode="decimal" min="0" step="any" bind:value={contractSize} />
			<span class={hint}>Broker-dependent. 1 pip = $0.10 per oz.</span>
		</label>
	</form>

	<div class="flex flex-col gap-4" aria-live="polite">
		{#if 'error' in result}
			<div class="rounded-lg bg-muted p-5">
				<div class="text-sm font-medium text-muted-foreground">Lot size</div>
				<div class="mt-1 text-3xl font-semibold text-muted-foreground">–</div>
				<p class="mt-1 text-sm text-muted-foreground">{result.error}</p>
			</div>
		{:else}
			<div class="rounded-lg bg-muted p-5">
				<div class="text-sm font-medium text-muted-foreground">Lot size</div>
				<div class="mt-1 text-3xl font-semibold tracking-tight">{result.lot.toFixed(2)}</div>
				{#if result.lot === 0}
					<p class="mt-1 text-sm text-muted-foreground">
						{result.margin?.capped ? 'Not enough margin for 0.01 lot at this leverage.' : 'Below the 0.01 minimum lot at this risk.'}
					</p>
				{/if}
			</div>

			{#if result.margin?.capped}
				<p class="flex items-start gap-2 rounded-lg bg-accent px-4 py-3 text-sm text-accent-foreground">
					<Icon name="alert" class="mt-0.5 size-4" />
					<span>
						Capped by margin. Risk asks for <strong>{result.margin.riskLot.toFixed(2)}</strong> lots; 1:{lev} at
						{usd(price ?? 0)} covers {result.margin.maxLot.toFixed(2)}. Actual risk is {usd(result.riskUsd)}.
					</span>
				</p>
			{/if}

			<dl class="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
				<dt class="text-muted-foreground">Money at risk</dt>
				<dd class="text-right font-medium">{usd(result.riskUsd)}</dd>
				<dt class="text-muted-foreground">Pip value</dt>
				<dd class="text-right">{usd(result.pipValuePerLot)} per lot</dd>
				{#if result.margin}
					<dt class="text-muted-foreground">Margin used</dt>
					<dd class="text-right">
						<span class="font-medium">{usd(result.margin.used)}</span>
						<span class="text-muted-foreground">· {result.margin.usedPct.toFixed(1)}% of balance</span>
					</dd>
					<dt class="text-muted-foreground">Max lot at 1:{lev}</dt>
					<dd class="text-right">{result.margin.maxLot.toFixed(2)}</dd>
				{:else if lev}
					<dt class="text-muted-foreground">Margin</dt>
					<dd class="text-right text-muted-foreground">Enter a price</dd>
				{/if}
			</dl>
			{#if result.margin}
				<p class="text-xs text-muted-foreground">Margin counts the whole balance as free; your broker's stop-out level sits below it.</p>
			{/if}

			{#if result.ladder.length}
				<ul class="grid gap-2 text-sm">
					{#each result.ladder as l (l.k)}
						<li class="flex justify-between rounded-md border px-4 py-2.5">
							<span>TP{l.k} · {l.r.toFixed(2)}R</span><span class="font-medium text-pos">+{usd(l.usd)}</span>
						</li>
					{/each}
				</ul>
			{/if}
		{/if}
	</div>
</div>
