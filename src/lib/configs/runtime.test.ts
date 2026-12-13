import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import type { RuntimeConfig } from '#lib/api/types.ts';
import RuntimeConfigCard from './RuntimeConfigCard.svelte';
import type { EditableKey } from '#lib/api/types.ts';
import { toProposeArgs } from './runtime.ts';

const editable: Record<string, EditableKey> = {
	'feed.chain': { kind: 'orderedSubset', options: ['exness', 'biquote', 'ctrader'] },
	'feed.exness.symbol': { kind: 'symbol' },
	'feed.exness.priceType': { kind: 'enum', options: ['bid', 'ask'] },
	'feed.probeMs': { kind: 'int', lo: 60000, hi: 3600000 },
	'session.breakStart': { kind: 'time' },
	'session.tz': { kind: 'enum', options: ['America/New_York', 'UTC'] }
};

describe('toProposeArgs', () => {
	it('parses feed.chain from a comma list like the bot', () => {
		expect(toProposeArgs('feed.chain', 'exness, biquote', editable)).toEqual({ path: 'feed.chain', value: ['exness', 'biquote'] });
	});
	it('rejects bad chains', () => {
		expect(() => toProposeArgs('feed.chain', 'exness,exness', editable)).toThrow();
		expect(() => toProposeArgs('feed.chain', 'nope', editable)).toThrow();
		expect(() => toProposeArgs('feed.chain', '', editable)).toThrow();
	});
	it('rejects invalid HH:MM, accepts valid', () => {
		expect(() => toProposeArgs('session.breakStart', '25:00', editable)).toThrow('HH:MM');
		expect(() => toProposeArgs('session.breakStart', '9:30', editable)).toThrow('HH:MM');
		expect(toProposeArgs('session.breakStart', '17:05', editable).value).toBe('17:05');
	});
	it('int bounds, symbol, enum', () => {
		expect(toProposeArgs('feed.probeMs', '120000', editable).value).toBe(120000);
		expect(() => toProposeArgs('feed.probeMs', '10', editable)).toThrow();
		expect(() => toProposeArgs('feed.exness.symbol', 'x!', editable)).toThrow();
		expect(() => toProposeArgs('feed.exness.priceType', 'mid', editable)).toThrow();
		expect(() => toProposeArgs('feed.ctrader.host', 'h', editable)).toThrow('not editable');
	});
});

const cfg = (o: Partial<RuntimeConfig>): RuntimeConfig => ({
	id: 1, status: 'active', parent_id: null, created_by: 'seed', rationale: null, created_at: '2026-12-13T00:00:00Z', activated_at: '2026-12-13T00:00:00Z', diff: [],
	params: { feed: { chain: ['exness', 'biquote'] }, session: { tz: 'UTC', breakStart: '21:55', breakEnd: '23:05', fridayCutoff: '16:00' } }, ...o
});
const data = {
	active: cfg({}),
	proposed: [cfg({ id: 2, status: 'proposed', parent_id: 1, diff: [{ path: 'session.tz', op: 'changed', old: 'UTC', new: 'America/New_York' }] })],
	editable
};

describe('RuntimeConfigCard', () => {
	it('viewer sees no Propose or Activate', () => {
		render(RuntimeConfigCard, { data, role: 'viewer', botDown: false, feed: { provider: 'exness', active: 'primary', switched_at: null }, onchange: () => {} });
		expect(screen.getByText('#1')).toBeTruthy();
		expect((screen.getByRole('button', { name: 'Propose a change' }) as HTMLButtonElement).getAttribute('aria-disabled')).toBe('true');
		expect((screen.getByRole('button', { name: 'Activate' }) as HTMLButtonElement).getAttribute('aria-disabled')).toBe('true');
		expect((screen.getByRole('button', { name: 'Reject' }) as HTMLButtonElement).getAttribute('aria-disabled')).toBe('true');
	});
	it('operator can propose, cannot activate or reject', () => {
		render(RuntimeConfigCard, { data, role: 'operator', botDown: false, feed: null, onchange: () => {} });
		const dis = (n: string) => (screen.getByRole('button', { name: n }) as HTMLButtonElement).getAttribute('aria-disabled');
		expect(dis('Propose a change')).not.toBe('true');
		expect(dis('Activate')).toBe('true');
		expect(dis('Reject')).toBe('true');
	});
	it('owner can activate', () => {
		render(RuntimeConfigCard, { data, role: 'owner', botDown: false, feed: { provider: 'exness', active: 'primary', switched_at: null }, onchange: () => {} });
		expect((screen.getByRole('button', { name: 'Activate' }) as HTMLButtonElement).getAttribute('aria-disabled')).not.toBe('true');
	});
});
