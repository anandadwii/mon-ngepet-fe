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
};

export function lotSize(i: {
	balance: number;
	riskPct: number;
	slPips: number;
	contractSize: number;
	rs?: (number | null)[];
}): LotResult | { error: string } {
	if (!(i.balance > 0)) return { error: 'Enter a balance above 0' };
	if (!(i.riskPct > 0)) return { error: 'Enter a risk above 0' };
	if (!(i.slPips > 0)) return { error: 'Enter a stop distance above 0' };
	if (!(i.contractSize > 0)) return { error: 'Enter a contract size above 0' };
	const pipValuePerLot = i.contractSize * PIP;
	// rounded down to 0.01; the epsilon keeps 0.29 from flooring to 0.28
	const lot = Math.floor(((i.balance * i.riskPct) / 100 / (i.slPips * pipValuePerLot)) * 100 + 1e-9) / 100;
	const riskUsd = cents(lot * i.slPips * pipValuePerLot);
	const ladder = (i.rs ?? []).flatMap((r, idx) => (r == null ? [] : [{ k: idx + 1, r, usd: cents(r * riskUsd) }]));
	return { lot, riskUsd, pipValuePerLot: cents(pipValuePerLot), ladder };
}
