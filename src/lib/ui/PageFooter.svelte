<script lang="ts">
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import { afterNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.ts';

	// Detail pages and where "back" leads when there is no in-app history (deep link, new tab).
	const PARENTS: [RegExp, { href: string; label: string; here: (id: string) => string }][] = [
		[/^\/signals\/([^/]+)$/, { href: '/signals', label: 'Signals', here: (id) => `Signal #${id}` }],
		[/^\/news\/([^/]+)$/, { href: '/', label: 'Live', here: () => 'Release brief' }]
	];
	const match = $derived(
		PARENTS.map(([re, p]) => [page.url.pathname.match(re), p] as const).find(([m]) => m)
	);
	const parent = $derived(match?.[1]);
	const here = $derived(match ? match[1].here(match[0]![1]) : '');

	// history.back() keeps the list's filters and scroll; only safe when we arrived in-app
	let inApp = $state(false);
	afterNavigate(({ from }) => (inApp = from != null));

	function back() {
		if (inApp) history.back();
		else if (parent) goto(parent.href);
	}
</script>

<!-- extra room on detail pages so the floating dock never covers the last content -->
<footer class="mx-auto max-w-7xl px-4 md:px-8 {parent ? 'pb-44 md:pb-28' : 'pb-24 md:pb-10'}">
	<p class="border-t pt-5 text-xs text-muted-foreground">Times in WIB · the web never places an order</p>
</footer>

{#if parent}
	<!-- floating dock pinned to the content column: above the phone tabs, beside the desk sidebar.
	     Translucent on purpose: the page visibly scrolls beneath it. -->
	<div
		class="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-linear-to-t from-background from-45% to-transparent pt-10 pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-5 md:pl-60"
	>
		<div class="mx-auto max-w-7xl px-3 md:px-8">
			<nav
				aria-label="Page"
				class="pointer-events-auto flex animate-in items-center justify-between gap-3 rounded-xl border bg-card/90 p-1.5 pr-4 shadow-[0_12px_32px_-8px_rgb(15_23_42/0.22),0_3px_8px_-2px_rgb(15_23_42/0.1)] backdrop-blur-md duration-300 fade-in slide-in-from-bottom-3 dark:bg-popover/90 dark:shadow-[0_12px_32px_-6px_rgb(0_0_0/0.6),0_3px_8px_rgb(0_0_0/0.35)]"
			>
				<Button variant="ghost" onclick={back} class="h-10 rounded-lg px-3">
					<ArrowLeft class="size-4" aria-hidden="true" />Back to {parent.label}
				</Button>
				<span class="truncate text-sm text-muted-foreground">{here}</span>
			</nav>
		</div>
	</div>
{/if}
