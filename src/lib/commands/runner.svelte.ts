import { api, ApiError, unwrap } from '#lib/api/client.ts';
import type { Command, CommandRequest } from '#lib/api/types.ts';

export type Phase = 'idle' | 'submitting' | 'queued' | 'done' | 'failed' | 'expired' | 'error';

export const WAITING = 'Waiting for bot (≤ 1 min)';
export const BOT_DOWN = "Bot not running — commands won't execute";
const LOST = 'Lost contact with the server. Retrying…';

class CommandRunner {
	phase = $state<Phase>('idle');
	command = $state<Command | null>(null);
	message = $state<string | null>(null);
	#timer: ReturnType<typeof setTimeout> | null = null;
	#pollMs: number;

	constructor(pollMs: number) {
		this.#pollMs = pollMs;
	}

	async run(req: CommandRequest): Promise<void> {
		if (this.phase === 'submitting' || this.phase === 'queued') return;
		this.stop();
		this.phase = 'submitting';
		this.message = null;
		try {
			const { command } = await unwrap(api.POST('/commands', { body: req }));
			this.#apply(command);
		} catch (e) {
			this.phase = 'error';
			this.message = e instanceof ApiError ? e.message : 'Something went wrong';
		}
	}

	#apply(c: Command) {
		this.command = c;
		if (c.status === 'queued') {
			this.phase = 'queued';
			this.message = WAITING;
			this.#schedule();
		} else {
			this.phase = c.status;
			this.message = c.result?.message ?? null;
		}
	}

	#schedule() {
		this.#timer = setTimeout(() => this.#poll(), this.#pollMs);
	}

	async #poll() {
		this.#timer = null;
		const id = this.command?.id;
		if (id == null) return;
		try {
			const c = await unwrap(api.GET('/commands/{id}', { params: { path: { id } } }));
			if (this.command?.id !== id || this.phase !== 'queued') return; // stopped or reset meanwhile
			this.#apply(c);
		} catch (e) {
			if (this.command?.id !== id || this.phase !== 'queued') return;
			if (e instanceof ApiError && e.status === 401) return;
			this.message = LOST;
			this.#schedule();
		}
	}

	stop(): void {
		if (this.#timer) clearTimeout(this.#timer);
		this.#timer = null;
		if (this.phase === 'queued') this.phase = 'idle';
	}

	reset(): void {
		this.stop();
		this.phase = 'idle';
		this.command = null;
		this.message = null;
	}
}

export type { CommandRunner };

export function createCommandRunner(opts?: { pollMs?: number }): CommandRunner {
	return new CommandRunner(opts?.pollMs ?? 2000);
}
