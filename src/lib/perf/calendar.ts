/** Monday-first weeks of `YYYY-MM-DD` (null = padding outside the month). */
export function monthGrid(month: string): (string | null)[][] {
	const [y, m] = month.split('-').map(Number);
	const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
	const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
	const cells: (string | null)[] = Array(lead).fill(null);
	for (let d = 1; d <= days; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
	while (cells.length % 7) cells.push(null);
	return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/** Diverging fill on a day's total R; 0 = plain clay. */
export function dayFill(totalR: number, maxAbs: number): string {
	if (totalR === 0 || maxAbs <= 0) return 'var(--clay)';
	const p = Math.round(Math.min(1, Math.abs(totalR) / maxAbs) * 60);
	return `color-mix(in oklab, ${totalR > 0 ? 'var(--teal)' : 'var(--loss-ink)'} ${p}%, var(--clay))`;
}

export function shiftMonth(month: string, by: number): string {
	const [y, m] = month.split('-').map(Number);
	const d = new Date(Date.UTC(y, m - 1 + by, 1));
	return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
