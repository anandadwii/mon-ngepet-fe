import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { mock } from '#lib/mocks/state.ts';
import ActivityView from '#lib/team/ActivityView.svelte';

describe('activity', () => {
	it('operator has no audit tab and sees bot messages verbatim', async () => {
		mock.role = 'operator';
		mock.userId = 1002;
		render(ActivityView, { role: 'operator' });
		expect(await screen.findByText('#999 bukan sinyal aktif')).toBeTruthy();
		expect(screen.queryByRole('radio', { name: 'Audit log' })).toBeNull();
	});

	it('owner gets the audit tab', async () => {
		mock.role = 'owner';
		mock.userId = 1001;
		render(ActivityView, { role: 'owner' });
		expect(await screen.findByRole('radio', { name: 'Audit log' })).toBeTruthy();
	});
});
