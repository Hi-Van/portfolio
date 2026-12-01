import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	root: decodeURIComponent(new URL('.', import.meta.url).pathname),
	plugins: [
		cloudflareTest({
			remoteBindings: false,
			wrangler: {
				configPath: decodeURIComponent(
					new URL('./wrangler.toml', import.meta.url).pathname
				),
			},
			miniflare: {
				bindings: {
					OPENAI_API_KEY: 'test-key',
					OPENAI_BASE_URL: 'https://model.test/v1',
					OPENAI_MODEL: 'test-model',
					ALLOWED_ORIGINS: 'http://localhost:3100',
				},
			},
		}),
	],
	test: {
		include: ['src/**/*.test.ts'],
		setupFiles: ['./test/setup.ts'],
	},
});
