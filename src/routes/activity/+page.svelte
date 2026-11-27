<script lang="ts">
	import { session } from '#lib/auth/session.svelte.ts';
	import ActivityView from '#lib/team/ActivityView.svelte';
</script>

<svelte:head><title>Activity · mon-ngepet</title></svelte:head>

<h1 class="mb-6 text-3xl font-extrabold">Activity</h1>
<ActivityView role={session.me?.role} />
