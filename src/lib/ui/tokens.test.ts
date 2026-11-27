import css from '../../app.css?raw';
import { describe, expect, it } from 'vitest';


function block(after: string): Record<string, string> {
	const start = css.indexOf(after);
	if (start < 0) throw new Error(`block not found: ${after}`);
	const open = css.indexOf('{', start + after.length - 1);
	const body = css.slice(open + 1, css.indexOf('}', open));
	const vars: Record<string, string> = {};
	for (const m of body.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) vars[m[1]] = m[2].trim();
	return vars;
}

function lum(hex: string): number {
	const n = parseInt(hex.slice(1), 16);
	const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
		const c = v / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

function contrast(a: string, b: string): number {
	const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
	return (x + 0.05) / (y + 0.05);
}

const light = block(':root {');
const dark = block(':root[data-theme="dark"] {');
const mediaDark = block(':root:not([data-theme="light"]) {');

const TEXT = ['ink', 'ink-muted', 'violet-ink', 'teal-ink', 'loss-ink', 'fault-ink'];

function assertContrast(vars: Record<string, string>) {
	for (const t of TEXT) {
		expect(contrast(vars[t], vars.clay), `${t} on clay`).toBeGreaterThanOrEqual(4.5);
	}
	expect(contrast(vars.violet, vars.clay), 'violet on clay').toBeGreaterThanOrEqual(3);
}

describe('tokens', () => {
	it('light text contrast', () => assertContrast(light));
	it('dark text contrast', () => assertContrast(dark));
	it('media-query dark equals data-theme dark', () => {
		expect(Object.keys(dark).length).toBeGreaterThan(10);
		expect(mediaDark).toEqual(dark);
	});
});
