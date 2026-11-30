import { fireEvent, render, screen } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { server } from '#lib/mocks/server.ts';
import { describe, expect, it, vi } from 'vitest';

// Vela needs a real canvas; the chart has its own provider/overlay tests.
vi.mock('#lib/chart/PriceChart.svelte', async () => ({ default: (await import('../../test/Empty.svelte')).default }));
import { mock } from '#lib/mocks/state.ts';
import SignalDetailView from './SignalDetailView.svelte';

const IDS = { owner: 1001, operator: 1002, viewer: 1003 } as const;
function view(id: number, role: keyof typeof IDS = 'operator') {
	mock.role = role;
	mock.userId = IDS[role];
	return render(SignalDetailView, { id, role });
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

	it('operator marks a signal valid, then clears it', async () => {
		const s = find((x) => x.source === 'bot-v4' && !x.review);
		view(s.id);
		const valid = await screen.findByRole('button', { name: 'Valid' });
		await fireEvent.click(valid);
		expect(await screen.findByText(/Valid · operator|Valid · Budi/)).toBeTruthy();
		expect(valid.getAttribute('aria-pressed')).toBe('true');
		expect(mock.db.signals.find((x) => x.id === s.id)!.review?.verdict).toBe('valid');
		await fireEvent.click(valid);
		await vi.waitFor(() => expect(mock.db.signals.find((x) => x.id === s.id)!.review).toBeNull());
		expect(valid.getAttribute('aria-pressed')).toBe('false');
	});

	it('viewer sees the verdict but cannot change it', async () => {
		const s = find((x) => x.source === 'bot-v4' && x.review?.verdict === 'invalid');
		view(s.id, 'viewer');
		const invalid = (await screen.findByRole('button', { name: 'Invalid' })) as HTMLButtonElement;
		expect(invalid.getAttribute('aria-pressed')).toBe('true');
		expect(invalid.disabled).toBe(true);
		expect(screen.getAllByText('Requires operator').length).toBeGreaterThan(0);
	});

	it('a failed save keeps the old verdict and shows the error', async () => {
		const s = find((x) => x.source === 'bot-v4' && x.review?.verdict === 'valid');
		server.use(http.put('*/api/v1/signals/:id/review', () => HttpResponse.json({ error: { code: 'invalid_args', message: 'note must be at most 500 characters' } }, { status: 422 })));
		view(s.id);
		await fireEvent.click(await screen.findByRole('button', { name: 'Invalid' }));
		expect(await screen.findByText('note must be at most 500 characters')).toBeTruthy();
		expect(screen.getByRole('button', { name: 'Valid' }).getAttribute('aria-pressed')).toBe('true');
	});

	it('shows the bias at issue and the D1 alignment', async () => {
		const s = find((x) => x.source === 'bot-v4' && x.direction === 'short' && x.bias?.D1 === 'up');
		view(s.id);
		expect(await screen.findByText('D1 up')).toBeTruthy();
		expect(screen.getByText('against D1')).toBeTruthy();
	});

	it('v3 signal has no review control', async () => {
		const s = find((x) => x.source === 'bot-v3');
		view(s.id);
		await screen.findByText(`#${s.id}`, { exact: false });
		expect(screen.queryByRole('button', { name: 'Valid' })).toBeNull();
	});

	it('pressing the current verdict with a changed note saves the note, not a clear', async () => {
		const s = find((x) => x.source === 'bot-v4' && x.review?.verdict === 'valid' && !x.review.note);
		view(s.id);
		const valid = await screen.findByRole('button', { name: 'Valid' });
		await fireEvent.input(screen.getByRole('textbox'), { target: { value: 'clean retest' } });
		await fireEvent.click(valid);
		await vi.waitFor(() => expect(mock.db.signals.find((x) => x.id === s.id)!.review?.note).toBe('clean retest'));
		expect(mock.db.signals.find((x) => x.id === s.id)!.review?.verdict).toBe('valid');
		expect(valid.getAttribute('aria-pressed')).toBe('true');
	});

	it('down bias uses the loss colour, never the fault colour', async () => {
		const s = find((x) => x.source === 'bot-v4' && x.bias?.H1 === 'dn');
		const { container } = view(s.id);
		await screen.findByText('H1 down');
		expect(container.querySelector('.text-fault-ink')).toBeNull();
		expect(container.querySelector('.text-loss-ink')).toBeTruthy();
	});
});
