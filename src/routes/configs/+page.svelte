<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { session } from '#lib/auth/session.svelte.ts';
	import ConfigsView from '#lib/configs/ConfigsView.svelte';
</script>

<svelte:head><title>Configs · mon-ngepet</title></svelte:head>

<ConfigsView
	url={new URL(page.url.href)}
	role={session.me?.role}
	onquery={(q) => goto(`?${new URLSearchParams(q)}`, { replace: true, reset: false })}
/>
