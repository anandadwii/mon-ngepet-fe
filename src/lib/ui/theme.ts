export type ThemePref = 'light' | 'dark' | 'system';

export function getThemePref(): ThemePref {
	try {
		const v = localStorage.getItem('theme');
		if (v === 'light' || v === 'dark') return v;
	} catch {
		/* storage blocked */
	}
	return 'system';
}

export function setThemePref(p: ThemePref): void {
	try {
		localStorage.setItem('theme', p);
	} catch {
		/* storage blocked */
	}
	const system = typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
	const apply = () => (document.documentElement.dataset.theme = p === 'system' ? (system ? 'dark' : 'light') : p);
	// crossfade the whole page between themes where supported
	const calm = typeof matchMedia === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
	if (calm && document.startViewTransition) document.startViewTransition(apply);
	else apply();
}
