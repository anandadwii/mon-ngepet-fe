import { render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';

// Vela needs a real canvas; the chart has its own provider/overlay tests.
vi.mock('#lib/chart/PriceChart.svelte', async () => ({ default: (await import('../../test/Empty.svelte')).default }));
import { mock } from '#lib/mocks/state.ts';
import SignalDetailView from './SignalDetailView.svelte';

function view(id: number) {
	mock.role = 'operator';
	mock.userId = 1002;
	return render(SignalDetailView, { id, role: 'operator' });
}
const find = (p: (s: (typeof mock.db.signals)[number]) => boolean) => mock.db.signals.find(p)!;

describe('signal detail', () => {
	it('v4 triggered signal offers Close at market', async () => {
		const s = find((x) => x.source === 'bot-v4' && !x.shadow && x.status === 'triggered');
		view(s.id);
		expect(await screen.findByRole('button', { name: 'Close at market' })).toBeTruthy();
		expect(screen.getByText(/v3 rule/)).toBeTruthy();
	});

	it('v3 signal has no action and no v3 rule', async () => {
		const s = find((x) => x.source === 'bot-v3');
		view(s.id);
		await screen.findByText(`#${s.id}`, { exact: false });
		expect(screen.queryByRole('button', { name: /Cancel|Close at market/ })).toBeNull();
		expect(screen.queryByText(/v3 rule/)).toBeNull();
	});

	it('shadow signal shows its reason and no action', async () => {
		const s = find((x) => x.shadow);
		view(s.id);
		expect(await screen.findByText(s.shadow_reason!)).toBeTruthy();
		expect(screen.queryByRole('button', { name: /Cancel|Close at market/ })).toBeNull();
	});
});
