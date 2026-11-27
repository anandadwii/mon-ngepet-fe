<script lang="ts">
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { Signal } from '#lib/api/types.ts';
	import Button from '#lib/ui/Button.svelte';
	import Card from '#lib/ui/Card.svelte';
	import ShadowBanner from '#lib/ui/ShadowBanner.svelte';
	import { downloadCsv } from './csv.ts';
	import { filtersFromUrl, filtersToQuery, type SignalFilters } from './filters.ts';
	import Filters from './SignalFilters.svelte';
	import SignalTable from './SignalTable.svelte';

	let { url, onquery }: { url: URL; onquery: (q: Record<string, string>) => void } = $props();

	const filters = $derived(filtersFromUrl(url));
	let rows = $state<Signal[]>([]);
	let cursor = $state<string | null>(null);
	let loading = $state(false);
	let error = $state<string | null>(null);
	let exportError = $state<string | null>(null);
	let exporting = $state(false);

	async function fetchPage(f: SignalFilters, after: string | null) {
		const query = { ...filtersToQuery(f), limit: 50, ...(after ? { cursor: after } : {}) };
		return unwrap(api.GET('/signals', { params: { query: query as never } }));
	}

	$effect(() => {
		const f = filters;
		let stale = false;
		loading = true;
		error = null;
		exportError = null;
		fetchPage(f, null)
			.then((p) => {
				if (stale) return;
				rows = p.items;
				cursor = p.next_cursor;
			})
			.catch((e) => !stale && (error = e instanceof ApiError ? e.message : 'Failed to load'))
			.finally(() => !stale && (loading = false));
		return () => (stale = true);
	});

	async function more() {
		loading = true;
		try {
			const p = await fetchPage(filters, cursor);
			rows = [...rows, ...p.items];
			cursor = p.next_cursor;
		} catch (e) {
			error = e instanceof ApiError ? e.message : 'Failed to load';
		} finally {
			loading = false;
		}
	}

	async function exportCsv() {
		exporting = true;
		exportError = null;
		try {
			await downloadCsv(filters);
		} catch (e) {
			exportError = e instanceof ApiError ? e.message : 'Export failed';
		} finally {
			exporting = false;
		}
	}
</script>

<div class="flex flex-col gap-6">
	<Card>
		<Filters value={filters} onchange={(f) => onquery(filtersToQuery(f))} />
	</Card>

	{#if filters.shadow}<ShadowBanner />{/if}

	<Card>
		<div class="mb-4 flex flex-wrap items-center justify-between gap-4">
			<h2 class="text-xl">{filters.source}{filters.mode ? ` · ${filters.mode}` : ''}</h2>
			<div class="flex flex-col items-end gap-1">
				<Button onclick={exportCsv} disabledReason={exporting ? 'Preparing CSV…' : null}>Export CSV</Button>
				{#if exportError}<p role="alert" class="text-sm">{exportError}</p>{/if}
			</div>
		</div>
		{#if error}
			<p role="alert" class="text-fault-ink">{error}</p>
		{:else if rows.length === 0 && !loading}
			<p class="text-ink-muted">No signals match these filters.</p>
		{:else}
			<SignalTable {rows} />
		{/if}
		{#if cursor}
			<div class="mt-6 flex justify-center">
				<Button onclick={more} disabledReason={loading ? 'Loading…' : null}>Load more</Button>
			</div>
		{/if}
	</Card>
</div>
