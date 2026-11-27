import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { describe, expect, it, vi } from 'vitest';
import { api, unwrap } from '#lib/api/client.ts';
import type { ConfigModeGroup } from '#lib/api/types.ts';
import { server } from '#lib/mocks/server.ts';
import { mock } from '#lib/mocks/state.ts';
import { clientCheck, replaceWarning } from './propose.ts';
import ProposeForm from './ProposeForm.svelte';

describe('clientCheck', () => {
	it('num bounds', () => {
		expect(clientCheck({ kind: 'num', lo: 0.382, hi: 0.886 }, 0.9)).toBe('Must be between 0.382 and 0.886');
		expect(clientCheck({ kind: 'num', lo: 0.382, hi: 0.886 }, 0.7)).toBeNull();
	});
	it('int must be whole', () =>
		expect(clientCheck({ kind: 'int', lo: 1, hi: 6 }, 2.5)).toBe('Must be a whole number between 1 and 6'));
	it('subset needs one', () => expect(clientCheck({ kind: 'subset', options: ['OB'] }, [])).toBe('Pick at least one'));
	it('exit ladder', () => {
		expect(clientCheck({ kind: 'exit' }, { tps: [{ r: 1, pct: 50 }, { r: 1, pct: 50 }] })).toBe('R must increase at every step');
		expect(clientCheck({ kind: 'exit' }, { tps: [{ r: 1, pct: 50 }, { r: 2, pct: 40 }] })).toBe('Percentages must add up to 100');
	});
});

describe('replaceWarning', () => {
	it('names the replaced proposal', () => {
		const g = { mode: 'moderate', active: null, history: [], proposed: [{ id: 34, rationale: 'tighter fib — via web by Ana' }] } as unknown as ConfigModeGroup;
		expect(replaceWarning(g)).toBe(
			'This proposal replaces #34 (tighter fib — via web by Ana) — #34 will be rejected automatically.'
		);
		expect(replaceWarning({ ...g, proposed: [] })).toBeNull();
	});
});

async function moderateGroup(): Promise<ConfigModeGroup> {
	const l = await unwrap(api.GET('/configs', { params: { query: { version: 'v4', mode: 'moderate' } } }));
	return l.modes[0];
}

describe('ProposeForm', () => {
	it('locks, prefills and posts a number', async () => {
		mock.role = 'operator';
		mock.userId = 1002;
		const group = await moderateGroup();
		const bodies: unknown[] = [];
		const listen = async ({ request }: { request: Request }) => {
			if (request.method === 'POST' && request.url.endsWith('/commands')) bodies.push(await request.clone().json());
		};
		server.events.on('request:start', listen);
		render(ProposeForm, { group, role: 'operator', botDown: false });

		const path = (await screen.findByLabelText('Setting')) as HTMLSelectElement;
		const locked = (await within(path).findByRole('option', { name: /risk\.slUsd/ })) as HTMLOptionElement;
		expect(locked.disabled).toBe(true);

		await fireEvent.change(path, { target: { value: 'engines.fib.entryRatio' } });
		const input = (await screen.findByLabelText('New value')) as HTMLInputElement;
		expect(input.value).toBe('0.618');
		await fireEvent.input(input, { target: { value: '0.705' } });
		await fireEvent.input(screen.getByLabelText('Rationale'), { target: { value: 'deeper fib' } });
		await fireEvent.click(screen.getByRole('button', { name: 'Submit proposal' }));
		await fireEvent.click(screen.getByRole('button', { name: 'Propose' }));
		await vi.waitFor(() => expect(bodies).toHaveLength(1));
		expect(bodies[0]).toEqual({
			type: 'propose',
			args: { mode: 'moderate', path: 'engines.fib.entryRatio', value: 0.705, rationale: 'deeper fib' }
		});
		server.events.removeListener('request:start', listen);
	});

	it('stale bot disables the form', async () => {
		mock.role = 'operator';
		mock.userId = 1002;
		const group = await moderateGroup();
		mock.stale = true;
		render(ProposeForm, { group, role: 'operator', botDown: false });
		expect((await screen.findAllByText("Bot not running — commands won't execute")).length).toBeGreaterThan(0);
		expect(((await screen.findByLabelText('Setting')) as HTMLSelectElement).disabled).toBe(true);
	});
});
