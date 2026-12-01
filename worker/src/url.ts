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

const DROPPED_ELEMENTS =
	'script, style, noscript, svg, template, nav, footer, header, form, iframe';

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
	| 'empty';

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
	} catch {
		return { ok: false, reason: 'fetch' };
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
 * Collects the text nodes inside `body` while skipping elements that carry
 * chrome or code rather than content. `onEndTag` keeps the skip depth honest
 * for nested markup, so a `nav` inside `header` only counts once.
 *
 * HTMLRewriter fires nothing for the implied `body` of a bare fragment, so the
 * body reading is used only when the document carries a real `body` start tag;
 * otherwise the document reading stands in. A fragment has no head anyway.
 */
export async function extractText(html: string): Promise<string> {
	let skipDepth = 0;
	let hasBody = false;
	let bodyText = '';
	let documentText = '';

	const rewriter = new HTMLRewriter()
		.on(DROPPED_ELEMENTS, {
			element(element) {
				skipDepth += 1;
				element.onEndTag(() => {
					skipDepth -= 1;
				});
			},
		})
		.on('body', {
			element() {
				hasBody = true;
			},
			text(chunk) {
				if (skipDepth === 0) {
					bodyText += chunk.text;
				}
			},
		})
		.onDocument({
			text(chunk) {
				if (skipDepth === 0) {
					documentText += chunk.text;
				}
			},
		});

	await rewriter.transform(new Response(html)).text();

	return hasBody ? bodyText : documentText;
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
		return { ok: false, reason: 'fetch' };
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
		const isHtml = contentType.startsWith('text/html');
		const isText = contentType.startsWith('text/plain');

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
