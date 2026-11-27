import { cleanup } from '@testing-library/svelte';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from '#lib/mocks/server.ts';
import { resetMockState } from '#lib/mocks/state.ts';

// jsdom gaps used by layerchart
window.matchMedia ??= ((query: string) => ({
	matches: false,
	media: query,
	onchange: null,
	addListener: () => {},
	removeListener: () => {},
	addEventListener: () => {},
	removeEventListener: () => {},
	dispatchEvent: () => false
})) as typeof window.matchMedia;
globalThis.ResizeObserver ??= class {
	observe() {}
	unobserve() {}
	disconnect() {}
} as unknown as typeof ResizeObserver;

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
	cleanup();
	server.resetHandlers();
	resetMockState();
});
afterAll(() => server.close());
