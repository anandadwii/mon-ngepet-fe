import { describe, expect, it } from 'vitest';
import { loginErrorText } from '#lib/auth/session.svelte.ts';

describe('loginErrorText', () => {
	it('maps codes to copy', () => {
		expect(loginErrorText('not_allowed')).toBe("This Telegram account isn't on the team. Ask the owner to add you.");
		expect(loginErrorText('login_expired')).toBe('Login expired. Try again.');
		expect(loginErrorText('invalid_login')).toBe("Telegram login couldn't be verified.");
		expect(loginErrorText('rate_limited')).toBe('Too many attempts. Wait a minute.');
		expect(loginErrorText('network')).toBe("Can't reach the server.");
	});
});
