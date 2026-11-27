<script lang="ts">
	import { session } from '#lib/auth/session.svelte.ts';
	import TeamView from '#lib/team/TeamView.svelte';
</script>

<svelte:head><title>Team · mon-ngepet</title></svelte:head>

<h1 class="mb-6 text-3xl font-extrabold">Team</h1>
<TeamView role={session.me?.role} />
