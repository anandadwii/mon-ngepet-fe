import { describe, expect, it } from 'vitest';
import type { SignalDetail } from '#lib/api/types.ts';
import { buildFixtures } from '#lib/mocks/fixtures.ts';
import { timeline } from './timeline.ts';

const base = buildFixtures(42).signals.find((s) => s.source === 'bot-v4')!;
const s = (p: Partial<SignalDetail>): SignalDetail => ({
	...base,
	created_at: '2026-11-27T03:00:00Z',
	triggered_at: null,
	closed_at: null,
	tp_hits: [],
	status: 'pending',
	outcome: null,
	r_net: null,
	notes: null,
	...p
});

describe('timeline', () => {
	it('full closed v4 row', () => {
		const t = timeline(
			s({
				triggered_at: '2026-11-27T03:10:00Z',
				tp_hits: [
					{ k: 1, at: '2026-11-27T03:20:00Z' },
					{ k: 2, at: '2026-11-27T03:40:00Z' }
				],
				status: 'closed',
				outcome: 'tp2',
				r_net: 1.21,
				closed_at: '2026-11-27T04:00:00Z',
				notes: 'manual close (web: Ana)'
			})
		);
		expect(t.map((i) => i.label)).toEqual(['Issued', 'Filled', 'TP1 hit', 'TP2 hit', 'Closed · tp2 · +1.21R']);
		expect(t[t.length - 1].detail).toBe('manual close (web: Ana)');
	});

	it('pending row', () => expect(timeline(s({})).map((i) => i.label)).toEqual(['Issued']));

	it('cancelled without fill', () =>
		expect(
			timeline(s({ status: 'cancelled', closed_at: '2026-11-27T05:00:00Z', notes: 'expired' })).map((i) => i.label)
		).toEqual(['Issued', 'Cancelled']));
});
