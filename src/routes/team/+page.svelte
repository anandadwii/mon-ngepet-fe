<script lang="ts">
	import PageHeader from '#lib/ui/PageHeader.svelte';
	import { session } from '#lib/auth/session.svelte.ts';
	import TeamView from '#lib/team/TeamView.svelte';
</script>

<svelte:head><title>Team · mon-ngepet</title></svelte:head>

<PageHeader title="Team">
	{#snippet meta()}Telegram accounts that can sign in{/snippet}
</PageHeader>
<TeamView role={session.me?.role} me={session.me?.telegram_id} />
