import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import { mock } from '#lib/mocks/state.ts';
import TeamView from '#lib/team/TeamView.svelte';

describe('team', () => {
	it('the last owner cannot be demoted', async () => {
		mock.role = 'owner';
		mock.userId = 1001;
		render(TeamView, { role: 'owner' });
		const row = await screen.findByTestId('user-1001');
		await fireEvent.click(within(row).getByLabelText('Role for Ana'));
		await fireEvent.pointerUp(await screen.findByRole('option', { name: 'viewer' }));
		expect(await screen.findByText("The last active owner can't be demoted or deactivated.")).toBeTruthy();
	});

	it('non-owners see Owner only', async () => {
		mock.role = 'operator';
		mock.userId = 1002;
		render(TeamView, { role: 'operator' });
		expect(await screen.findByText('Owner only')).toBeTruthy();
	});
});
