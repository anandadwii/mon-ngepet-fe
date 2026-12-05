import { afterEach, describe, expect, it, vi } from 'vitest';
import { getThemePref, setThemePref } from './theme';

afterEach(() => {
	vi.restoreAllMocks();
	localStorage.clear();
	delete document.documentElement.dataset.theme;
});

describe('theme', () => {
	it('dark sets data-theme and storage', () => {
		setThemePref('dark');
		expect(document.documentElement.dataset.theme).toBe('dark');
		expect(localStorage.getItem('theme')).toBe('dark');
		expect(getThemePref()).toBe('dark');
	});

	it('system resolves to the OS theme', () => {
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		setThemePref('light');
		setThemePref('system');
		expect(document.documentElement.dataset.theme).toBe('dark');
		expect(localStorage.getItem('theme')).toBe('system');
		vi.unstubAllGlobals();
		expect(getThemePref()).toBe('system');
	});

	it('storage throwing still applies the theme', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('blocked');
		});
		expect(() => setThemePref('light')).not.toThrow();
		expect(document.documentElement.dataset.theme).toBe('light');
	});
});
