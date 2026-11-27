<script lang="ts">
	import { page } from '$app/state';
	import type { Me } from '#lib/api/types.ts';
	import { logout } from '#lib/auth/session.svelte.ts';
	import ThemeToggle from './ThemeToggle.svelte';

	let { me }: { me: Me } = $props();
	let more = $state(false);

	const owner = $derived(me.role === 'owner');
	const desk = $derived([
		{ href: '/', label: 'Live' },
		{ href: '/signals', label: 'Signals' },
		{ href: '/performance', label: 'Performance' },
		{ href: '/chart', label: 'Chart' },
		{ href: '/configs', label: 'Configs' },
		{ href: '/tools/lot', label: 'Lot' },
		{ href: '/activity', label: 'Activity' },
		...(owner ? [{ href: '/team', label: 'Team' }] : [])
	]);
	const tabs = [
		{ href: '/', label: 'Live' },
		{ href: '/signals', label: 'Signals' },
		{ href: '/performance', label: 'Performance' },
		{ href: '/chart', label: 'Chart' }
	];
	const sheet = $derived([
		{ href: '/configs', label: 'Configs' },
		{ href: '/tools/lot', label: 'Lot calculator' },
		{ href: '/activity', label: 'Activity' },
		...(owner ? [{ href: '/team', label: 'Team' }] : [])
	]);

	const active = (href: string) =>
		href === '/' ? page.url.pathname === '/' : page.url.pathname.startsWith(href);
	const item = (on: boolean) =>
		`flex min-h-11 items-center whitespace-nowrap rounded-base px-2.5 font-medium transition duration-300 xl:px-3 ${on ? 'text-violet-ink shadow-inset' : 'text-ink'}`;
</script>

<header class="sticky top-0 z-40 hidden bg-clay/95 px-6 py-3 backdrop-blur md:block">
	<nav aria-label="Main" class="mx-auto flex max-w-7xl items-center gap-1 text-sm xl:gap-2 xl:text-base">
		<a href="/" class="mr-2 font-display text-lg font-extrabold whitespace-nowrap xl:mr-4">mon-ngepet</a>
		{#each desk as l (l.href)}
			<a href={l.href} class={item(active(l.href))} aria-current={active(l.href) ? 'page' : undefined}
				>{l.label}</a
			>
		{/each}
		<div class="ml-auto flex items-center gap-3">
			<ThemeToggle />
			<span class="hidden text-sm whitespace-nowrap xl:inline"
				>{me.display_name} <span class="text-ink-muted">· {me.role}</span></span
			>
			<button type="button" class={item(false)} onclick={logout}>Log out</button>
		</div>
	</nav>
</header>

<nav
	aria-label="Main"
	class="fixed inset-x-0 bottom-0 z-40 flex justify-around bg-clay px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-extruded md:hidden"
>
	{#each tabs as l (l.href)}
		<a href={l.href} class="{item(active(l.href))} text-sm" aria-current={active(l.href) ? 'page' : undefined}
			>{l.label}</a
		>
	{/each}
	<button
		type="button"
		class="{item(more)} text-sm"
		aria-expanded={more}
		aria-controls="more-sheet"
		onclick={() => (more = !more)}>More</button
	>
</nav>

{#if more}
	<div
		id="more-sheet"
		class="fixed inset-x-3 bottom-20 z-40 flex flex-col gap-2 rounded-container bg-clay p-5 shadow-extruded md:hidden"
	>
		{#each sheet as l (l.href)}
			<a href={l.href} class={item(active(l.href))} onclick={() => (more = false)}>{l.label}</a>
		{/each}
		<div class="flex items-center justify-between gap-2 pt-2">
			<span class="text-sm">{me.display_name} <span class="text-ink-muted">· {me.role}</span></span>
			<ThemeToggle />
		</div>
		<button type="button" class={item(false)} onclick={logout}>Log out</button>
	</div>
{/if}
