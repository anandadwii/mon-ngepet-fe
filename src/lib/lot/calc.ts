// Gold: 1 pip = $0.10 per oz (spec §4, §7.11).
const PIP = 0.1;
const cents = (x: number) => Math.round(x * 100) / 100;

export function slPipsFrom(entry: number, sl: number): number {
	return Math.round((Math.abs(entry - sl) / PIP) * 10) / 10;
}

export function rMultiples(entry: number, sl: number, tps: (number | null)[]): (number | null)[] {
	const risk = Math.abs(entry - sl);
	return tps.map((tp) => (tp == null || risk === 0 ? null : cents(Math.abs(tp - entry) / risk)));
}

export type LotResult = {
	lot: number;
	riskUsd: number;
	pipValuePerLot: number;
	ladder: { k: number; r: number; usd: number }[];
	/** Present when leverage and price are known. */
	margin?: {
		perLot: number;
		used: number;
		usedPct: number;
		maxLot: number;
		/** The risk-based lot needed more margin than the balance holds; `lot` is the cap. */
		capped: boolean;
		riskLot: number;
	};
};

export const LEVERAGES = [50, 100, 200, 300, 400, 500, 1000, 2000] as const;

const floorLot = (x: number) => Math.floor(x * 100 + 1e-9) / 100;

export function lotSize(i: {
	balance: number;
	riskPct: number;
	slPips: number;
	contractSize: number;
	rs?: (number | null)[];
	/** 1:N account leverage; with `price`, sizes are capped by available margin. */
	leverage?: number;
	price?: number;
}): LotResult | { error: string } {
	if (!(i.balance > 0)) return { error: 'Enter a balance above 0' };
	if (!(i.riskPct > 0)) return { error: 'Enter a risk above 0' };
	if (!(i.slPips > 0)) return { error: 'Enter a stop distance above 0' };
	if (!(i.contractSize > 0)) return { error: 'Enter a contract size above 0' };
	const pipValuePerLot = i.contractSize * PIP;
	// rounded down to 0.01; the epsilon keeps 0.29 from flooring to 0.28
	const riskLot = floorLot((i.balance * i.riskPct) / 100 / (i.slPips * pipValuePerLot));
	let lot = riskLot;
	let margin: LotResult['margin'];
	if (i.leverage && i.leverage > 0 && i.price && i.price > 0) {
		// ponytail: whole balance counts as free margin; no broker stop-out buffer
		const perLot = (i.contractSize * i.price) / i.leverage;
		const maxLot = floorLot(i.balance / perLot);
		const capped = riskLot > maxLot;
		lot = capped ? maxLot : riskLot;
		const used = cents(lot * perLot);
		margin = { perLot: cents(perLot), used, usedPct: cents((used / i.balance) * 100), maxLot, capped, riskLot };
	}
	const riskUsd = cents(lot * i.slPips * pipValuePerLot);
	const ladder = (i.rs ?? []).flatMap((r, idx) => (r == null ? [] : [{ k: idx + 1, r, usd: cents(r * riskUsd) }]));
	return { lot, riskUsd, pipValuePerLot: cents(pipValuePerLot), ladder, ...(margin ? { margin } : {}) };
}
