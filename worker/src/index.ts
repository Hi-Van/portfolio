import type { ChatTurn } from './contract';
import { corsHeaders, isAllowedOrigin } from './cors';
import type { Env } from './env';
import { askModel, ModelError } from './model';
import { buildMessages } from './prompt';
import { allowRequest } from './rate-limit';
import type { PageFailure, UrlRejection } from './url';
import { checkUrl, fetchPage } from './url';

const MAX_BODY_BYTES = 8_192;
const MAX_QUESTION_CHARS = 2_000;
const MAX_HISTORY = 6;
const MAX_HISTORY_CHARS = 1_000;
const RATE_LIMIT_RETRY_SECONDS = '60';

const FOLLOW_UPS = [
	'What is your current role?',
	'What is the strongest system you have built?',
];

type LinkFailure = UrlRejection | PageFailure;

const NOT_PUBLIC =
	'That link is not a public https address, so I did not open it. Paste the posting text instead.';
const NOT_OPENED =
	'I could not open that link. It may need a login or block automated reads. Paste the text instead.';

const REFUSALS: Record<LinkFailure, string> = {
	scheme: NOT_PUBLIC,
	credentials: NOT_PUBLIC,
	port: NOT_PUBLIC,
	host: NOT_PUBLIC,
	ip: NOT_PUBLIC,
	suffix: NOT_PUBLIC,
	length: NOT_PUBLIC,
	url: NOT_PUBLIC,
	status: NOT_OPENED,
	fetch: NOT_OPENED,
	redirect: NOT_OPENED,
	timeout: 'That link took too long to open. Paste the text instead.',
	'too-large':
		'That page is too large for me to read in one request. Paste the relevant text instead.',
	'content-type':
		'That link is not an HTML or text page, so I did not read it. Paste the text instead.',
	empty: 'That page had no readable text. Paste the posting instead.',
};

const EXPLICIT_URL = /https?:\/\/[^\s<>"']+/i;

/**
 * A bare domain the concept would treat as a link. The lookbehind stops a match
 * inside an email address or a longer hostname. The registrable label must hold
 * at least one letter, so a version string such as `2.0.dev` is not a link. The
 * first lookahead rejects a match that is only the prefix of a longer hostname
 * (`foo.co.uk` must not become `foo.co`), and the second allows a
 * sentence-ending period. The port and path are kept, so `checkUrl` sees and
 * rejects a non-443 port instead of the match silently dropping it.
 */
const BARE_DOMAIN =
	/(?<![\w@.-])(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*((?=[a-z0-9-]*[a-z])[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)\.(?:com|io|co|dev|app|ai|org)(?::\d{1,5})?(?![\w-])(?!\.\w)(\/[^\s<>"']*)?/i;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Drops sentence punctuation the reader typed after the link. */
function trimLink(value: string): string {
	return value.replace(/[.,;:!?)\]]+$/, '');
}

/** Returns the first link in the question, with a scheme, or `null`. */
export function findLink(question: string): string | null {
	const explicit = EXPLICIT_URL.exec(question);

	if (explicit !== null) {
		return trimLink(explicit[0]);
	}

	const bare = BARE_DOMAIN.exec(question);

	if (bare === null) {
		return null;
	}

	return `https://${trimLink(bare[0])}`;
}

type AskRequest = { question: string; history: ChatTurn[] };

function parseRequest(
	input: unknown
): { ok: true; value: AskRequest } | { ok: false } {
	if (!isRecord(input)) {
		return { ok: false };
	}

	const raw = input.question;

	if (typeof raw !== 'string') {
		return { ok: false };
	}

	const question = raw.trim();

	if (question.length === 0 || question.length > MAX_QUESTION_CHARS) {
		return { ok: false };
	}

	const history: ChatTurn[] = [];
	const rawHistory = input.history;

	if (rawHistory !== undefined) {
		if (!Array.isArray(rawHistory) || rawHistory.length > MAX_HISTORY) {
			return { ok: false };
		}

		for (const turn of rawHistory) {
			if (!isRecord(turn)) {
				return { ok: false };
			}

			const { role, content } = turn;

			if (role !== 'user' && role !== 'assistant') {
				return { ok: false };
			}

			if (
				typeof content !== 'string' ||
				content.length > MAX_HISTORY_CHARS
			) {
				return { ok: false };
			}

			history.push({ role, content });
		}
	}

	return { ok: true, value: { question, history } };
}

function jsonResponse(
	status: number,
	body: unknown,
	origin: string | null,
	allowed: string,
	extra: Record<string, string> = {}
): Response {
	const headers = corsHeaders(origin, allowed);

	headers.set('cache-control', 'no-store');
	headers.set('content-type', 'application/json; charset=utf-8');

	for (const [name, value] of Object.entries(extra)) {
		headers.set(name, value);
	}

	return new Response(JSON.stringify(body), { status, headers });
}

function preflightResponse(origin: string | null, allowed: string): Response {
	const headers = corsHeaders(origin, allowed);

	headers.set('access-control-allow-methods', 'POST, OPTIONS');
	headers.set('access-control-allow-headers', 'content-type');
	headers.set('access-control-max-age', '600');

	return new Response(null, { status: 204, headers });
}

function refusal(reason: LinkFailure, origin: string | null, allowed: string) {
	return jsonResponse(
		200,
		{
			id: crypto.randomUUID(),
			payload: {
				kind: 'refusal',
				paragraphs: [REFUSALS[reason]],
				sources: [],
				followUps: FOLLOW_UPS,
			},
		},
		origin,
		allowed
	);
}

function exceedsDeclaredLength(request: Request): boolean {
	const header = request.headers.get('content-length');

	if (header === null) {
		return false;
	}

	const size = Number.parseInt(header, 10);

	return Number.isFinite(size) && size > MAX_BODY_BYTES;
}

export type BodyRead =
	| { ok: true; text: string }
	| { ok: false; reason: 'too-large' | 'read' };

/**
 * Reads the body in chunks and stops as soon as it passes the cap, instead of
 * buffering whatever the caller sent. `content-length` is checked before this,
 * but a chunked request carries no length at all.
 */
export async function readRequestBody(request: Request): Promise<BodyRead> {
	const reader = request.body?.getReader();

	if (reader === undefined) {
		return { ok: true, text: '' };
	}

	const decoder = new TextDecoder('utf-8', {
		fatal: false,
		ignoreBOM: false,
	});
	const chunks: string[] = [];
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

			if (total > MAX_BODY_BYTES) {
				await reader.cancel().catch(() => undefined);
				return { ok: false, reason: 'too-large' };
			}

			chunks.push(decoder.decode(value, { stream: true }));
		}
	} catch {
		await reader.cancel().catch(() => undefined);
		return { ok: false, reason: 'read' };
	}

	chunks.push(decoder.decode());

	return { ok: true, text: chunks.join('') };
}

function isJsonContentType(request: Request): boolean {
	const header = request.headers.get('content-type');

	if (header === null) {
		return false;
	}

	const [mediaType] = header.split(';');

	return mediaType.trim().toLowerCase() === 'application/json';
}

async function route(
	request: Request,
	env: Env,
	origin: string | null,
	allowed: string
): Promise<Response> {
	const { pathname } = new URL(request.url);

	if (pathname !== '/ask' && pathname !== '/ask/') {
		return jsonResponse(404, { error: 'not-found' }, origin, allowed);
	}

	if (request.method === 'OPTIONS') {
		return preflightResponse(origin, allowed);
	}

	if (request.method !== 'POST') {
		return jsonResponse(405, { error: 'method' }, origin, allowed, {
			allow: 'POST, OPTIONS',
		});
	}

	if (!isJsonContentType(request)) {
		return jsonResponse(415, { error: 'media-type' }, origin, allowed);
	}

	if (exceedsDeclaredLength(request)) {
		return jsonResponse(413, { error: 'too-large' }, origin, allowed);
	}

	const body = await readRequestBody(request);

	if (!body.ok) {
		return body.reason === 'too-large'
			? jsonResponse(413, { error: 'too-large' }, origin, allowed)
			: jsonResponse(400, { error: 'bad-request' }, origin, allowed);
	}

	const raw = body.text;

	let input: unknown;

	try {
		input = JSON.parse(raw);
	} catch {
		return jsonResponse(400, { error: 'bad-request' }, origin, allowed);
	}

	const parsed = parseRequest(input);

	if (!parsed.ok) {
		return jsonResponse(400, { error: 'bad-request' }, origin, allowed);
	}

	const { question, history } = parsed.value;
	const ip = request.headers.get('cf-connecting-ip')?.trim();
	const allowedRequest = await allowRequest(
		env.ASK_RATE_LIMIT,
		ip !== undefined && ip.length > 0 ? ip : 'anonymous'
	);

	if (!allowedRequest) {
		return jsonResponse(429, { error: 'rate-limited' }, origin, allowed, {
			'retry-after': RATE_LIMIT_RETRY_SECONDS,
		});
	}

	let page: { url: string; text: string } | undefined;
	const link = findLink(question);

	if (link !== null) {
		const check = checkUrl(link);

		if (!check.ok) {
			return refusal(check.reason, origin, allowed);
		}

		const result = await fetchPage(check.url.toString());

		if (!result.ok) {
			return refusal(result.reason, origin, allowed);
		}

		page = { url: result.finalUrl, text: result.text };
	}

	const messages = buildMessages({ question, history, page });
	const payload = await askModel(env, messages);

	return jsonResponse(
		200,
		{ id: crypto.randomUUID(), payload },
		origin,
		allowed
	);
}

async function handle(request: Request, env: Env): Promise<Response> {
	const origin = request.headers.get('origin');
	const allowed = env.ALLOWED_ORIGINS ?? '';

	if (!isAllowedOrigin(origin, allowed)) {
		return jsonResponse(403, { error: 'forbidden' }, origin, allowed);
	}

	try {
		return await route(request, env, origin, allowed);
	} catch (error) {
		if (error instanceof ModelError) {
			console.error(`ask: model ${error.reason}`);

			return jsonResponse(502, { error: 'model' }, origin, allowed);
		}

		console.error(
			'ask: unexpected error',
			error instanceof Error ? error.name : 'unknown'
		);

		return jsonResponse(500, { error: 'server' }, origin, allowed);
	}
}

export default {
	fetch(request: Request, env: Env): Promise<Response> {
		return handle(request, env);
	},
};
