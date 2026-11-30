import type { Signal } from '#lib/api/types.ts';

/** with = long on D1 up or short on D1 down; null when the signal carries no D1 bias. */
export function d1Alignment(s: Pick<Signal, 'direction' | 'bias'>): 'with' | 'against' | null {
	const d1 = s.bias?.D1;
	if (!d1) return null;
	return (s.direction === 'long') === (d1 === 'up') ? 'with' : 'against';
}
