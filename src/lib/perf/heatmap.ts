import type { BreakdownCell, BreakdownDim, Source } from '#lib/api/types.ts';

const ALL: BreakdownDim[] = ['hour', 'weekday', 'session', 'direction', 'engine', 'zone_kind'];

export function dimOptions(source: Source): BreakdownDim[] {
	return source === 'bot-v3' ? ALL.filter((d) => d !== 'engine' && d !== 'zone_kind') : ALL;
}

const SESSION: Record<string, string> = { asia: 'Asia', london: 'London', new_york: 'New York' };

export function keyLabel(dim: BreakdownDim, key: string): string {
	switch (dim) {
		case 'hour':
			return key.padStart(2, '0');
		case 'weekday':
			return key.charAt(0).toUpperCase() + key.slice(1);
		case 'session':
			return SESSION[key] ?? key;
		case 'direction':
			return key === 'long' ? 'Long' : key === 'short' ? 'Short' : key;
		default:
			return key;
	}
}

export const DIM_LABEL: Record<BreakdownDim, string> = {
	hour: 'Hour (WIB)',
	weekday: 'Weekday',
	session: 'Session',
	direction: 'Direction',
	engine: 'Engine',
	zone_kind: 'Zone kind'
};

export function toGrid(cells: BreakdownCell[]): {
	rows: string[];
	cols: (string | null)[];
	at(row: string, col: string | null): BreakdownCell | null;
} {
	const rows: string[] = [];
	const cols: (string | null)[] = [];
	const map = new Map<string, BreakdownCell>();
	for (const c of cells) {
		if (!rows.includes(c.key)) rows.push(c.key);
		if (!cols.includes(c.key2)) cols.push(c.key2);
		map.set(`${c.key}\u0000${c.key2}`, c);
	}
	return { rows, cols, at: (r, c) => map.get(`${r}\u0000${c}`) ?? null };
}
