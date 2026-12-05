import { fireEvent, render, screen, within } from '@testing-library/svelte';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it } from 'vitest';
import type { Role } from '#lib/api/types.ts';
import { session } from '#lib/auth/session.svelte.ts';
import { server } from '#lib/mocks/server.ts';
import { mock } from '#lib/mocks/state.ts';
import Page from '../../routes/+page.svelte';

const IDS: Record<Role, number> = { owner: 1001, operator: 1002, viewer: 1003 };

function signIn(role: Role) {
	mock.role = role;
	mock.userId = IDS[role];
	session.me = { telegram_id: IDS[role], display_name: role, username: null, role };
	session.loaded = true;
}

afterEach(() => {
	session.me = null;
});

async function pauseButton() {
	return (await screen.findByRole('button', { name: 'Pause all' })) as HTMLButtonElement;
}

describe('live board', () => {
	it('viewer sees Pause all disabled with the role reason', async () => {
		signIn('viewer');
		render(Page);
		const b = await pauseButton();
		expect(b.getAttribute('aria-disabled')).toBe('true');
		expect(screen.getByText('Requires operator', { selector: '#' + b.getAttribute('aria-describedby') })).toBeTruthy();
	});

	it('stale bot disables controls and shows the heartbeat age', async () => {
		signIn('operator');
		mock.stale = true;
		render(Page);
		const b = await pauseButton();
		expect(b.getAttribute('aria-disabled')).toBe('true');
		expect(document.getElementById(b.getAttribute('aria-describedby')!)?.textContent).toBe(
			"Bot not running — commands won't execute"
		);
		expect(await screen.findByText('No heartbeat · 6m')).toBeTruthy();
	});

	it('heartbeat null reads No heartbeat yet', async () => {
		signIn('operator');
		server.use(
			http.get('*/api/v1/status', () =>
				HttpResponse.json({
					server_time: new Date().toISOString(),
					v4: { heartbeat: null, settings: null },
					v3: { last_signal_at: { safe: null, moderate: null, aggressive: null } }
				})
			)
		);
		render(Page);
		expect(await screen.findByText('No heartbeat yet')).toBeTruthy();
		expect((await pauseButton()).getAttribute('aria-disabled')).toBe('true');
	});

	it('rows carry the right action', async () => {
		signIn('operator');
		render(Page);
		const triggered = mock.db.signals.find(
			(s) => s.source === 'bot-v4' && s.mode === 'moderate' && !s.shadow && s.status === 'triggered'
		)!;
		const pending = mock.db.signals.find(
			(s) => s.source === 'bot-v4' && s.mode === 'moderate' && !s.shadow && s.status === 'pending'
		)!;
		const trow = await screen.findByTestId(`signal-${triggered.id}`);
		expect(within(trow).getByRole('button', { name: 'Close at market' })).toBeTruthy();
		const prow = screen.getByTestId(`signal-${pending.id}`);
		expect(within(prow).getByRole('button', { name: 'Cancel' })).toBeTruthy();
		for (const row of screen.queryAllByTestId(/^signal-/))
			if (row.dataset.source === 'bot-v3') expect(within(row).queryByRole('button')).toBeNull();
	});

	it('owner gets a per-mode mute button; operator sees it disabled; no forward control', async () => {
		signIn('owner');
		const { unmount } = render(Page);
		const owner = (await screen.findAllByRole('button', { name: 'Mute in Telegram' })) as HTMLButtonElement[];
		expect(owner).toHaveLength(3);
		expect(owner[0].getAttribute('aria-disabled')).toBeNull();
		expect(screen.queryByText(/Forward to Telegram/)).toBeNull();
		unmount();
		signIn('operator');
		render(Page);
		const op = (await screen.findAllByRole('button', { name: 'Mute in Telegram' })) as HTMLButtonElement[];
		expect(op[0].getAttribute('aria-disabled')).toBe('true');
	});

	it('a muted mode shows Muted and an Unmute button', async () => {
		signIn('owner');
		mock.db.settings.muted_modes = ['safe'];
		mock.db.heartbeat.modes.safe.muted = true;
		render(Page);
		expect(await screen.findByRole('button', { name: 'Unmute' })).toBeTruthy();
		expect(screen.getByText('Muted')).toBeTruthy();
	});

	it('bias strip reads the heartbeat bias and dims when the bot is stale', async () => {
		signIn('viewer');
		const { unmount } = render(Page);
		const strip = await screen.findByTestId('bias-strip');
		expect(within(strip).getByText('D1 up')).toBeTruthy();
		expect(within(strip).getByText('H1 down')).toBeTruthy();
		expect(strip.dataset.dim).toBe('false');
		unmount();
		mock.stale = true;
		render(Page);
		expect((await screen.findByTestId('bias-strip')).dataset.dim).toBe('true');
		expect(screen.getByText(/not updating/)).toBeTruthy();
	});

	it('v3 card is frozen', async () => {
		signIn('viewer');
		render(Page);
		expect(await screen.findByText('Frozen — live status unavailable')).toBeTruthy();
	});

	it('the bot reply stays visible after Pause flips to Resume', async () => {
		signIn('operator');
		mock.commandDelayMs = 0;
		render(Page);
		await fireEvent.click(await pauseButton());
		await fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
		expect(await screen.findByRole('button', { name: 'Resume all' }, { timeout: 4000 })).toBeTruthy();
		expect(screen.getByText(/^Dijeda/)).toBeTruthy();
	});
});
