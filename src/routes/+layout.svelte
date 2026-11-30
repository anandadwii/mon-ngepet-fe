<script lang="ts">
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { setOnUnauthenticated } from '#lib/api/client.ts';
	import { loadMe, session } from '#lib/auth/session.svelte.ts';
	import Nav from '#lib/ui/Nav.svelte';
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
	<main class="mx-auto box-content max-w-7xl px-4 pt-6 pb-28 md:px-6 md:pb-12">
		{@render children()}
	</main>
{:else if !session.loaded}
	<p class="p-6 text-ink-muted">Loading…</p>
{/if}

{#if isMock}<MockPanel />{/if}
