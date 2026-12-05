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

/** oklch(L C H) → linear-light relative luminance (WCAG). */
function lum(v: string): number {
	const m = v.match(/oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)/);
	if (!m) throw new Error(`not an opaque oklch(): ${v}`);
	const [L, C, H] = m.slice(1).map(Number);
	const a = C * Math.cos((H * Math.PI) / 180);
	const b = C * Math.sin((H * Math.PI) / 180);
	const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const mm = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
	const clamp = (x: number) => Math.min(1, Math.max(0, x));
	const r = clamp(4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * s);
	const g = clamp(-1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * s);
	const bl = clamp(-0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * s);
	return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

function contrast(x: string, y: string): number {
	const [p, q] = [lum(x), lum(y)].sort((i, j) => j - i);
	return (p + 0.05) / (q + 0.05);
}

const light = block(':root {');
const dark = block(":root[data-theme='dark'] {");

const TEXT = ['foreground', 'muted-foreground', 'primary-ink', 'pos', 'neg', 'fault'];
const SURFACES = ['background', 'card', 'muted', 'sidebar'];

function assertContrast(vars: Record<string, string>) {
	for (const bg of SURFACES)
		for (const t of TEXT) expect(contrast(vars[t], vars[bg]), `${t} on ${bg}`).toBeGreaterThanOrEqual(4.5);
	expect(contrast(vars['primary-foreground'], vars.primary), 'label on primary').toBeGreaterThanOrEqual(4.5);
	expect(contrast(vars['accent-foreground'], vars.accent), 'active nav').toBeGreaterThanOrEqual(4.5);
	expect(contrast(vars.ring, vars.background), 'focus ring').toBeGreaterThanOrEqual(3);
}

describe('tokens', () => {
	it('light text contrast', () => assertContrast(light));
	it('dark text contrast', () => assertContrast(dark));
	it('dark overrides every light colour token', () => {
		const colours = Object.keys(light).filter((k) => k !== 'radius' && k !== 'destructive');
		for (const k of colours) expect(dark[k], k).toBeDefined();
	});
});
