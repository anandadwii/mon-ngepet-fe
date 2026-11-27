import { render, screen } from '@testing-library/svelte';
import { describe, expect, it } from 'vitest';
import Readout from './Readout.svelte';

describe('Readout', () => {
	it('shows n beside the value', () => {
		render(Readout, { label: 'Total R', value: '+1.20R', n: 12 });
		expect(screen.getByText('n=12')).toBeTruthy();
	});

	it('low sample mutes the value', () => {
		render(Readout, { label: 'Total R', value: '+1.20R', n: 3, lowSample: true, tone: 'pos' });
		const v = screen.getByText('+1.20R');
		expect(v.classList.contains('text-ink-muted')).toBe(true);
		expect(v.classList.contains('text-teal-ink')).toBe(false);
		expect(v.classList.contains('text-loss-ink')).toBe(false);
	});

	it('positive tone colors the value', () => {
		render(Readout, { label: 'Total R', value: '+1.20R', n: 30, tone: 'pos' });
		expect(screen.getByText('+1.20R').classList.contains('text-teal-ink')).toBe(true);
	});
});
