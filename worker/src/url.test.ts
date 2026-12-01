import { describe, expect, it } from 'vitest';
import { checkUrl, extractText, fetchPage } from './url';

type FetchLike = typeof fetch;
type ScriptedFetch = { fetch: FetchLike; calls: () => number };

function fixedFetch(make: () => Response): FetchLike {
	return (async () => make()) as unknown as FetchLike;
}

function scriptedFetch(steps: (() => Response)[]): ScriptedFetch {
	let index = 0;

	return {
		calls: () => index,
		fetch: (async () => {
			const step = steps[Math.min(index, steps.length - 1)];
			index += 1;

			return step();
		}) as unknown as FetchLike,
	};
}

function response(
	body: string | ReadableStream<Uint8Array> | null,
	init: {
		status?: number;
		contentType?: string;
		headers?: Record<string, string>;
	} = {}
): Response {
	const headers: Record<string, string> = { ...init.headers };

	if (init.contentType !== undefined) {
		headers['content-type'] = init.contentType;
	}

	return new Response(body, { status: init.status ?? 200, headers });
}

function redirect(location: string): Response {
	return new Response(null, {
		status: 302,
		headers: { location },
	});
}

const PAGE = `<!doctype html>
<html>
	<head>
		<title>Careers</title>
		<script>window.tracked = true;</script>
		<style>.x { color: red; }</style>
	</head>
	<body>
		<header>Site header</header>
		<nav>Careers Home</nav>
		<main>
			<h1>Senior Engineer, Platform</h1>
			<p>Build the runtime that powers the inbox.</p>
		</main>
		<form><input name="q" /></form>
		<footer>Footer links</footer>
		<noscript>Turn on JavaScript</noscript>
	</body>
</html>`;

describe('checkUrl', () => {
	it('accepts an https page and keeps the path', () => {
		const check = checkUrl(
			'https://linear.app/careers/senior-engineer-platform'
		);

		expect(check.ok).toBe(true);

		if (!check.ok) {
			return;
		}

		expect(check.url.pathname).toBe('/careers/senior-engineer-platform');
	});

	it('accepts a bare origin', () => {
		expect(checkUrl('https://example.com').ok).toBe(true);
	});

	it('keeps the query and fragment', () => {
		const check = checkUrl('https://example.com/roles?team=platform#apply');

		expect(check.ok).toBe(true);

		if (!check.ok) {
			return;
		}

		expect(check.url.search).toBe('?team=platform');
		expect(check.url.hash).toBe('#apply');
	});

	it('trims surrounding whitespace', () => {
		const check = checkUrl('  https://example.com/roles  ');

		expect(check.ok).toBe(true);

		if (!check.ok) {
			return;
		}

		expect(check.url.href).toBe('https://example.com/roles');
	});

	it.each([
		'http://example.com',
		'ftp://example.com',
		'javascript:alert(1)',
		'file:///etc/passwd',
	])('rejects %s as a scheme', (input) => {
		expect(checkUrl(input)).toEqual({ ok: false, reason: 'scheme' });
	});

	it('rejects credentials', () => {
		expect(checkUrl('https://user:pass@example.com')).toEqual({
			ok: false,
			reason: 'credentials',
		});
	});

	it.each([
		'https://example.com:8080',
		'https://example.com:80',
	])('rejects %s as a port', (input) => {
		expect(checkUrl(input)).toEqual({ ok: false, reason: 'port' });
	});

	it('accepts the explicit https port', () => {
		expect(checkUrl('https://example.com:443/roles').ok).toBe(true);
	});

	it.each([
		'https://localhost',
		'https://foo.localhost',
		'https://foo.local',
		'https://foo.internal',
		'https://foo.home.arpa',
		'https://foo.onion',
	])('rejects the local name %s', (input) => {
		const check = checkUrl(input);

		expect(check.ok).toBe(false);

		if (check.ok) {
			return;
		}

		expect(['host', 'suffix']).toContain(check.reason);
	});

	it('rejects a host without a dot', () => {
		expect(checkUrl('https://intranet')).toEqual({
			ok: false,
			reason: 'host',
		});
	});

	it.each([
		'https://127.0.0.1',
		'https://10.0.0.1',
		'https://172.16.0.1',
		'https://192.168.1.1',
		'https://169.254.169.254',
		'https://0.0.0.0',
		'https://[::1]',
		'https://[::ffff:127.0.0.1]',
		'https://2130706433',
		'https://0x7f000001',
	])('rejects the literal %s', (input) => {
		expect(checkUrl(input)).toEqual({ ok: false, reason: 'ip' });
	});

	it('rejects a trailing dot', () => {
		expect(checkUrl('https://example.com.')).toEqual({
			ok: false,
			reason: 'host',
		});
	});

	it.each([
		'https://127.0.0.1.nip.io',
		'https://169.254.169.254.nip.io',
		'https://foo.localtest.me',
		'https://nip.io',
	])('rejects the wildcard-dns name %s', (input) => {
		expect(checkUrl(input)).toEqual({ ok: false, reason: 'host' });
	});

	it('rejects a link longer than 2048 characters', () => {
		const long = `https://example.com/${'a'.repeat(2048)}`;

		expect(long.length).toBeGreaterThan(2048);
		expect(checkUrl(long)).toEqual({ ok: false, reason: 'length' });
	});
});

describe('fetchPage', () => {
	it('reads an html page and drops script, nav, header, form, and footer', async () => {
		const result = await fetchPage('https://example.com/careers', {
			fetch: fixedFetch(() =>
				response(PAGE, { contentType: 'text/html; charset=utf-8' })
			),
		});

		expect(result.ok).toBe(true);

		if (!result.ok) {
			return;
		}

		expect(result.text).toContain('Senior Engineer, Platform');
		expect(result.text).toContain(
			'Build the runtime that powers the inbox.'
		);
		expect(result.text).not.toContain('window.tracked');
		expect(result.text).not.toContain('color: red');
		expect(result.text).not.toContain('Careers');
		expect(result.text).not.toContain('Careers Home');
		expect(result.text).not.toContain('Site header');
		expect(result.text).not.toContain('Footer links');
		expect(result.text).not.toContain('Turn on JavaScript');
		expect(result.contentType).toBe('text/html; charset=utf-8');
		expect(result.finalUrl).toBe('https://example.com/careers');
		expect(result.bytes).toBeGreaterThan(0);
	});

	it('collapses a plain text page', async () => {
		const result = await fetchPage('https://example.com/notes.txt', {
			fetch: fixedFetch(() =>
				response('Line one\n\n  Line two  ', {
					contentType: 'text/plain; charset=utf-8',
				})
			),
		});

		expect(result).toEqual({
			ok: true,
			text: 'Line one Line two',
			bytes: 22,
			contentType: 'text/plain; charset=utf-8',
			finalUrl: 'https://example.com/notes.txt',
		});
	});

	it('reports a non-success status', async () => {
		const result = await fetchPage('https://example.com/gone', {
			fetch: fixedFetch(() =>
				response('nope', { status: 403, contentType: 'text/html' })
			),
		});

		expect(result).toEqual({ ok: false, reason: 'status' });
	});

	it('reports an unsupported content type', async () => {
		const result = await fetchPage('https://example.com/paper', {
			fetch: fixedFetch(() =>
				response('%PDF-1.7', { contentType: 'application/pdf' })
			),
		});

		expect(result).toEqual({ ok: false, reason: 'content-type' });
	});

	it('reports a mixed-case content type as supported', async () => {
		const result = await fetchPage('https://example.com/shouty', {
			fetch: fixedFetch(() =>
				response('<p>Loud.</p>', {
					contentType: 'Text/HTML; charset=UTF-8',
				})
			),
		});

		expect(result.ok).toBe(true);

		if (!result.ok) {
			return;
		}

		expect(result.text).toBe('Loud.');
	});

	it('reports a declared body over 512000 bytes', async () => {
		const result = await fetchPage('https://example.com/big', {
			fetch: fixedFetch(
				() =>
					new Response('small', {
						headers: {
							'content-type': 'text/html',
							'content-length': '600000',
						},
					})
			),
		});

		expect(result).toEqual({ ok: false, reason: 'too-large' });
	});

	it('stops a stream that passes 512000 bytes without a length', async () => {
		const chunk = new Uint8Array(64 * 1024).fill(0x61);
		let sent = 0;

		const stream = new ReadableStream<Uint8Array>({
			pull(controller) {
				if (sent > 700_000) {
					controller.close();
					return;
				}

				sent += chunk.byteLength;
				controller.enqueue(chunk);
			},
		});

		const result = await fetchPage('https://example.com/stream', {
			fetch: fixedFetch(
				() =>
					new Response(stream, {
						headers: { 'content-type': 'text/html' },
					})
			),
		});

		expect(result).toEqual({ ok: false, reason: 'too-large' });
	});

	it('ignores a non-numeric content-length', async () => {
		const result = await fetchPage('https://example.com/odd-length', {
			fetch: fixedFetch(() =>
				response('<p>Small page.</p>', {
					contentType: 'text/html',
					headers: { 'content-length': 'unknown' },
				})
			),
		});

		expect(result.ok).toBe(true);
	});

	it('reports a timeout when the fetch aborts', async () => {
		const result = await fetchPage('https://example.com/slow', {
			fetch: (async () => {
				throw new DOMException(
					'The operation was aborted.',
					'AbortError'
				);
			}) as unknown as FetchLike,
		});

		expect(result).toEqual({ ok: false, reason: 'timeout' });
	});

	it('reports a timeout when the body stream aborts', async () => {
		const stream = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.error(
					new DOMException('The operation was aborted.', 'AbortError')
				);
			},
		});

		const result = await fetchPage('https://example.com/stalled', {
			fetch: fixedFetch(
				() =>
					new Response(stream, {
						headers: { 'content-type': 'text/html' },
					})
			),
		});

		expect(result).toEqual({ ok: false, reason: 'timeout' });
	});

	it('reports a network failure', async () => {
		const result = await fetchPage('https://example.com/down', {
			fetch: (async () => {
				throw new TypeError('fetch failed');
			}) as unknown as FetchLike,
		});

		expect(result).toEqual({ ok: false, reason: 'fetch' });
	});

	it('refuses a redirect to a private address', async () => {
		const script = scriptedFetch([() => redirect('https://127.0.0.1/')]);
		const result = await fetchPage('https://example.com/go', {
			fetch: script.fetch,
		});

		expect(result).toEqual({ ok: false, reason: 'redirect' });
		expect(script.calls()).toBe(1);
	});

	it('follows up to three redirects in four requests', async () => {
		const script = scriptedFetch([
			() => redirect('/two'),
			() => redirect('https://example.com/three'),
			() => redirect('https://example.com/four'),
			() => response('<p>Arrived.</p>', { contentType: 'text/html' }),
		]);
		const result = await fetchPage('https://example.com/one', {
			fetch: script.fetch,
		});

		expect(result.ok).toBe(true);
		expect(script.calls()).toBe(4);

		if (!result.ok) {
			return;
		}

		expect(result.text).toBe('Arrived.');
		expect(result.finalUrl).toBe('https://example.com/four');
	});

	it('refuses a fourth redirect', async () => {
		const script = scriptedFetch([
			() => redirect('https://example.com/two'),
			() => redirect('https://example.com/three'),
			() => redirect('https://example.com/four'),
			() => redirect('https://example.com/five'),
		]);
		const result = await fetchPage('https://example.com/one', {
			fetch: script.fetch,
		});

		expect(result).toEqual({ ok: false, reason: 'redirect' });
		expect(script.calls()).toBe(4);
	});

	it('reports a page with no visible text', async () => {
		const result = await fetchPage('https://example.com/blank', {
			fetch: fixedFetch(() =>
				response(
					'<html><body><script>void 0;</script><nav>Menu</nav></body></html>',
					{ contentType: 'text/html' }
				)
			),
		});

		expect(result).toEqual({ ok: false, reason: 'empty' });
	});

	it('caps the text at 20000 characters', async () => {
		const result = await fetchPage('https://example.com/long', {
			fetch: fixedFetch(() =>
				response(`<p>${'a'.repeat(25_000)}</p>`, {
					contentType: 'text/html',
				})
			),
		});

		expect(result.ok).toBe(true);

		if (!result.ok) {
			return;
		}

		expect(result.text.length).toBe(20_000);
	});

	it('does not cut an astral character in half at the cap', async () => {
		const body = `${'a'.repeat(19_999)}😀${'b'.repeat(5_000)}`;

		const result = await fetchPage('https://example.com/emoji', {
			fetch: fixedFetch(() =>
				response(`<p>${body}</p>`, { contentType: 'text/html' })
			),
		});

		expect(result.ok).toBe(true);

		if (!result.ok) {
			return;
		}

		expect(result.text.length).toBe(19_999);
	});

	it('refuses a link the guard rejects', async () => {
		const result = await fetchPage('https://127.0.0.1/', {
			fetch: fixedFetch(() =>
				response('<p>Local.</p>', { contentType: 'text/html' })
			),
		});

		expect(result).toEqual({ ok: false, reason: 'url' });
	});
});

describe('extractText', () => {
	it('collapses whitespace to single spaces', async () => {
		expect(
			await extractText('<p>  Senior   Engineer, </p>\n<p>Platform </p>')
		).toBe('Senior Engineer, Platform');
	});

	it('keeps two blocks from gluing together', async () => {
		expect(await extractText('<p>Senior</p><p>Engineer</p>')).toBe(
			'Senior Engineer'
		);
	});

	it('keeps the text before a self-closed skip element', async () => {
		expect(await extractText('<p>Before</p><svg/>')).toBe('Before');
	});

	it('keeps the text after a self-closed skip element', async () => {
		expect(await extractText('<p>Before</p><svg/><p>After</p>')).toBe(
			'Before After'
		);
	});

	it('keeps the text before an unclosed skip element', async () => {
		expect(await extractText('<p>Before</p><nav>Menu')).toBe('Before');
	});

	it('keeps the text before an unclosed skip element with markup inside', async () => {
		expect(await extractText('<p>Before</p><nav>Menu<p>After</p>')).toBe(
			'Before'
		);
	});
});
