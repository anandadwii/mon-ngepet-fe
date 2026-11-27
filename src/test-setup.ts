import { cleanup } from '@testing-library/svelte';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from '#lib/mocks/server.ts';
import { resetMockState } from '#lib/mocks/state.ts';

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
	cleanup();
	server.resetHandlers();
	resetMockState();
});
afterAll(() => server.close());
