<script lang="ts">
	import type { Component } from 'svelte';
	import { page } from '$app/state';
	import Calculator from '@lucide/svelte/icons/calculator';
	import ChartCandlestick from '@lucide/svelte/icons/chart-candlestick';
	import ChartColumn from '@lucide/svelte/icons/chart-column';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import ListFilter from '@lucide/svelte/icons/list-filter';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Radio from '@lucide/svelte/icons/radio';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal';
	import Users from '@lucide/svelte/icons/users';
	import * as Sheet from '#lib/components/ui/sheet/index.ts';
	import type { Me } from '#lib/api/types.ts';
	import { logout } from '#lib/auth/session.svelte.ts';
	import ThemeToggle from './ThemeToggle.svelte';

	let { me }: { me: Me } = $props();
	let more = $state(false);

	type Item = { href: string; label: string; icon: Component };
	const owner = $derived(me.role === 'owner');
	const main: Item[] = [
		{ href: '/', label: 'Live', icon: Radio },
		{ href: '/signals', label: 'Signals', icon: ListFilter },
		{ href: '/performance', label: 'Performance', icon: ChartColumn },
		{ href: '/chart', label: 'Chart', icon: ChartCandlestick }
	];
	const manage = $derived<Item[]>([
		{ href: '/configs', label: 'Configs', icon: SlidersHorizontal },
		{ href: '/tools/lot', label: 'Lot calculator', icon: Calculator },
		{ href: '/activity', label: 'Activity', icon: ScrollText },
		...(owner ? [{ href: '/team', label: 'Team', icon: Users }] : [])
	]);

	const active = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	const link = (on: boolean) =>
		`press flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium transition-colors pointer-coarse:h-11 ${
			on ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground'
		}`;
	const tab = (on: boolean) =>
		`press flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-[0.6875rem] font-medium ${
			on ? 'text-primary-ink' : 'text-muted-foreground'
		}`;
</script>

{#snippet links(items: Item[], onpick?: () => void)}
	<ul class="flex flex-col gap-0.5">
		{#each items as l (l.href)}
			<li>
				<a
					href={l.href}
					class={link(active(l.href))}
					aria-current={active(l.href) ? 'page' : undefined}
					onclick={onpick}
				>
					<l.icon class="size-4 shrink-0" aria-hidden="true" />{l.label}
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

{#snippet account()}
	<div class="flex flex-col gap-3">
		<div class="min-w-0 text-sm">
			<div class="truncate font-medium">{me.display_name}</div>
			<div class="text-xs text-muted-foreground capitalize">{me.role}</div>
		</div>
		<ThemeToggle />
		<button type="button" class={link(false)} onclick={logout}>
			<LogOut class="size-4" aria-hidden="true" />Log out
		</button>
	</div>
{/snippet}

<!-- desk: fixed sidebar -->
<aside data-nav class="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-sidebar md:flex">
	<a href="/" class="flex h-14 items-center gap-2 px-5 text-[0.9375rem] font-semibold tracking-tight">
		<span class="size-2 rounded-full bg-primary" aria-hidden="true"></span>mon-ngepet
	</a>
	<nav aria-label="Main" class="flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-2">
		{@render links(main)}
		<div class="flex flex-col gap-1.5">
			<div class="px-2.5 text-xs font-medium text-muted-foreground">Manage</div>
			{@render links(manage)}
		</div>
	</nav>
	<div class="border-t p-4">{@render account()}</div>
</aside>

<!-- phone: bottom tabs, the rest in a sheet -->
<nav
	data-tabs
	aria-label="Main"
	class="fixed inset-x-0 bottom-0 z-30 flex gap-1 border-t bg-card px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] md:hidden"
>
	{#each main as l (l.href)}
		<a href={l.href} class={tab(active(l.href))} aria-current={active(l.href) ? 'page' : undefined}>
			<l.icon class="size-5" aria-hidden="true" />{l.label}
		</a>
	{/each}
	<Sheet.Root bind:open={more}>
		<Sheet.Trigger class={tab(manage.some((l) => active(l.href)))}>
			<Ellipsis class="size-5" aria-hidden="true" />More
		</Sheet.Trigger>
		<Sheet.Content side="bottom" class="rounded-t-xl px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
			<Sheet.Header class="p-0">
				<Sheet.Title class="text-base">More</Sheet.Title>
			</Sheet.Header>
			{@render links(manage, () => (more = false))}
			<div class="border-t pt-4">{@render account()}</div>
		</Sheet.Content>
	</Sheet.Root>
</nav>
