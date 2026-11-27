import { defineConfig } from 'vitest/config';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig(({ mode }) => ({
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			adapter: adapter({ fallback: 'index.html' })
		})
	],
	envPrefix: ['VITE_', 'PUBLIC_'],
	server: {
		proxy: { '/api': 'http://localhost:8080' }
	},
	resolve: mode === 'test' ? { conditions: ['browser'] } : undefined,
	test: {
		expect: { requireAssertions: true },
		environment: 'jsdom',
		css: { include: [/app\.css/] },
		include: ['src/**/*.{test,spec}.{js,ts}'],
		setupFiles: ['src/test-setup.ts']
	}
}));
