<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { Schemas } from '#lib/api/types.ts';
	import { safeNext } from '#lib/auth/next.ts';
	import { loginErrorText, session } from '#lib/auth/session.svelte.ts';
	import TelegramLogin from '#lib/auth/TelegramLogin.svelte';
	import Card from '#lib/ui/Card.svelte';

	const isMock = import.meta.env.PUBLIC_API_MOCK === '1';
	let error = $state<string | null>(null);
	let busy = $state(false);

	async function signIn(data: Schemas['TelegramAuthData']) {
		busy = true;
		error = null;
		try {
			session.me = await unwrap(api.POST('/auth/telegram', { body: data }));
			session.loaded = true;
			await goto(safeNext(page.url.searchParams.get('next')));
		} catch (e) {
			error = loginErrorText(e instanceof ApiError ? e.code : 'network');
		} finally {
			busy = false;
		}
	}

	const asRole = (id: number) =>
		signIn({ id, first_name: 'Mock', auth_date: Math.floor(Date.now() / 1000), hash: 'mock' });
</script>

<svelte:head><title>Sign in · mon-ngepet</title></svelte:head>

<main class="flex min-h-dvh items-center justify-center p-4">
	<Card class="w-full max-w-md">
		<h1 class="font-display text-3xl font-extrabold">mon-ngepet</h1>
		<p class="mt-2 mb-6 text-ink-muted">Sign in with the Telegram account the owner added to the team.</p>
		{#if isMock}
			<div class="flex flex-col gap-3">
				{#each [[1001, 'owner'], [1002, 'operator'], [1003, 'viewer']] as const as [id, role] (id)}
					<button
						type="button"
						disabled={busy}
						class="min-h-12 rounded-base font-medium shadow-extruded transition duration-300 hover:shadow-extruded-hover active:shadow-inset-sm"
						onclick={() => asRole(id)}>Sign in as {role}</button
					>
				{/each}
			</div>
		{:else}
			<TelegramLogin onauth={signIn} />
		{/if}
		{#if error}<p role="alert" class="mt-4 text-fault-ink">{error}</p>{/if}
	</Card>
</main>
