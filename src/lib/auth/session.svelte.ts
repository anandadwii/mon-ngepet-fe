import { goto } from '$app/navigation';
import { api, ApiError, unwrap } from '#lib/api/client.ts';
import type { ErrorCode, Me } from '#lib/api/types.ts';

export const session = $state<{ me: Me | null; loaded: boolean }>({ me: null, loaded: false });

export async function loadMe(): Promise<void> {
	try {
		session.me = await unwrap(api.GET('/me'));
	} catch (e) {
		if (!(e instanceof ApiError) || e.status !== 401) throw e;
		session.me = null;
	} finally {
		session.loaded = true;
	}
}

export async function logout(): Promise<void> {
	try {
		await unwrap(api.POST('/auth/logout'));
	} catch {
		/* already signed out */
	}
	session.me = null;
	await goto('/login');
}

export function loginErrorText(code: ErrorCode | 'network'): string {
	switch (code) {
		case 'not_allowed':
			return "This Telegram account isn't on the team. Ask the owner to add you.";
		case 'login_expired':
			return 'Login expired. Try again.';
		case 'invalid_login':
			return "Telegram login couldn't be verified.";
		case 'rate_limited':
			return 'Too many attempts. Wait a minute.';
		case 'network':
			return "Can't reach the server.";
		default:
			return 'Sign-in failed. Try again.';
	}
}
