<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { session } from '#lib/auth/session.svelte.ts';
	import ConfigsView from '#lib/configs/ConfigsView.svelte';
</script>

<svelte:head><title>Configs · mon-ngepet</title></svelte:head>

<h1 class="mb-6 text-3xl font-extrabold">Configs</h1>
<ConfigsView
	url={new URL(page.url.href)}
	role={session.me?.role}
	onquery={(q) => goto(`?${new URLSearchParams(q)}`, { replace: true, reset: false })}
/>
