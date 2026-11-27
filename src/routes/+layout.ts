export const ssr = false;
export const prerender = false;

let mockReady: Promise<unknown> | null = null;

export async function load() {
	// Statically replaced at build: with PUBLIC_API_MOCK=0 the mock is tree-shaken out.
	if (import.meta.env.PUBLIC_API_MOCK === '1') {
		mockReady ??= import('#lib/mocks/browser.ts').then(({ worker }) =>
			worker.start({ onUnhandledFrame: 'bypass', quiet: true })
		);
		await mockReady;
	}
	return {};
}
