import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import ExecutionCard from './ExecutionCard.svelte';

const sw = { allow_trade: false, execute_modes: ['aggressive' as const], sizing: { kind: 'fixed' as const, value: 0.01 }, updated_at: '2026-12-14T00:00:00Z', updated_by: 'x' };
const execution = { is_demo: true, allow_trade: false, execute_modes: ['aggressive' as const], sizing: sw.sizing, open_positions: 1, pending_orders: 0, equity: 10000 };
const disabled = (n: string | RegExp) => (screen.getAllByRole('button', { name: n })[0] as HTMLButtonElement).getAttribute('aria-disabled');

describe('ExecutionCard', () => {
	it('shows demo badge, positions and equity', () => {
		render(ExecutionCard, { sw, execution, role: 'operator', botDown: false, onchange: () => {} });
		expect(screen.getByText('DEMO')).toBeTruthy();
		expect(screen.getByText('$10000.00')).toBeTruthy();
	});
	it('viewer cannot toggle or save; operator can', () => {
		const v = render(ExecutionCard, { sw, execution, role: 'viewer', botDown: false, onchange: () => {} });
		expect(disabled('Aktifkan trading')).toBe('true');
		expect(disabled('Simpan sizing')).toBe('true');
		v.unmount();
		render(ExecutionCard, { sw, execution, role: 'operator', botDown: false, onchange: () => {} });
		expect(disabled('Aktifkan trading')).toBe(null);
	});
});
