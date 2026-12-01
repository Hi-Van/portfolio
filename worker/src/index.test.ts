import { SELF } from 'cloudflare:test';
import { HttpResponse, http } from 'msw';
import { describe, expect, it } from 'vitest';
import { network } from '../test/network';
import { findLink, readRequestBody } from './index';

const ORIGIN = 'http://localhost:3100';
const MODEL_URL = 'https://model.test/v1/chat/completions';
const ASK_URL = 'https://example.com/ask';
const LINK_URL = 'https://linear.app/careers/role';

const PUBLIC_LINK_REFUSAL =
	'That link is not a public https address, so I did not open it. Paste the posting text instead.';
const OPEN_REFUSAL =
	'I could not open that link. It may need a login or block automated reads. Paste the text instead.';
const FOLLOW_UPS = [
	'What is your current role?',
	'What is the strongest system you have built?',
];

const ANSWER = {
	kind: 'answer',
	paragraphs: ['Software Engineer II, Growth at Atlassian since June 2025.'],
	intro: [],
	tool: '',
	score: 0,
	total: 0,
	role: '',
	org: '',
	rows: [],
	foot: '',
	assumed: '',
	closing: [],
	sourceIds: ['work-atlassian'],
	followUps: ['What is your current role?'],
};

const FIT = {
	kind: 'fit',
	paragraphs: [],
	intro: ['Read one page.'],
	tool: 'read 1 page',
	score: 1,
	total: 1,
	role: 'Senior Platform Engineer',
	org: 'Linear',
	rows: [
		{
			status: 'met',
			requirement: 'TypeScript platform work',
			evidence: 'Growth work at Atlassian',
			evidenceId: 'work-atlassian',
		},
	],
	foot: 'One requirement met.',
	assumed: '',
	closing: [],
	sourceIds: ['work-atlassian'],
	followUps: ['Want the gaps?'],
};

type PayloadBody = {
	id: string;
	payload: {
		kind: string;
		paragraphs?: string[];
		followUps?: string[];
	};
};

let ipCounter = 0;

/** A unique address per request, so one test never spends another's bucket. */
function nextIp(): string {
	ipCounter += 1;

	return `203.0.113.${ipCounter % 250}`;
}

type PostOptions = {
	ip?: string;
	contentType?: string;
	origin?: string | null;
};

function post(body: string, options: PostOptions = {}): Promise<Response> {
	const headers: Record<string, string> = {
		'cf-connecting-ip': options.ip ?? nextIp(),
	};

	if (options.origin !== null) {
		headers.origin = options.origin ?? ORIGIN;
	}

	if (options.contentType !== '') {
		headers['content-type'] = options.contentType ?? 'application/json';
	}

	return SELF.fetch('https://example.com/ask', {
		method: 'POST',
		headers,
		body,
	});
}

function postJson(body: unknown, options: PostOptions = {}): Promise<Response> {
	return post(JSON.stringify(body), options);
}

function preflight(origin: string | null): Promise<Response> {
	const headers: Record<string, string> = {
		'access-control-request-method': 'POST',
		'access-control-request-headers': 'content-type',
	};

	if (origin !== null) {
		headers.origin = origin;
	}

	return SELF.fetch(ASK_URL, { method: 'OPTIONS', headers });
}

function get(): Promise<Response> {
	return SELF.fetch(ASK_URL, {
		method: 'GET',
		headers: { origin: ORIGIN },
	});
}

/** Mocks the model and records each request body as raw text. */
function mockModel(flat: unknown): string[] {
	const calls: string[] = [];

	network.use(
		http.post(MODEL_URL, async ({ request }) => {
			calls.push(await request.text());

			return HttpResponse.json({
				choices: [{ message: { content: JSON.stringify(flat) } }],
			});
		})
	);

	return calls;
}

/** Mocks the model with a hard failure and records each call. */
function mockModelFailure(): string[] {
	const calls: string[] = [];

	network.use(
		http.post(MODEL_URL, () => {
			calls.push('call');

			return new HttpResponse(null, { status: 500 });
		})
	);

	return calls;
}

/** Mocks a page read and records the requested URL. */
function mockPage(html: string, url = LINK_URL): string[] {
	const calls: string[] = [];

	network.use(
		http.get(url, () => {
			calls.push(url);

			return HttpResponse.html(
				`<html><body><main><h1>${html}</h1></main></body></html>`
			);
		})
	);

	return calls;
}

describe('OPTIONS /ask', () => {
	it('returns 204 and the preflight headers for an allowed origin', async () => {
		const response = await preflight(ORIGIN);

		expect(response.status).toBe(204);
		expect(response.headers.get('access-control-allow-origin')).toBe(
			ORIGIN
		);
		expect(response.headers.get('access-control-allow-methods')).toContain(
			'POST'
		);
		expect(response.headers.get('access-control-allow-headers')).toContain(
			'content-type'
		);
		expect(response.headers.get('vary')).toContain('Origin');
	});

	it('rejects an unknown origin with 403 and no allow-origin header', async () => {
		const response = await preflight('https://evil.example');

		expect(response.status).toBe(403);
		expect(response.headers.get('access-control-allow-origin')).toBeNull();
	});
});

describe('POST /ask request checks', () => {
	it('rejects a method other than POST or OPTIONS', async () => {
		const response = await get();

		expect(response.status).toBe(405);
		expect(response.headers.get('allow')).toBe('POST, OPTIONS');
		expect(response.headers.get('content-type')).toContain(
			'application/json'
		);
	});

	it('rejects a body that is not JSON', async () => {
		const response = await post('not json');

		expect(response.status).toBe(400);
	});

	it('rejects a non-JSON content type', async () => {
		const response = await post('question=hello', {
			contentType: 'text/plain',
		});

		expect(response.status).toBe(415);
	});

	it('rejects a body over 8,192 bytes and accepts the cap', async () => {
		const over = await post('x'.repeat(8_193));
		const at = await post('x'.repeat(8_192));

		expect(over.status).toBe(413);
		expect(at.status).toBe(400);
	});

	it('rejects a chunked body over 8,192 bytes with no content-length', async () => {
		let sent = 0;
		const body = new ReadableStream<Uint8Array>({
			pull(controller) {
				if (sent === 32) {
					controller.close();
					return;
				}

				sent += 1;
				controller.enqueue(new Uint8Array(1_024).fill(0x78));
			},
		});

		const response = await SELF.fetch('https://example.com/ask', {
			method: 'POST',
			headers: {
				origin: ORIGIN,
				'content-type': 'application/json',
				'cf-connecting-ip': nextIp(),
			},
			body,
		});

		// The source had 32 KB to give. The reader cancelled at the cap, so the
		// request was never buffered in full.
		expect(sent).toBeLessThan(32);
		expect(response.status).toBe(413);
		expect(await response.json()).toEqual({ error: 'too-large' });
	});

	it('stops reading a chunked body once it passes the cap', async () => {
		let pulls = 0;
		const body = new ReadableStream<Uint8Array>({
			pull(controller) {
				pulls += 1;
				controller.enqueue(new Uint8Array(1_024).fill(0x78));
			},
		});

		const request = new Request('https://example.com/ask', {
			method: 'POST',
			body,
			headers: { 'content-type': 'application/json' },
		});

		const result = await readRequestBody(request);

		expect(result).toEqual({ ok: false, reason: 'too-large' });
		// 1 KB per pull: the ninth chunk crosses 8 KB. The stream is cancelled
		// there, so a body of any length costs no more than that.
		expect(pulls).toBeLessThan(16);
	});

	it('rejects an unknown origin before it reads the body', async () => {
		const response = await post('x'.repeat(8_193), {
			origin: 'https://evil.example',
		});

		expect(response.status).toBe(403);
		expect(response.headers.get('access-control-allow-origin')).toBeNull();
	});

	it('returns 404 for a path other than /ask and serves /ask/', async () => {
		mockModel(ANSWER);

		const other = await SELF.fetch('https://example.com/other', {
			method: 'POST',
			headers: {
				origin: ORIGIN,
				'content-type': 'application/json',
				'cf-connecting-ip': nextIp(),
			},
			body: 'x'.repeat(8_193),
		});

		expect(other.status).toBe(404);
		expect(await other.json()).toEqual({ error: 'not-found' });

		const trailing = await SELF.fetch('https://example.com/ask/', {
			method: 'POST',
			headers: {
				origin: ORIGIN,
				'content-type': 'application/json',
				'cf-connecting-ip': nextIp(),
			},
			body: JSON.stringify({ question: 'Where do you work?' }),
		});

		expect(trailing.status).toBe(200);
	});

	it('rejects a body without a question', async () => {
		const response = await postJson({});

		expect(response.status).toBe(400);
	});

	it('rejects a question over 2,000 characters', async () => {
		const response = await postJson({ question: 'x'.repeat(2_001) });

		expect(response.status).toBe(400);
	});

	it('rejects more than six history entries', async () => {
		const response = await postJson({
			question: 'Where do you work?',
			history: Array.from({ length: 7 }, () => ({
				role: 'user',
				content: 'hello',
			})),
		});

		expect(response.status).toBe(400);
	});
});

describe('POST /ask model', () => {
	it('returns the model payload with no-store and CORS headers', async () => {
		const calls = mockModel(ANSWER);

		const response = await postJson({ question: 'Where do you work?' });
		const body = (await response.json()) as PayloadBody;

		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(response.headers.get('vary')).toContain('Origin');
		expect(response.headers.get('access-control-allow-origin')).toBe(
			ORIGIN
		);
		expect(response.headers.get('content-type')).toContain(
			'application/json'
		);
		expect(body.id.length).toBeGreaterThan(0);
		expect(body.payload.kind).toBe('answer');
		expect(calls).toHaveLength(1);
	});

	it('maps a model 500 to 502', async () => {
		mockModelFailure();

		const response = await postJson({ question: 'Where do you work?' });

		expect(response.status).toBe(502);
		expect(await response.json()).toEqual({ error: 'model' });
	});

	it('maps a model payload that fails the parser to 502', async () => {
		mockModel({
			kind: 'html',
			paragraphs: ['Not a kind.'],
			sources: [],
			followUps: [],
		});

		const response = await postJson({ question: 'Where do you work?' });

		expect(response.status).toBe(502);
		expect(await response.json()).toEqual({ error: 'model' });
	});
});

describe('POST /ask link', () => {
	it('refuses a private address without calling the model', async () => {
		const calls = mockModel(ANSWER);

		const response = await postJson({
			question: 'Is https://127.0.0.1/x a fit?',
		});
		const body = (await response.json()) as PayloadBody;

		expect(response.status).toBe(200);
		expect(body.payload.kind).toBe('refusal');
		expect(body.payload.paragraphs).toEqual([PUBLIC_LINK_REFUSAL]);
		expect(body.payload.followUps).toEqual(FOLLOW_UPS);
		expect(calls).toHaveLength(0);
	});

	it('refuses a link that returns 403 without calling the model', async () => {
		const calls = mockModel(ANSWER);

		network.use(
			http.get(LINK_URL, () => new HttpResponse(null, { status: 403 }))
		);

		const response = await postJson({
			question: `Is ${LINK_URL} a fit?`,
		});
		const body = (await response.json()) as PayloadBody;

		expect(response.status).toBe(200);
		expect(body.payload.kind).toBe('refusal');
		expect(body.payload.paragraphs).toEqual([OPEN_REFUSAL]);
		expect(calls).toHaveLength(0);
	});

	it('refuses a bare domain with a port without fetching or calling the model', async () => {
		const calls = mockModel(ANSWER);
		const portPages = mockPage(
			'should not be read',
			'https://linear.app:8443/x'
		);
		const barePages = mockPage('should not be read', 'https://linear.app');

		const response = await postJson({
			question: 'Is linear.app:8443/x a fit?',
		});
		const body = (await response.json()) as PayloadBody;

		expect(response.status).toBe(200);
		expect(body.payload.kind).toBe('refusal');
		expect(body.payload.paragraphs).toEqual([PUBLIC_LINK_REFUSAL]);
		expect(portPages).toHaveLength(0);
		expect(barePages).toHaveLength(0);
		expect(calls).toHaveLength(0);
	});

	it('does not fetch a numeric-label domain', async () => {
		const calls = mockModel(ANSWER);
		const pages = mockPage('should not be read', 'https://2.0.dev');

		const response = await postJson({ question: 'version 2.0.dev is out' });
		const body = (await response.json()) as PayloadBody;

		expect(response.status).toBe(200);
		expect(body.payload.kind).toBe('answer');
		expect(pages).toHaveLength(0);
		expect(calls).toHaveLength(1);
	});

	it('reads a valid link and puts the page inside the posting block', async () => {
		const pageCalls = mockPage(
			'Senior Platform Engineer. TypeScript and platform work.'
		);
		const calls = mockModel(FIT);

		const response = await postJson({ question: `Is ${LINK_URL} a fit?` });
		const body = (await response.json()) as PayloadBody;

		expect(response.status).toBe(200);
		expect(body.payload.kind).toBe('fit');
		expect(pageCalls).toEqual([LINK_URL]);
		expect(calls).toHaveLength(1);
		expect(calls[0]).toContain('<posting');
		expect(calls[0]).toContain(`url=\\"${LINK_URL}\\"`);
		expect(calls[0]).toContain('Senior Platform Engineer');
	});

	it('treats a bare domain as a link and fetches it over https', async () => {
		const pageCalls = mockPage(
			'Senior Platform Engineer. TypeScript and platform work.'
		);
		const calls = mockModel(FIT);

		const response = await postJson({
			question: 'linear.app/careers/role — is this a fit?',
		});
		const body = (await response.json()) as PayloadBody;

		expect(response.status).toBe(200);
		expect(body.payload.kind).toBe('fit');
		expect(pageCalls).toEqual([LINK_URL]);
		expect(calls[0]).toContain(`url=\\"${LINK_URL}\\"`);
	});
	it('wraps the page with the resolved final URL after a redirect', async () => {
		const finalUrl = 'https://jobs.example.dev/role';

		network.use(
			http.get(
				LINK_URL,
				() =>
					new HttpResponse(null, {
						status: 302,
						headers: { location: finalUrl },
					})
			)
		);
		network.use(
			http.get(finalUrl, () =>
				HttpResponse.html(
					'<html><body><p>Redirected posting text.</p></body></html>'
				)
			)
		);
		const calls = mockModel(FIT);

		const response = await postJson({ question: `Is ${LINK_URL} a fit?` });
		const sent = JSON.parse(calls[0]) as {
			messages: { role: string; content: string }[];
		};
		const user = sent.messages[sent.messages.length - 1].content;

		expect(response.status).toBe(200);
		expect(user).toContain(`url="${finalUrl}"`);
		expect(user).toContain('Redirected posting text');
	});
});

describe('POST /ask rate limit', () => {
	it('returns 429 with Retry-After once the bucket is spent', async () => {
		mockModel(ANSWER);

		const responses: Response[] = [];

		for (let index = 0; index < 7; index += 1) {
			responses.push(
				await postJson(
					{ question: 'Where do you work?' },
					{ ip: '198.51.100.7' }
				)
			);
		}

		expect(
			responses.slice(0, 6).map((response) => response.status)
		).toEqual([200, 200, 200, 200, 200, 200]);

		const denied = responses[6];

		expect(denied.status).toBe(429);
		expect(denied.headers.get('retry-after')).toBe('60');
		expect(denied.headers.get('cache-control')).toBe('no-store');
	});
});

describe('findLink', () => {
	it('takes the scheme-less domain with its path', () => {
		expect(findLink('linear.app/careers/role — is this a fit?')).toBe(
			'https://linear.app/careers/role'
		);
	});

	it('does not take a prefix of a longer hostname', () => {
		expect(findLink('See foo.co.uk for the posting.')).toBeNull();
	});

	it('keeps a port so the guard can reject it', () => {
		expect(findLink('example.com:8080')).toBe('https://example.com:8080');
		expect(findLink('example.com:8443/careers/role')).toBe(
			'https://example.com:8443/careers/role'
		);
	});

	it('ignores a fully numeric registrable label', () => {
		expect(findLink('version 2.0.dev is out')).toBeNull();
	});

	it('trims sentence punctuation after a link', () => {
		expect(findLink('Is https://linear.app/careers/role?')).toBe(
			'https://linear.app/careers/role'
		);
	});

	it('returns null for a question without a link', () => {
		expect(findLink('Where do you work?')).toBeNull();
	});
});
