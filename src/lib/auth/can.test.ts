import { describe, expect, it } from 'vitest';
import { can, roleReason, type Action } from './can.ts';

const ACTIONS: Action[] = ['pause', 'resume', 'cancel', 'propose', 'review', 'set_forward_mode', 'set_muted', 'activate', 'reject', 'team', 'audit', 'draw'];
const OPERATOR: Action[] = ['pause', 'resume', 'cancel', 'propose', 'review', 'draw'];

describe('can (spec §6.4)', () => {
	it.each(ACTIONS)('%s', (a) => {
		expect(can('viewer', a)).toBe(false);
		expect(can('operator', a)).toBe(OPERATOR.includes(a));
		expect(can('owner', a)).toBe(true);
		expect(can(undefined, a)).toBe(false);
	});

	it('roleReason', () => {
		expect(roleReason('viewer', 'cancel')).toBe('Requires operator');
		expect(roleReason('operator', 'activate')).toBe('Requires owner');
		expect(roleReason('owner', 'activate')).toBeNull();
	});
});
