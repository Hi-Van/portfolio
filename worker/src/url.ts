/**
 * Guards a pasted link before the worker fetches it, then reads the page as
 * text. The guard is a deny list on purpose: the worker only ever wants a
 * public https page, so anything unusual is refused rather than allowed.
 */

const MAX_URL_CHARS = 2_048;
const MAX_BYTES = 512_000;
const MAX_TEXT_CHARS = 20_000;
const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 8_000;
const ALLOWED_PORT = '443';

const LOCAL_SUFFIXES = [
	'.localhost',
	'.local',
	'.internal',
	'.home.arpa',
	'.onion',
] as const;

/**
 * Services that resolve any name under them to an address in the name itself.
 * `127.0.0.1.nip.io` and `169.254.169.254.nip.io` are public hostnames whose
 * labels carry a private address, so the literal checks below never see them.
 */
const WILDCARD_DNS_SUFFIXES = [
	'.nip.io',
	'.sslip.io',
	'.xip.io',
	'.localtest.me',
	'.lvh.me',
	'.vcap.me',
	'.traefik.me',
] as const;

const DROPPED_ELEMENTS = [
	'script',
	'style',
	'noscript',
	'svg',
	'template',
	'nav',
	'footer',
	'header',
	'form',
	'iframe',
] as const;

const DROPPED_SELECTOR = DROPPED_ELEMENTS.join(', ');

/** Block-level boundaries become a space so two blocks never glue together. */
const BLOCK_SELECTOR = [
	'p',
	'div',
	'br',
	'hr',
	'li',
	'dt',
	'dd',
	'blockquote',
	'pre',
	'h1',
	'h2',
	'h3',
	'h4',
	'h5',
	'h6',
	'table',
	'caption',
	'tr',
	'td',
	'th',
	'thead',
	'tbody',
	'tfoot',
	'ul',
	'ol',
	'dl',
	'section',
	'article',
	'aside',
	'main',
	'figure',
	'figcaption',
	'details',
	'summary',
	'address',
].join(', ');

/**
 * `HTMLRewriter` throws "No end tag" when a skipped element is self-closed, so
 * the self-closed forms of the dropped tags are expanded before the pass. The
 * rewrite only feeds text extraction, so touching an attribute value that
 * happens to contain such a string is harmless.
 */
const SELF_CLOSED_DROPPED = new RegExp(
	`<(${DROPPED_ELEMENTS.join('|')})((?:\\s+(?:[^<>"']|"[^"]*"|'[^']*')*)?)\\s*/>`,
	'gi'
);

export type UrlRejection =
	| 'scheme'
	| 'credentials'
	| 'port'
	| 'host'
	| 'ip'
	| 'suffix'
	| 'length';

export type UrlCheck =
	| { ok: true; url: URL }
	| { ok: false; reason: UrlRejection };

export type PageFailure =
	| 'fetch'
	| 'status'
	| 'content-type'
	| 'too-large'
	| 'timeout'
	| 'redirect'
	| 'empty'
	| 'url';

export type PageResult =
	| {
			ok: true;
			text: string;
			bytes: number;
			contentType: string;
			finalUrl: string;
	  }
	| { ok: false; reason: PageFailure };

function reject(reason: UrlRejection): UrlCheck {
	return { ok: false, reason };
}

function looksLikeIpv4(hostname: string): boolean {
	const parts = hostname.split('.');

	if (parts.length !== 4) {
		return false;
	}

	return parts.every((part) => /^\d{1,3}$/.test(part) && Number(part) <= 255);
}

/**
 * `new URL` already turns `2130706433` and `0x7f000001` into a dotted IPv4
 * host, but a runtime that normalises differently must not slip through.
 */
function looksLikeNumberHost(hostname: string): boolean {
	return /^\d+$/.test(hostname) || /^0x/i.test(hostname);
}

/**
 * Refuses anything but a public https page. This is a hostname-string check:
 * the host is never resolved here. A custom DNS name that points at a private
 * address, and a wildcard-DNS name that encodes one, both pass a string check.
 * The wildcard services are denied by name below; a private address behind a
 * custom name is prevented by the Cloudflare runtime, which cannot reach a
 * private network from a Worker, not by this guard. See `worker/README.md`.
 */
export function checkUrl(raw: string): UrlCheck {
	const candidate = raw.trim();

	if (candidate.length > MAX_URL_CHARS) {
		return reject('length');
	}

	let url: URL;

	try {
		url = new URL(candidate);
	} catch {
		return reject('scheme');
	}

	if (url.protocol !== 'https:') {
		return reject('scheme');
	}

	if (url.username !== '' || url.password !== '') {
		return reject('credentials');
	}

	if (url.port !== '' && url.port !== ALLOWED_PORT) {
		return reject('port');
	}

	const hostname = url.hostname.toLowerCase();

	if (hostname.endsWith('.')) {
		return reject('host');
	}

	if (hostname.startsWith('[') || looksLikeIpv4(hostname)) {
		return reject('ip');
	}

	if (looksLikeNumberHost(hostname)) {
		return reject('ip');
	}

	if (hostname === 'localhost' || !hostname.includes('.')) {
		return reject('host');
	}

	if (LOCAL_SUFFIXES.some((suffix) => hostname.endsWith(suffix))) {
		return reject('suffix');
	}

	if (
		WILDCARD_DNS_SUFFIXES.some(
			(suffix) =>
				hostname === suffix.slice(1) || hostname.endsWith(suffix)
		)
	) {
		return reject('host');
	}

	return { ok: true, url };
}

function failureFor(error: unknown): PageFailure {
	if (error instanceof DOMException) {
		if (error.name === 'AbortError' || error.name === 'TimeoutError') {
			return 'timeout';
		}
	}

	if (error instanceof Error && error.name === 'AbortError') {
		return 'timeout';
	}

	return 'fetch';
}

function declaredLength(response: Response): number {
	const header = response.headers.get('content-length');

	if (header === null) {
		return 0;
	}

	const size = Number.parseInt(header, 10);

	if (!Number.isFinite(size)) {
		return 0;
	}

	return size;
}

function concatChunks(chunks: Uint8Array[]): Uint8Array {
	const total = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
	const merged = new Uint8Array(total);
	let offset = 0;

	for (const chunk of chunks) {
		merged.set(chunk, offset);
		offset += chunk.byteLength;
	}

	return merged;
}

/** Reads the body in chunks and gives up as soon as it passes the cap. */
async function readBody(
	response: Response
): Promise<
	{ ok: true; bytes: Uint8Array } | { ok: false; reason: PageFailure }
> {
	const reader = response.body?.getReader();

	if (reader === undefined) {
		return { ok: false, reason: 'empty' };
	}

	const chunks: Uint8Array[] = [];
	let total = 0;

	try {
		for (;;) {
			const { done, value } = await reader.read();

			if (done) {
				break;
			}

			if (value === undefined) {
				continue;
			}

			total += value.byteLength;

			if (total > MAX_BYTES) {
				await reader.cancel().catch(() => undefined);
				return { ok: false, reason: 'too-large' };
			}

			chunks.push(value);
		}
	} catch (error) {
		return { ok: false, reason: failureFor(error) };
	}

	return { ok: true, bytes: concatChunks(chunks) };
}

function collapse(value: string): string {
	return value.replace(/\s+/g, ' ').trim();
}

/** Truncates without leaving half of an astral character at the edge. */
function cap(value: string): string {
	const cut = value.slice(0, MAX_TEXT_CHARS);
	const last = cut.charCodeAt(cut.length - 1);

	if (last >= 0xd800 && last <= 0xdbff) {
		return cut.slice(0, -1);
	}

	return cut;
}

/**
 * Collects the text shown on the page, collapsed to single spaces.
 *
 * The first pass removes the elements that carry chrome or code rather than
 * content, and writes a space at each block boundary so two blocks never glue
 * together. Spaces are added structurally rather than between text chunks:
 * `HTMLRewriter` splits a single text node at stream boundaries, so joining
 * chunks with a space would break words apart.
 *
 * `HTMLRewriter` fires nothing for the implied `body` of a bare fragment, so
 * the body reading is used only when the document carries a real `body` start
 * tag; otherwise the document reading stands in. A fragment has no head anyway.
 */
export async function extractText(html: string): Promise<string> {
	const cleaned = await new HTMLRewriter()
		.on(DROPPED_SELECTOR, {
			element(element) {
				element.remove();
			},
		})
		.on(BLOCK_SELECTOR, {
			element(element) {
				element.before(' ', { html: false });
			},
		})
		.transform(
			new Response(html.replace(SELF_CLOSED_DROPPED, '<$1$2></$1>'))
		)
		.text();

	let hasBody = false;
	let bodyText = '';
	let documentText = '';

	await new HTMLRewriter()
		.on('body', {
			element() {
				hasBody = true;
			},
			text(chunk) {
				bodyText += chunk.text;
			},
		})
		.onDocument({
			text(chunk) {
				documentText += chunk.text;
			},
		})
		.transform(new Response(cleaned))
		.text();

	return collapse(hasBody ? bodyText : documentText);
}

function resolveLocation(
	location: string,
	base: URL
): { ok: true; url: URL } | { ok: false } {
	let next: URL;

	try {
		next = new URL(location, base);
	} catch {
		return { ok: false };
	}

	const check = checkUrl(next.toString());

	if (!check.ok) {
		return { ok: false };
	}

	return { ok: true, url: check.url };
}

export async function fetchPage(
	raw: string,
	deps?: { fetch?: typeof fetch }
): Promise<PageResult> {
	const check = checkUrl(raw);

	if (!check.ok) {
		return { ok: false, reason: 'url' };
	}

	const request = deps?.fetch ?? globalThis.fetch;
	let target = check.url;

	for (let hop = 0; ; hop += 1) {
		let response: Response;

		try {
			response = await request(target.toString(), {
				redirect: 'manual',
				signal: AbortSignal.timeout(TIMEOUT_MS),
				headers: { accept: 'text/html, text/plain;q=0.9' },
			});
		} catch (error) {
			return { ok: false, reason: failureFor(error) };
		}

		if (response.status >= 300 && response.status < 400) {
			const location = response.headers.get('location');

			if (location !== null) {
				if (hop >= MAX_REDIRECTS) {
					return { ok: false, reason: 'redirect' };
				}

				const next = resolveLocation(location, target);

				if (!next.ok) {
					return { ok: false, reason: 'redirect' };
				}

				target = next.url;
				continue;
			}
		}

		if (response.status < 200 || response.status > 299) {
			return { ok: false, reason: 'status' };
		}

		const contentType = response.headers.get('content-type') ?? '';
		const mediaType = contentType.trim().toLowerCase();
		const isHtml = mediaType.startsWith('text/html');
		const isText = mediaType.startsWith('text/plain');

		if (!isHtml && !isText) {
			return { ok: false, reason: 'content-type' };
		}

		if (declaredLength(response) > MAX_BYTES) {
			return { ok: false, reason: 'too-large' };
		}

		const body = await readBody(response);

		if (!body.ok) {
			return body;
		}

		const encoding = new TextDecoder('utf-8', {
			fatal: false,
			ignoreBOM: false,
		});
		const source = encoding.decode(body.bytes);
		const visible = isHtml ? await extractText(source) : source;
		const text = cap(collapse(visible));

		if (text.length === 0) {
			return { ok: false, reason: 'empty' };
		}

		return {
			ok: true,
			text,
			bytes: body.bytes.byteLength,
			contentType,
			finalUrl: target.toString(),
		};
	}
}
