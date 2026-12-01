import { describe, expect, it } from 'vitest';
import type { AnswerPayload, ParseResult } from './contract';
import type { Env } from './env';
import { askModel, ModelError, toAnswerPayload } from './model';
import type { ModelMessage } from './prompt';
import { MODEL_SCHEMA } from './prompt';

type JsonObject = Record<string, unknown>;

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
	sourceIds: ['work-atlassian', 'missing'],
	followUps: ['Which team are you on?'],
} satisfies JsonObject;

function fit(overrides: JsonObject = {}): JsonObject {
	return {
		kind: 'fit',
		paragraphs: [],
		intro: ['Read one page.'],
		tool: 'read 1 page',
		score: 2,
		total: 3,
		role: 'Senior Engineer',
		org: 'Linear',
		rows: [
			{
				status: 'met',
				requirement: 'TypeScript',
				evidence: 'Work at Atlassian',
				evidenceId: 'work-atlassian',
			},
			{
				status: 'partial',
				requirement: 'Kubernetes',
				evidence: 'Stack backend',
				evidenceId: 'stack-backend',
			},
			{
				status: 'gap',
				requirement: 'Rust',
				evidence: 'No Rust work.',
				evidenceId: 'work-atlassian',
			},
		],
		foot: 'One gap.',
		assumed: '',
		closing: [],
		sourceIds: ['work-atlassian', 'missing'],
		followUps: ['Want the gaps in detail?'],
		...overrides,
	};
}

function accepted(result: ParseResult<AnswerPayload>): AnswerPayload {
	if (!result.ok) {
		throw new Error(`expected ok, got: ${result.error}`);
	}

	return result.value;
}

function rejected(result: ParseResult<AnswerPayload>): string {
	if (result.ok) {
		throw new Error('expected a rejection');
	}

	return result.error;
}

describe('toAnswerPayload: answer', () => {
	it('maps source ids to sources and drops unknown ids', () => {
		const payload = accepted(toAnswerPayload(ANSWER));

		expect(payload).toEqual({
			kind: 'answer',
			paragraphs: ANSWER.paragraphs,
			sources: [{ label: 'work · atlassian', href: '/#work' }],
			followUps: ANSWER.followUps,
		});
	});

	it('rejects an answer with too many paragraphs', () => {
		const paragraphs = Array.from(
			{ length: 7 },
			(_, index) => `Paragraph ${index + 1}.`
		);

		expect(rejected(toAnswerPayload({ ...ANSWER, paragraphs }))).toBe(
			'payload: invalid paragraphs'
		);
	});

	it('rejects an unknown kind', () => {
		expect(rejected(toAnswerPayload({ ...ANSWER, kind: 'chatter' }))).toBe(
			'payload: unknown kind'
		);
	});

	it('rejects a value that is not an object', () => {
		expect(toAnswerPayload('not an object').ok).toBe(false);
	});
});

describe('toAnswerPayload: fit', () => {
	it('maps evidence ids to hrefs on met and partial rows', () => {
		const payload = accepted(toAnswerPayload(fit()));

		if (payload.kind !== 'fit') {
			throw new Error('expected a fit payload');
		}

		expect(payload.rows.map((row) => row.href)).toEqual([
			'/#work',
			'/#stack',
			undefined,
		]);
	});

	it('drops the href on a gap row that carries an evidence id', () => {
		const payload = accepted(toAnswerPayload(fit()));

		if (payload.kind !== 'fit') {
			throw new Error('expected a fit payload');
		}

		const gap = payload.rows[2];

		expect(gap.status).toBe('gap');
		expect('href' in gap).toBe(false);
	});

	it('normalizes a blank assumed field to null', () => {
		const payload = accepted(toAnswerPayload(fit({ assumed: '   ' })));

		if (payload.kind !== 'fit') {
			throw new Error('expected a fit payload');
		}

		expect(payload.assumed).toBeNull();
	});

	it('recomputes score and total from the rows', () => {
		const payload = accepted(toAnswerPayload(fit({ score: 4, total: 3 })));

		if (payload.kind !== 'fit') {
			throw new Error('expected a fit payload');
		}

		expect(payload.score).toBe(1);
		expect(payload.total).toBe(3);
	});

	it('returns ok: false when the recomputed total is out of range', () => {
		expect(
			rejected(toAnswerPayload(fit({ score: 4, total: 3, rows: [] })))
		).toBe('payload: invalid score');
	});
});

const ENV: Env = {
	OPENAI_BASE_URL: 'https://model.test/v1/',
	OPENAI_API_KEY: 'test-key',
	OPENAI_MODEL: 'test-model',
	ALLOWED_ORIGINS: 'http://localhost:3100',
};

const MESSAGES: ModelMessage[] = [
	{ role: 'system', content: 'Answer from the facts.' },
	{ role: 'user', content: 'Who is Van?' },
];

type RecordedCall = { url: string; init: RequestInit };

function recorder(handler: (call: number) => Response | Promise<Response>): {
	fetch: typeof fetch;
	calls: RecordedCall[];
} {
	const calls: RecordedCall[] = [];
	const fn = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const call = calls.length;

		calls.push({ url: String(input), init: init ?? {} });

		return handler(call);
	}) as unknown as typeof fetch;

	return { fetch: fn, calls };
}

function completion(content: unknown): Response {
	return new Response(
		JSON.stringify({ choices: [{ message: { content } }] })
	);
}

function abortError(): Error {
	const error = new Error('The operation was aborted.');
	error.name = 'AbortError';

	return error;
}

/** Headers arrive, then the body read fails mid-stream. */
function erroredBody(error: unknown, status = 200): Response {
	return new Response(
		new ReadableStream({
			start(controller) {
				controller.error(error);
			},
		}),
		{ status }
	);
}

function bodyOf(call: RecordedCall): JsonObject {
	return JSON.parse(String(call.init.body)) as JsonObject;
}

async function rejectionOf(promise: Promise<unknown>): Promise<ModelError> {
	try {
		await promise;
	} catch (error) {
		if (error instanceof ModelError) {
			return error;
		}

		throw error;
	}

	throw new Error('expected the adapter to throw');
}

describe('askModel: request', () => {
	it('returns the normalized payload for a 200 response', async () => {
		const { fetch } = recorder(() => completion(JSON.stringify(ANSWER)));
		const payload = await askModel(ENV, MESSAGES, { fetch });

		expect(payload).toEqual({
			kind: 'answer',
			paragraphs: ANSWER.paragraphs,
			sources: [{ label: 'work · atlassian', href: '/#work' }],
			followUps: ANSWER.followUps,
		});
	});

	it('posts to the chat completions path with the key, model, and schema', async () => {
		const { fetch, calls } = recorder(() =>
			completion(JSON.stringify(ANSWER))
		);

		await askModel(ENV, MESSAGES, { fetch });

		expect(calls).toHaveLength(1);

		const [call] = calls;
		const headers = new Headers(call.init.headers);
		const body = bodyOf(call);

		expect(call.url).toBe('https://model.test/v1/chat/completions');
		expect(call.init.method).toBe('POST');
		expect(headers.get('authorization')).toBe('Bearer test-key');
		expect(headers.get('content-type')).toBe('application/json');
		expect(body.model).toBe('test-model');
		expect(body.messages).toEqual(MESSAGES);
		expect(body.max_tokens).toBe(1200);
		expect(body.response_format).toEqual({
			type: 'json_schema',
			json_schema: {
				name: 'ask_response',
				strict: true,
				schema: MODEL_SCHEMA,
			},
		});
	});
});

describe('askModel: failures', () => {
	it('maps a 500 response to upstream', async () => {
		const { fetch } = recorder(() => new Response('boom', { status: 500 }));
		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('upstream');
	});

	it('retries once without response_format when a 400 names it', async () => {
		const { fetch, calls } = recorder((call) =>
			call === 0
				? new Response('{"error":"response_format is not supported"}', {
						status: 400,
					})
				: completion(JSON.stringify(ANSWER))
		);

		const payload = await askModel(ENV, MESSAGES, { fetch });

		expect(payload.kind).toBe('answer');
		expect(calls).toHaveLength(2);
		expect('response_format' in bodyOf(calls[0])).toBe(true);
		expect('response_format' in bodyOf(calls[1])).toBe(false);
		expect(bodyOf(calls[1]).messages).toEqual(MESSAGES);
	});

	it('maps a second 400 to upstream', async () => {
		const { fetch, calls } = recorder(
			() =>
				new Response('response_format is rejected', {
					status: 400,
				})
		);

		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('upstream');
		expect(calls).toHaveLength(2);
	});

	it('maps content that is not JSON to invalid-json', async () => {
		const { fetch } = recorder(() => completion('not json'));
		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('invalid-json');
	});

	it('maps JSON that fails the parser to invalid-payload', async () => {
		const { fetch } = recorder(() =>
			completion(JSON.stringify({ ...ANSWER, kind: 'chatter' }))
		);
		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('invalid-payload');
	});

	it('maps an empty content string to empty', async () => {
		const { fetch } = recorder(() => completion(''));
		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('empty');
	});

	it('maps content that is not a string to empty', async () => {
		const { fetch } = recorder(() => completion(null));
		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('empty');
	});

	it('maps content over 64,000 characters to too-large', async () => {
		const { fetch } = recorder(() => completion('x'.repeat(64_001)));
		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('too-large');
	});

	it('maps an abort to timeout', async () => {
		const { fetch } = recorder(() => {
			throw abortError();
		});
		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('timeout');
	});

	it('maps an abort while reading the envelope body to timeout', async () => {
		const { fetch } = recorder(() => erroredBody(abortError()));
		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('timeout');
	});

	it('maps an abort while probing the 400 body to timeout', async () => {
		const { fetch } = recorder(() => erroredBody(abortError(), 400));
		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('timeout');
	});

	it('maps a non-JSON envelope body to upstream', async () => {
		const { fetch } = recorder(() => new Response('not json'));
		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('upstream');
	});

	it('maps a network failure to upstream', async () => {
		const { fetch } = recorder(() => {
			throw new TypeError('fetch failed');
		});
		const error = await rejectionOf(askModel(ENV, MESSAGES, { fetch }));

		expect(error.reason).toBe('upstream');
	});
});
