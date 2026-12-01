import { describe, expect, it } from 'vitest';
import { INDICATORS_KEY, loadIndicators, saveIndicators, snapshotIndicators } from './indicators.ts';

const memory = () => {
	const m = new Map<string, string>();
	return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('indicator persistence', () => {
	it('round-trips through the store', () => {
		const s = memory();
		const list = [{ type: 'moving-average', inputs: { length: 50 } }, { type: 'rsi', inputs: {} }];
		saveIndicators(s, list);
		expect(s.m.has(INDICATORS_KEY)).toBe(true);
		expect(loadIndicators(s)).toEqual(list);
	});

	it('corrupt, non-array, missing or throwing storage loads as empty', () => {
		expect(loadIndicators({ getItem: () => '{oops' })).toEqual([]);
		expect(loadIndicators({ getItem: () => '{"type":"rsi"}' })).toEqual([]);
		expect(loadIndicators({ getItem: () => null })).toEqual([]);
		expect(loadIndicators(null)).toEqual([]);
		expect(
			loadIndicators({
				getItem: () => {
					throw new Error('blocked');
				}
			})
		).toEqual([]);
	});

	it('drops entries without a type', () => {
		expect(loadIndicators({ getItem: () => '[{"type":"rsi","inputs":{}},{"inputs":{}},5]' })).toEqual([
			{ type: 'rsi', inputs: {} }
		]);
	});

	it('a throwing setItem never throws', () => {
		expect(() =>
			saveIndicators(
				{
					setItem: () => {
						throw new Error('quota');
					}
				},
				[]
			)
		).not.toThrow();
	});
});

describe('snapshotIndicators', () => {
	it('keeps native studies with their inputs, skips volume, vpvr and scripts', () => {
		const h = (nativeType: string | undefined, inputs: Record<string, unknown> = {}) => ({
			nativeType,
			inputValues: () => inputs
		});
		expect(snapshotIndicators([h('volume'), h('rsi', { length: 14 }), h(undefined), h('vpvr')])).toEqual([
			{ type: 'rsi', inputs: { length: 14 } }
		]);
	});
});
