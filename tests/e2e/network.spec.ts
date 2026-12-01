import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { ORIGIN } from './helpers';

test('network: a cold load touches only this origin and loads local woff2', async ({
	page,
}) => {
	const external: string[] = [];
	const failures: string[] = [];
	const fonts: string[] = [];

	page.on('request', (request) => {
		const url = request.url();

		if (!url.startsWith('http')) {
			return;
		}

		const parsed = new URL(url);

		if (parsed.origin !== ORIGIN) {
			external.push(url);
		}

		if (
			parsed.pathname.startsWith('/_next/static/media/') &&
			parsed.pathname.endsWith('.woff2')
		) {
			fonts.push(parsed.pathname);
		}
	});

	page.on('response', (response) => {
		const url = new URL(response.url());

		if (response.status() >= 400) {
			failures.push(`${response.status()} ${url.pathname}`);
		}
	});

	page.on('requestfailed', (request) => {
		const url = request.url();

		if (!url.startsWith('http')) {
			return;
		}

		const parsed = new URL(url);

		failures.push(`${request.failure()?.errorText} ${parsed.pathname}`);
	});

	await page.goto('/', { waitUntil: 'load' });
	await page.evaluate(() => document.fonts.ready);

	expect(
		external,
		`requests to other origins:\n${external.join('\n')}`
	).toEqual([]);
	expect(failures, `failed responses:\n${failures.join('\n')}`).toEqual([]);
	expect(fonts.length).toBeGreaterThan(0);
});

test('network: the built document names no font host', () => {
	const html = readFileSync(join(process.cwd(), 'out', 'index.html'), 'utf8');

	expect(html).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
	expect(html).not.toMatch(/https?:\/\/[^"']*\.woff2/);
});

test('network: the built ask document names no font host', () => {
	const path = join(process.cwd(), 'out', 'ask', 'index.html');

	expect(existsSync(path), `${path} exists (run npm run build)`).toBe(true);

	const html = readFileSync(path, 'utf8');

	expect(html).toContain('ask, or paste a job link');
	expect(html).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
	expect(html).not.toMatch(/https?:\/\/[^"']*\.woff2/);
});

test('network: a cold load of /ask/ calls no endpoint', async ({ page }) => {
	const calls: string[] = [];

	page.on('request', (request) => {
		if (!request.url().startsWith('http')) {
			return;
		}

		const url = new URL(request.url());

		if (url.pathname.endsWith('/ask')) {
			calls.push(`${request.method()} ${url.href}`);
		}
	});

	await page.goto('/ask/', { waitUntil: 'load' });
	await page.evaluate(() => document.fonts.ready);

	expect(
		calls,
		`requests to the ask endpoint on a cold load:\n${calls.join('\n')}`
	).toEqual([]);
});
