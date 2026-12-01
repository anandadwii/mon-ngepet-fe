<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { api, ApiError, unwrap } from '#lib/api/client.ts';
	import type { Schemas } from '#lib/api/types.ts';
	import { safeNext } from '#lib/auth/next.ts';
	import { loginErrorText, session } from '#lib/auth/session.svelte.ts';
	import TelegramLogin from '#lib/auth/TelegramLogin.svelte';
	import Button from '#lib/ui/Button.svelte';
	import Segmented from '#lib/ui/Segmented.svelte';

	const isMock = import.meta.env.PUBLIC_API_MOCK === '1';
	const MOCK_IDS = { owner: 1001, operator: 1002, viewer: 1003 } as const;
	let error = $state<string | null>(null);
	let busy = $state(false);
	let mockRole = $state<keyof typeof MOCK_IDS>('owner');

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

	const mockSignIn = () =>
		signIn({ id: MOCK_IDS[mockRole], first_name: 'Mock', auth_date: Math.floor(Date.now() / 1000), hash: 'mock' });
</script>

<svelte:head><title>Sign in · mon-ngepet</title></svelte:head>

<!-- pb > pt lifts the card above true center, where the eye reads it as centered -->
<main class="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 pt-8 pb-24">
	<section
		aria-labelledby="signin-title"
		class="flex w-full max-w-sm flex-col gap-8 rounded-container bg-clay p-8 shadow-extruded"
	>
		<header class="flex flex-col gap-2">
			<span class="font-display text-base font-bold text-ink-muted">mon-ngepet</span>
			<h1 id="signin-title" class="text-2xl leading-tight">Sign in</h1>
			<p class="text-ink-muted">Use the Telegram account the owner added to the team</p>
		</header>

		{#if isMock}
			<div class="flex flex-col gap-4">
				<Segmented
					label="Mock role"
					stretch
					value={mockRole}
					options={Object.keys(MOCK_IDS).map((r) => ({ value: r, label: r }))}
					onchange={(v) => (mockRole = v as keyof typeof MOCK_IDS)}
				/>
				<Button variant="primary" full disabledReason={busy ? 'Signing in…' : null} onclick={mockSignIn}
					>Sign in as {mockRole}</Button
				>
			</div>
		{:else}
			<div class="flex min-h-20 items-center justify-center rounded-base p-4 shadow-inset-deep">
				<TelegramLogin onauth={signIn} />
			</div>
		{/if}

		{#if error}<p role="alert" class="-mt-4 text-sm text-fault-ink">{error}</p>{/if}
	</section>

	<p class="text-center text-sm text-ink-muted">Times in WIB · the web never places an order</p>
</main>
