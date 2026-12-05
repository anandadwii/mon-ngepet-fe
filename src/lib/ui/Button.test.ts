import { fireEvent, render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import Button from './Button.svelte';

const label = createRawSnippet(() => ({ render: () => '<span>Activate</span>' }));

describe('Button', () => {
	it('disabledReason disables and shows the reason', async () => {
		const onclick = vi.fn();
		render(Button, { disabledReason: 'Requires owner', onclick, children: label });
		const btn = screen.getByRole('button') as HTMLButtonElement;
		expect(btn.getAttribute('aria-disabled')).toBe('true');
		expect(screen.getByText('Requires owner')).toBeTruthy();
		expect(btn.getAttribute('aria-describedby')).toBe(screen.getByText('Requires owner').id);
		await fireEvent.click(btn);
		expect(onclick).not.toHaveBeenCalled();
	});
});
