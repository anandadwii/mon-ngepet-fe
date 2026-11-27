import { render, screen } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '#lib/mocks/server.ts';
import { mock } from '#lib/mocks/state.ts';
import EquityChart from './EquityChart.svelte';

const scope = { source: 'bot-v4' as const, mode: 'moderate' as const, shadow: false };

function view() {
	mock.role = 'viewer';
	mock.userId = 1003;
	return render(EquityChart, { scope });
}

describe('equity', () => {
	it('0 points shows the empty state', async () => {
		server.use(
			http.get('*/api/v1/performance/equity', () =>
				HttpResponse.json({
					scope: { ...scope, config_id: null, engine: null, from: null, to: null },
					min_sample: 10,
					points: [],
					summary: { n: 0, total_r: 0, max_drawdown: 0, longest_losing_streak: 0, low_sample: true },
					markers: []
				})
			)
		);
		view();
		expect(await screen.findByText('No resolved signals in this scope yet')).toBeTruthy();
	});

	it('summary readouts show n', async () => {
		view();
		await screen.findByText('Total R');
		expect(screen.getAllByText(/^n=\d+$/)).toHaveLength(3);
	});

	it('markers outside the points range are not rendered', async () => {
		view();
		// moderate: #22 activated 1 Nov (before the first point), #32 on 15 Nov
		expect(await screen.findByText('#32', { exact: false })).toBeTruthy();
		expect(screen.queryByText('#22', { exact: false })).toBeNull();
	});
});
