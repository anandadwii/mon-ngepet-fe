<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { goto, onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { setOnUnauthenticated } from '#lib/api/client.ts';
	import { loadMe, session } from '#lib/auth/session.svelte.ts';
	import Nav from '#lib/ui/Nav.svelte';
	import PageFooter from '#lib/ui/PageFooter.svelte';
	import { Skeleton } from '#lib/components/ui/skeleton/index.ts';
	import MockPanel from '#lib/mocks/MockPanel.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
	const isMock = import.meta.env.PUBLIC_API_MOCK === '1';
	const onLogin = $derived(page.url.pathname === '/login');

	function toLogin() {
		if (page.url.pathname === '/login') return;
		session.me = null;
		goto('/login?next=' + encodeURIComponent(page.url.pathname + page.url.search));
	}

	setOnUnauthenticated(toLogin);

	// A press on anything disabled answers with a small shake instead of silence. pointerdown,
	// because disabled buttons never get a click.
	$effect(() => {
		const nope = (e: PointerEvent) => {
			const el = (e.target as Element | null)?.closest<HTMLElement>(
				'button:disabled, [aria-disabled="true"], [role="option"][data-disabled]'
			);
			if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
			el.classList.remove('nope');
			void el.offsetWidth; // restart the animation on repeat presses
			el.classList.add('nope');
			el.addEventListener('animationend', () => el.classList.remove('nope'), { once: true });
		};
		document.addEventListener('pointerdown', nope);
		return () => document.removeEventListener('pointerdown', nope);
	});

	// Crossfade between routes where the browser supports it; instant otherwise.
	onNavigate((nav) => {
		if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await nav.complete;
			});
		});
	});

	$effect(() => {
		loadMe().then(() => {
			if (!session.me) toLogin();
		});
	});
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>mon-ngepet</title>
</svelte:head>

{#if onLogin}
	{@render children()}
{:else if session.me}
	<Nav me={session.me} />
	<div class="md:pl-60">
		<main class="mx-auto max-w-7xl px-4 pt-5 pb-8 md:px-8 md:pt-8 md:pb-10">
			{@render children()}
		</main>
		<PageFooter />
	</div>
{:else if !session.loaded}
	<div class="mx-auto flex max-w-7xl flex-col gap-4 p-4 md:p-8" aria-busy="true">
		<span class="sr-only">Loading</span>
		<Skeleton class="h-8 w-48" />
		<Skeleton class="h-40 w-full rounded-xl" />
		<Skeleton class="h-64 w-full rounded-xl" />
	</div>
{/if}

{#if isMock}<MockPanel />{/if}
