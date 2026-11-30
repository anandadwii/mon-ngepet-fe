import { fireEvent, render, screen } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { mock } from '#lib/mocks/state.ts';
import SignalsView from './SignalsView.svelte';

function view(q: string) {
	mock.role = 'viewer';
	mock.userId = 1003;
	return render(SignalsView, { url: new URL(`http://localhost/signals${q}`), onquery: () => {} });
}

const rowIds = () => screen.queryAllByTestId(/^signal-row-/).map((r) => r.dataset.testid);

describe('signals list', () => {
	it('loads 50 rows, then 50 more without duplicates', async () => {
		view('');
		await screen.findAllByTestId(/^signal-row-/);
		expect(rowIds()).toHaveLength(50);
		await fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
		await vi.waitFor(() => expect(rowIds().length).toBeGreaterThan(50));
		const ids = rowIds();
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('Export CSV shows the server message on error', async () => {
		view('?source=bot-v4&outcome=partial');
		await fireEvent.click(await screen.findByRole('button', { name: 'Export CSV' }));
		expect(await screen.findByText('More than 10 000 rows. Narrow the filters.')).toBeTruthy();
	});

	it('bot-v3 disables Engine with v4 only', async () => {
		view('?source=bot-v3');
		const engine = (await screen.findByLabelText('Engine')) as HTMLSelectElement;
		expect(engine.disabled).toBe(true);
		expect(screen.getAllByText('v4 only').length).toBeGreaterThan(0);
	});

	it('review column marks reviewed rows', async () => {
		const valid = mock.db.signals.filter((x) => x.source === 'bot-v4' && !x.shadow && x.review?.verdict === 'valid');
		view('?source=bot-v4&review=valid');
		await screen.findAllByTestId(/^signal-row-/);
		expect(rowIds().length).toBe(Math.min(valid.length, 50));
		const row = screen.getByTestId(`signal-row-${valid[0].id}`);
		expect(row.querySelector('[data-review="valid"]')).toBeTruthy();
	});
});
