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
	const root = document.documentElement;
	if (p === 'system') delete root.dataset.theme;
	else root.dataset.theme = p;
}
