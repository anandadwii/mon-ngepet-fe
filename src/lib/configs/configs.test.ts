import { render, screen } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { Role } from '#lib/api/types.ts';
import { buildFixtures } from '#lib/mocks/fixtures.ts';
import { server } from '#lib/mocks/server.ts';
import { mock } from '#lib/mocks/state.ts';
import ConfigsView from './ConfigsView.svelte';
import DiffList from './DiffList.svelte';
import { fmtValue, paramSummary } from './summary.ts';

const IDS: Record<Role, number> = { owner: 1001, operator: 1002, viewer: 1003 };
function view(role: Role, q = '') {
	mock.role = role;
	mock.userId = IDS[role];
	return render(ConfigsView, { url: new URL(`http://localhost/configs${q}`), onquery: () => {}, role });
}
const reasonOf = (b: HTMLElement) => document.getElementById(b.getAttribute('aria-describedby') ?? '')?.textContent;

describe('config summary', () => {
	it('summarises the exit ladder', () => {
		const moderate = buildFixtures(42).configs.v4.find((c) => c.mode === 'moderate' && c.status === 'active')!;
		expect(paramSummary(moderate.params)).toContainEqual({ path: 'exit.tps', value: '1R 50% · 2R 30% · 3R 10% · 4R 10%' });
	});
	it('fmtValue', () => {
		expect(fmtValue(['H4', 'H1'])).toBe('["H4","H1"]');
		expect(fmtValue('zone')).toBe('zone');
	});
	it('DiffList renders a change', () => {
		render(DiffList, { diff: [{ path: 'engines.fib.entryRatio', op: 'changed', old: 0.618, new: 0.705 }] });
		expect(screen.getByText('engines.fib.entryRatio: 0.618 → 0.705')).toBeTruthy();
	});
});

describe('configs page', () => {
	it('v3 is frozen and read-only', async () => {
		view('owner', '?v=v3');
		expect(await screen.findByText('v3 is frozen — read-only')).toBeTruthy();
		expect(screen.queryByRole('button', { name: 'Activate' })).toBeNull();
	});
	it('operator sees Activate disabled for owner', async () => {
		view('operator');
		const b = await screen.findByRole('button', { name: 'Activate' });
		expect((b as HTMLButtonElement).getAttribute('aria-disabled')).toBe('true');
		expect(reasonOf(b)).toBe('Requires owner');
	});
	it('runtime endpoint failing still renders the mode configs', async () => {
		server.use(http.get(/\/configs\/runtime$/, () => HttpResponse.json({ error: { code: 'internal', message: 'boom' } }, { status: 503 })));
		view('owner');
		expect(await screen.findByRole('button', { name: 'Activate' })).toBeTruthy();
		expect(screen.getByText('Runtime config unavailable')).toBeTruthy();
	});
	it('stale bot disables Activate for the owner', async () => {
		mock.stale = true;
		view('owner');
		const b = await screen.findByRole('button', { name: 'Activate' });
		await new Promise((r) => setTimeout(r, 50));
		expect((b as HTMLButtonElement).getAttribute('aria-disabled')).toBe('true');
		expect(reasonOf(b)).toBe("Bot not running — commands won't execute");
	});
});
