<script lang="ts">
	import { page } from '$app/state';
	import { session } from '#lib/auth/session.svelte.ts';
	import SignalDetailView from '#lib/signals/SignalDetailView.svelte';

	const id = $derived(Number(page.params.id));
</script>

<svelte:head><title>Signal #{id} · mon-ngepet</title></svelte:head>

{#key id}
	<SignalDetailView {id} role={session.me?.role} />
{/key}
