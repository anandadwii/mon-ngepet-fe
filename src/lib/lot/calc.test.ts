import { describe, expect, it } from 'vitest';
import { lotSize, rMultiples, slPipsFrom } from './calc.ts';

describe('lotSize', () => {
	it('1000, 1%, 50 pips, 100 oz', () =>
		expect(lotSize({ balance: 1000, riskPct: 1, slPips: 50, contractSize: 100 })).toMatchObject({
			lot: 0.02,
			riskUsd: 10,
			pipValuePerLot: 10
		}));
	it('2500, 1.5%, 37 pips', () => {
		const r = lotSize({ balance: 2500, riskPct: 1.5, slPips: 37, contractSize: 100 });
		expect(r).toMatchObject({ lot: 0.1 });
		expect('riskUsd' in r && r.riskUsd).toBeCloseTo(37);
	});
	it('290, 10%, 10 pips (float edge)', () =>
		expect(lotSize({ balance: 290, riskPct: 10, slPips: 10, contractSize: 100 })).toMatchObject({ lot: 0.29 }));
	it('contract size 1', () =>
		expect(lotSize({ balance: 1000, riskPct: 1, slPips: 50, contractSize: 1 })).toMatchObject({
			pipValuePerLot: 0.1
		}));
	it('ladder skips null R', () => {
		const r = lotSize({ balance: 1000, riskPct: 1, slPips: 50, contractSize: 100, rs: [1, 2, null] });
		expect('ladder' in r && r.ladder).toEqual([
			{ k: 1, r: 1, usd: 10 },
			{ k: 2, r: 2, usd: 20 }
		]);
	});
	it('rejects bad input', () => {
		expect(lotSize({ balance: 1000, riskPct: 1, slPips: 0, contractSize: 100 })).toEqual({
			error: 'Enter a stop distance above 0'
		});
		expect(lotSize({ balance: 0, riskPct: 1, slPips: 50, contractSize: 100 })).toEqual({
			error: 'Enter a balance above 0'
		});
	});
});

describe('levels', () => {
	it('slPipsFrom', () => expect(slPipsFrom(4096, 4101)).toBe(50));
	it('rMultiples', () => expect(rMultiples(4096, 4101, [4091, 4086, null, null])).toEqual([1, 2, null, null]));
});
