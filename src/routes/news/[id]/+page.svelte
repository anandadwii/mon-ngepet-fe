<script lang="ts">
	import Loading from '#lib/ui/Loading.svelte';
	import { page } from '$app/state';
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { Brief } from '#lib/api/types.ts';
	import { fmtWib } from '#lib/format.ts';
	import { GRADE, renderMarkdown, signed } from '#lib/news/news.ts';
	import Badge from '#lib/ui/Badge.svelte';
	import Card from '#lib/ui/Card.svelte';
	import Icon from '#lib/ui/Icon.svelte';
	import PageHeader from '#lib/ui/PageHeader.svelte';

	const id = $derived(Number(page.params.id));
	let brief = $state<Brief | null>(null);
	let error = $state<string | null>(null);

	$effect(() => {
		const want = id;
		brief = null;
		error = null;
		unwrap(api.GET('/news/briefs/{id}', { params: { path: { id: want } } })).then(
			(b) => want === id && (brief = b),
			(e) => want === id && (error = e instanceof ApiError && e.status === 404 ? 'No such brief.' : "Can't load this brief.")
		);
	});

	const title = $derived(brief ? `${brief.kind.toUpperCase()} brief` : 'Brief');
	const leans = $derived(brief ? Object.entries(brief.leans).sort(([a], [b]) => a.localeCompare(b)) : []);
	const graded = $derived(leans.some(([, l]) => l.hit != null));
	const STEPS = [
		['m1', '+1m'],
		['m5', '+5m'],
		['m10', '+10m'],
		['m30', '+30m'],
		['m60', '+60m']
	] as const;
</script>

<svelte:head><title>{title} · mon-ngepet</title></svelte:head>

{#snippet score(label: string, v: number | null)}
	<div class="rounded-lg px-4 py-3 bg-muted">
		<div class="text-sm font-medium text-muted-foreground">{label}</div>
		<div class="text-lg font-semibold">{v === null ? '—' : `${v}/10`}</div>
	</div>
{/snippet}

<PageHeader {title}>
	{#snippet meta()}
		{#if brief}<p>Release {fmtWib(brief.release_at, 'datetime')}</p>{/if}
	{/snippet}
</PageHeader>

{#if error}
	<p role="alert" class="flex items-start gap-1.5 text-fault">
		<Icon name="alert" class="mt-0.5 size-4" /><span>{error} <a href="/" class="text-primary-ink underline">Back to Live</a></span>
	</p>
{:else if brief}
	<div class="flex flex-col gap-6 md:gap-8">
		<Card title="Brief">
			{#snippet meta()}
				<Badge tone="accent">{brief!.verdict}</Badge>
				<Badge tone="neutral">Path {brief!.path}</Badge>
				<span class="text-sm text-muted-foreground">written {fmtWib(brief!.briefed_at, 'datetime')}</span>
			{/snippet}

			<div class="grid grid-cols-2 gap-4 sm:max-w-md">
				{@render score('Price-bias confidence', brief.confidence)}
				{@render score('Tradeability', brief.tradeability)}
			</div>

			{#if leans.length}
				<section aria-labelledby="leans-title" class="mt-6">
					<h3 id="leans-title" class="mb-3 text-base">Number leans</h3>
					<div class="overflow-x-auto rounded-lg p-4 bg-muted">
						<table class="w-full text-sm">
							<thead class="text-left text-xs text-muted-foreground">
								<tr>
									<th class="pb-2 font-medium">Series</th>
									<th class="pb-2 font-medium">Lean</th>
									<th class="pb-2 text-right font-medium">Sum</th>
									<th class="pb-2 pl-6 font-medium">Anchors</th>
									<th class="pb-2 text-right font-medium">Conf</th>
									{#if graded}
										<th class="pb-2 text-right font-medium">Surprise</th>
										<th class="pb-2 pl-4 text-center font-medium">Hit</th>
									{/if}
								</tr>
							</thead>
							<tbody>
								{#each leans as [series, l] (series)}
									<tr>
										<td class="py-1.5 pr-3 whitespace-nowrap">{series}</td>
										<td class="py-1.5 pr-3 font-medium whitespace-nowrap">{l.label}</td>
										<td class="py-1.5 text-right whitespace-nowrap">{signed(l.sum, 2)}</td>
										<td class="py-1.5 pl-6 whitespace-nowrap text-muted-foreground">{l.anchors}</td>
										<td class="py-1.5 text-right whitespace-nowrap">{l.confidence}/10</td>
										{#if graded}
											<td class="py-1.5 text-right whitespace-nowrap {l.surprise == null ? 'text-muted-foreground' : ''}"
												>{l.surprise == null ? '—' : String(l.surprise).replace(/^-/, '−')}</td
											>
											<td class="py-1.5 pl-4 text-center align-middle">
												{#if l.hit === true}<span class="inline-flex align-middle text-pos" role="img" aria-label="hit"><Icon name="check" /></span>
												{:else if l.hit === false}<span class="inline-flex align-middle text-neg" role="img" aria-label="miss"><Icon name="x" /></span>
												{:else}<span class="text-muted-foreground" aria-label="no call">—</span>{/if}
											</td>
										{/if}
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				</section>
			{/if}

			<div class="md mt-6">{@html renderMarkdown(brief.brief_md)}</div>
		</Card>

		<Card title="Post-mortem">
			{#snippet meta()}
				{#if brief!.grade}
					<Badge tone={GRADE[brief!.grade].tone}>{GRADE[brief!.grade].label}</Badge>
					{#if brief!.graded_at}<span class="text-sm text-muted-foreground">graded {fmtWib(brief!.graded_at, 'datetime')}</span>{/if}
				{/if}
			{/snippet}
			{#if brief.postmortem_md}
				{#if brief.reaction}
					{@const r = brief.reaction}
					<div class="mb-6 rounded-lg p-4 bg-muted">
						<p class="text-sm text-muted-foreground">
							XAU reaction, $ from {r.ref ?? '—'}{r.reversed != null ? ` · ${r.reversed ? 'reversed' : 'no reversal'}` : ''}
						</p>
						<dl class="mt-2 grid grid-cols-3 gap-x-4 gap-y-2 sm:grid-cols-5">
							{#each STEPS as [k, label] (k)}
								<div>
									<dt class="text-xs text-muted-foreground">{label}</dt>
									<dd class="font-semibold">{signed(r[k])}</dd>
								</div>
							{/each}
						</dl>
						{#if r.path_a || r.path_b}
							<dl class="mt-3 grid gap-1 text-sm sm:grid-cols-2">
								<div><dt class="inline text-muted-foreground">Path A:</dt> <dd class="inline">{r.path_a ?? '—'}</dd></div>
								<div><dt class="inline text-muted-foreground">Path B:</dt> <dd class="inline">{r.path_b ?? '—'}</dd></div>
							</dl>
						{/if}
					</div>
				{/if}
				<div class="md">{@html renderMarkdown(brief.postmortem_md)}</div>
			{:else}
				<div class="rounded-lg border border-dashed p-5">
					<p class="font-medium">Not graded yet.</p>
					<p class="mt-1 text-sm text-muted-foreground">The post-mortem lands here about an hour after the release.</p>
				</div>
			{/if}
		</Card>
	</div>
{:else}
	<Loading kind="panel" rows={2} label="Loading the brief" />
{/if}
