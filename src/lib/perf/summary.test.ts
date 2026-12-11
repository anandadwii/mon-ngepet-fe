import { render, screen, within } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type { Metrics, PerformanceSummary } from '#lib/api/types.ts';
import { server } from '#lib/mocks/server.ts';
import { mock } from '#lib/mocks/state.ts';
import PerformanceView from './PerformanceView.svelte';

function view(q = '') {
	mock.role = 'viewer';
	mock.userId = 1003;
	return render(PerformanceView, { url: new URL(`http://localhost/performance${q}`), onquery: () => {} });
}

const radios = (group: string) =>
	within(screen.getByRole('radiogroup', { name: group }))
		.getAllByRole('radio')
		.map((r) => (r as HTMLInputElement).value);

const metrics = (p: Partial<Metrics>): Metrics => ({
	n: 0, filled: 0, open: 0, resolved: 0, closed: 0, wins: 0, losses: 0, flat: 0,
	win_rate: null, total_r: 0, expectancy_r: null, total_r_v3rule: 0, pips: null,
	avg_mfe_pips: null, avg_mae_pips: null, low_sample: true, outcomes: {}, review: null, ...p
});

function summary(rows: PerformanceSummary['rows'], totals: Metrics): PerformanceSummary {
	return {
		scope: { source: 'bot-v4', mode: 'moderate', config_id: null, engine: null, shadow: false, from: null, to: null },
		min_sample: 10,
		group_by: 'day',
		rows,
		totals
	};
}

describe('performance summary', () => {
	it('selectors have no All option', async () => {
		view();
		await screen.findAllByTestId(/^summary-row-/);
		expect(radios('Mode')).toEqual(['safe', 'moderate', 'aggressive']);
		expect(radios('Source')).toEqual(['bot-v4', 'bot-v3']);
	});

	it('low-sample rows are muted and every row shows n', async () => {
		view();
		const rows = await screen.findAllByTestId(/^summary-row-/);
		const low = rows.find((r) => r.dataset.low === 'true')!;
		const totalR = low.querySelector('[data-col="total_r"]')!;
		expect(totalR.classList.contains('text-muted-foreground')).toBe(true);
		expect(totalR.classList.contains('text-pos')).toBe(false);
		expect(totalR.classList.contains('text-neg')).toBe(false);
		for (const r of rows) expect(r.querySelector('[data-col="n"]')?.textContent?.trim()).toMatch(/^\d+$/);
	});

	it('win_rate null renders —', async () => {
		server.use(
			http.get('*/api/v1/performance/summary', () =>
				HttpResponse.json(
					summary(
						[{ key: '2026-11-27', start: '2026-11-27', config_id: null, metrics: metrics({ n: 2, open: 2 }) }],
						metrics({ n: 2, open: 2 })
					)
				)
			)
		);
		view();
		const row = await screen.findByTestId('summary-row-2026-11-27');
		expect(row.querySelector('[data-col="win_rate"]')?.textContent?.trim()).toBe('—');
	});

	it('empty scope shows the empty state', async () => {
		server.use(http.get('*/api/v1/performance/summary', () => HttpResponse.json(summary([], metrics({})))));
		view();
		expect((await screen.findAllByText('No signals in this scope yet')).length).toBeGreaterThan(0);
		expect(screen.queryByRole('table')).toBeNull();
	});

	it('shadow scope shows the banner', async () => {
		view('?source=bot-v4&mode=moderate&shadow=true');
		expect(await screen.findByText('Showing shadow rows only — never summed with issued rows.')).toBeTruthy();
	});

	it('v4 summary shows review counts; v3 does not', async () => {
		const { unmount } = view('?source=bot-v4&mode=moderate');
		expect(await screen.findByTestId('review-counts')).toBeTruthy();
		unmount();
		view('?source=bot-v3&mode=moderate');
		await screen.findAllByTestId(/^summary-row-/);
		expect(screen.queryByTestId('review-counts')).toBeNull();
	});

	it('Modes tab compares the three modes side by side', async () => {
		view('?source=bot-v4&mode=moderate&tab=modes');
		const t = await screen.findByTestId('mode-compare');
		const heads = [...t.querySelectorAll('thead th')].map((x) => x.textContent?.trim());
		expect(heads).toEqual(['Metric', 'safe', 'moderate', 'aggressive']);
		expect(within(t).getByText('Valid → won')).toBeTruthy();
	});

	it('Modes tab on bot-v3 says v4 only', async () => {
		view('?source=bot-v3&mode=moderate&tab=modes');
		expect(await screen.findByText('Mode comparison is v4 only')).toBeTruthy();
	});

	it('Modes tab forwards the engine filter', async () => {
		let seen: URL | null = null;
		server.use(
			http.get('*/api/v1/performance/summary', ({ request }) => {
				seen = new URL(request.url);
				return HttpResponse.json(summary([], metrics({})));
			})
		);
		view('?source=bot-v4&mode=moderate&engine=fib&tab=modes');
		await vi.waitFor(() => expect(seen).not.toBeNull());
		expect(seen!.searchParams.get('engine')).toBe('fib');
		expect(seen!.searchParams.get('group_by')).toBe('mode');
		expect(seen!.searchParams.get('mode')).toBeNull();
	});
});
