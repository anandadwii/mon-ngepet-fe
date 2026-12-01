import { describe, expect, it } from 'vitest';
import type { Signal } from '#lib/api/types.ts';
import { buildFixtures } from '#lib/mocks/fixtures.ts';
import { OVERLAY, overlaysFor, visibleRangeFor } from './overlays.ts';

const base = buildFixtures(42).signals[0] as Signal;
const sig = (p: Partial<Signal>): Signal => ({
	...base,
	source: 'bot-v4',
	shadow: false,
	direction: 'short',
	entry: 4096,
	sl: 4101,
	tp1: 4091,
	tp2: 4086,
	tp3: 4081,
	tp4: null,
	created_at: '2026-11-27T10:00:00Z',
	triggered_at: '2026-11-27T10:10:00Z',
	closed_at: null,
	status: 'triggered',
	outcome: null,
	r_net: null,
	exit_price: null,
	...p
});
const NOW = Date.parse('2026-11-27T13:00:00Z');

describe('overlaysFor', () => {
	it('closed winner: position, TP lines, result label, teal', () => {
		const o = overlaysFor(
			sig({ status: 'closed', outcome: 'tp2', r_net: 1.21, closed_at: '2026-11-27T12:00:00Z', exit_price: 4091 }),
			NOW
		);
		expect(o.filter((d) => d.type === 'position')).toHaveLength(1);
		const lines = o.filter((d) => d.type === 'trendline');
		expect(lines.map((l) => l.anchors[0].price)).toEqual([4086, 4081]);
		expect(o.find((d) => d.text?.value === 'tp2 · +1.21R')).toBeTruthy();
		expect(o.find((d) => d.type === 'position')!.style.lineColor).toBe(OVERLAY.pos);
		expect(o.find((d) => d.type === 'position')!.anchors[1].time).toBe(Date.parse('2026-11-27T12:00:00Z'));
	});

	it('open signal runs to now in violet', () => {
		const o = overlaysFor(sig({}), NOW);
		const box = o.find((d) => d.type === 'position')!;
		expect(box.anchors[1].time).toBe(NOW);
		expect(box.style.lineColor).toBe(OVERLAY.open);
		expect(o.find((d) => d.text?.value === 'Filled')).toBeTruthy();
	});

	it('shadow is dashed', () => {
		const o = overlaysFor(sig({ shadow: true }), NOW);
		expect(o.every((d) => d.style.lineStyle === 'dashed')).toBe(true);
	});
	it('a signal with tp1 is one position: entry, sl, tp1', () => {
		const o = overlaysFor(sig({}), NOW);
		const p = o.filter((x) => x.type === 'position');
		expect(p).toHaveLength(1);
		expect(p[0].anchors.map((a) => a.price)).toEqual([4096, 4101, 4091]);
		expect(p[0].anchors.map((a) => a.time)).toEqual([Date.parse('2026-11-27T10:00:00Z'), NOW, NOW]);
		expect(p[0].position).toMatchObject({ showLossSize: false, showPrices: true, profitColor: OVERLAY.pos, lossColor: OVERLAY.neg });
		expect(o.some((x) => x.type === 'box')).toBe(false);
	});

	it('shadow position fades its zone colours', () => {
		const p = overlaysFor(sig({ shadow: true }), NOW).find((x) => x.type === 'position')!;
		expect(p.position!.profitColor).toMatch(/^rgba\(.*0\.4\)$/);
	});

	it('without tp1 keeps the SL box', () => {
		const o = overlaysFor(sig({ tp1: null }), NOW);
		expect(o.map((x) => x.type)).toContain('box');
		expect(o.some((x) => x.type === 'position')).toBe(false);
	});
});

describe('visibleRangeFor', () => {
	it('pads two hours each side', () => {
		expect(visibleRangeFor(sig({ closed_at: '2026-11-27T12:00:00Z', status: 'closed' }), NOW)).toEqual({
			from: Date.parse('2026-11-27T08:00:00Z'),
			to: Date.parse('2026-11-27T14:00:00Z')
		});
	});
});
