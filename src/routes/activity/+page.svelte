<script lang="ts">
	import { session } from '#lib/auth/session.svelte.ts';
	import ActivityView from '#lib/team/ActivityView.svelte';
</script>

<svelte:head><title>Activity · mon-ngepet</title></svelte:head>

<ActivityView role={session.me?.role} />
