import { describe, expect, it } from 'vitest';
import { exampleLot, sizingCommand, sizingError } from './execution.ts';

describe('sizingError (mirrors bot F11)', () => {
	it('rejects fixed below 0.01', () => {
		expect(sizingError({ kind: 'fixed', value: 0.005 }, 1)).toContain('0.01');
	});
	it('rejects fixed off the 0.01 step', () => {
		expect(sizingError({ kind: 'fixed', value: 0.015 }, 1)).toContain('kelipatan');
	});
	it('rejects fixed above maxLot', () => {
		expect(sizingError({ kind: 'fixed', value: 1.5 }, 1)).toContain('maxLot 1');
	});
	it('rejects riskPct above 2 or not positive', () => {
		expect(sizingError({ kind: 'riskPct', value: 2.5 }, 1)).toContain('2');
		expect(sizingError({ kind: 'riskPct', value: 0 }, 1)).not.toBeNull();
	});
	it('accepts valid values, including float-awkward steps', () => {
		expect(sizingError({ kind: 'fixed', value: 0.07 }, 1)).toBeNull();
		expect(sizingError({ kind: 'fixed', value: 0.29 }, 1)).toBeNull();
		expect(sizingError({ kind: 'riskPct', value: 0.5 }, 1)).toBeNull();
	});
});

describe('sizingCommand', () => {
	it('builds a set_sizing command', () => {
		expect(sizingCommand('riskPct', 0.5)).toEqual({ type: 'set_sizing', args: { kind: 'riskPct', value: 0.5 } });
	});
});

describe('exampleLot', () => {
	it('riskPct: equity x pct / (SL x contract), floored to 0.01', () => {
		expect(exampleLot({ kind: 'riskPct', value: 0.5 }, 10000)).toBe(0.1);
		expect(exampleLot({ kind: 'riskPct', value: 0.33 }, 10000)).toBe(0.06);
	});
	it('fixed: the value itself', () => {
		expect(exampleLot({ kind: 'fixed', value: 0.2 }, 10000)).toBe(0.2);
	});
});
