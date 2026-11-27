<script lang="ts">
	import type { Schemas } from '#lib/api/types.ts';

	let { onauth }: { onauth: (data: Schemas['TelegramAuthData']) => void } = $props();
	let el: HTMLDivElement;

	$effect(() => {
		const w = window as unknown as { onTelegramAuth?: (d: Schemas['TelegramAuthData']) => void };
		w.onTelegramAuth = (d) => onauth(d);
		const s = document.createElement('script');
		s.src = 'https://telegram.org/js/telegram-widget.js?22';
		s.async = true;
		s.dataset.telegramLogin = import.meta.env.PUBLIC_TELEGRAM_BOT_USERNAME ?? '';
		s.dataset.size = 'large';
		s.dataset.radius = '16';
		s.dataset.requestAccess = 'write';
		s.dataset.onauth = 'onTelegramAuth(user)';
		el.appendChild(s);
		return () => {
			el.replaceChildren();
			delete w.onTelegramAuth;
		};
	});
</script>

<div bind:this={el} class="min-h-12"></div>
