// Signal overlays for the Vela price chart. Canvas needs concrete colours, so these are
// mid-tone token values readable on both the light and the dark clay.
import type { LineStyle, SerializedDrawing } from '@luxalgo/vela';
import type { Signal } from '#lib/api/types.ts';
import { signedR } from '#lib/format.ts';

export const OVERLAY = {
	pos: '#38B2AC', // teal
	neg: '#C2554E', // brick, lifted for the dark surface
	open: '#6C63FF', // violet
	cancelled: '#8A93A3' // ink-muted
} as const;

export type Overlay = {
	type: 'position' | 'box' | 'trendline' | 'text';
	anchors: { time: number; price: number }[];
	style: { lineColor: string; lineWidth: number; lineStyle: LineStyle; fillColor?: string; fillOpacity?: number };
	text?: { value: string };
	// Vela's Long/Short Position settings; risk sizing hidden: the web never trades
	position?: { showLossSize: false; showPrices: true; profitColor: string; lossColor: string };
};

function rgba(hex: string, a: number): string {
	const n = parseInt(hex.slice(1), 16);
	return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

function colour(s: Signal): string {
	if (s.status === 'cancelled') return OVERLAY.cancelled;
	if (s.status !== 'closed') return OVERLAY.open;
	return (s.r_net ?? 0) > 0 ? OVERLAY.pos : (s.r_net ?? 0) < 0 ? OVERLAY.neg : OVERLAY.cancelled;
}

export function overlaysFor(s: Signal, nowMs: number): Overlay[] {
	const start = Date.parse(s.created_at);
	const end = s.closed_at ? Date.parse(s.closed_at) : nowMs;
	const c = colour(s);
	const lineStyle: LineStyle = s.shadow ? 'dashed' : 'solid';
	const fade = s.shadow ? 0.4 : 1;
	const style = (fill?: string) => ({
		lineColor: c,
		lineWidth: 1,
		lineStyle,
		// alpha in the colour itself: the renderer paints fillColor as given
		...(fill ? { fillColor: rgba(fill, 0.16 * fade) } : {})
	});
	const zone = (hex: string) => (s.shadow ? rgba(hex, fade) : hex);
	const out: Overlay[] =
		s.tp1 != null
			? [
					{
						type: 'position',
						anchors: [
							{ time: start, price: s.entry },
							{ time: end, price: s.sl },
							{ time: end, price: s.tp1 }
						],
						style: style(),
						position: { showLossSize: false, showPrices: true, profitColor: zone(OVERLAY.pos), lossColor: zone(OVERLAY.neg) }
					}
				]
			: [{ type: 'box', anchors: [{ time: start, price: s.entry }, { time: end, price: s.sl }], style: style(OVERLAY.neg) }];
	for (const tp of [s.tp2, s.tp3, s.tp4])
		if (tp != null)
			out.push({ type: 'trendline', anchors: [{ time: start, price: tp }, { time: end, price: tp }], style: style() });
	if (s.triggered_at)
		out.push({
			type: 'text',
			anchors: [{ time: Date.parse(s.triggered_at), price: s.entry }],
			style: style(),
			text: { value: 'Filled' }
		});
	if (s.closed_at && s.status === 'closed')
		out.push({
			type: 'text',
			anchors: [{ time: end, price: s.exit_price ?? s.entry }],
			style: style(),
			text: { value: `${s.outcome ?? 'closed'} · ${signedR(s.r_net)}` }
		});
	return out;
}

const PAD = 2 * 3600_000;

export function visibleRangeFor(s: Signal, nowMs: number): { from: number; to: number } {
	return {
		from: Date.parse(s.created_at) - PAD,
		to: (s.closed_at ? Date.parse(s.closed_at) : nowMs) + PAD
	};
}

// Overlays live in their own id namespace and are placed with drawings.fromJSON, never add():
// add() records undo steps and mints Vela's dw-N ids, so Ctrl+Z could resurrect an overlay as a
// user drawing (and save it) or hand a user drawing an overlay's id.
const PREFIX = 'ov-';

export const isOverlayId = (id: string): boolean => id.startsWith(PREFIX);

export function overlayRecords(signals: Signal[], focusId: number | undefined, nowMs: number): SerializedDrawing[] {
	return signals.flatMap((s) =>
		overlaysFor(s, nowMs).map(
			(o, i): SerializedDrawing => ({
				id: `${PREFIX}${s.id}-${i}`,
				type: o.type,
				paneId: 'price',
				anchors: o.anchors,
				style: { ...o.style, lineWidth: s.id === focusId ? 2 : o.style.lineWidth } as SerializedDrawing['style'],
				...(o.text ? { text: { value: o.text.value, size: 'small', hAlign: 'center', vAlign: 'top' } as SerializedDrawing['text'] } : {}),
				...(o.position ? { props: o.position } : {}),
				locked: true,
				visible: true,
				zIndex: 0,
				createdAt: nowMs
			})
		)
	);
}
