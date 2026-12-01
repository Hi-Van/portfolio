import type { AnswerPayload, ParseResult } from './contract';
import { parseAnswerPayload } from './contract';
import { evidenceHref, resolveSources } from './corpus';
import type { Env } from './env';
import type { ModelMessage } from './prompt';
import { MODEL_SCHEMA } from './prompt';

const MAX_TOKENS = 1_200;
const MAX_CONTENT_CHARS = 64_000;
const TIMEOUT_MS = 25_000;

export type ModelErrorReason =
	| 'upstream'
	| 'timeout'
	| 'invalid-json'
	| 'invalid-payload'
	| 'empty'
	| 'too-large';

export class ModelError extends Error {
	readonly reason: ModelErrorReason;

	constructor(reason: ModelErrorReason) {
		super(`model: ${reason}`);
		this.name = 'ModelError';
		this.reason = reason;
	}
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** `resolveSources` needs strings, so anything else is dropped before it runs. */
function sourceIds(value: unknown): string[] {
	if (!Array.isArray(value)) {
		return [];
	}

	return value.filter((item): item is string => typeof item === 'string');
}

/**
 * A blank `assumed` means the model had nothing to add, which is the same as no
 * assumption at all. Anything that is not a string is passed through so the
 * contract rejects it rather than the adapter guessing.
 */
function assumed(value: unknown): unknown {
	return typeof value === 'string' && value.trim().length === 0
		? null
		: value;
}

/**
 * `evidenceId` becomes the row's link. A `gap` row describes something the site
 * does not show, so it never gets an href, and an unknown id resolves to
 * nothing. Malformed rows pass through untouched for the contract to reject.
 */
function rows(value: unknown): unknown {
	if (!Array.isArray(value)) {
		return value;
	}

	return value.map((item) => {
		if (!isRecord(item)) {
			return item;
		}

		const { status, requirement, evidence, evidenceId } = item;

		if (status === 'gap') {
			return { status, requirement, evidence };
		}

		return {
			status,
			requirement,
			evidence,
			href:
				typeof evidenceId === 'string'
					? evidenceHref(evidenceId)
					: null,
		};
	});
}

function metCount(value: unknown): number {
	if (!Array.isArray(value)) {
		return 0;
	}

	return value.filter((row) => isRecord(row) && row.status === 'met').length;
}

function rowCount(value: unknown): number {
	return Array.isArray(value) ? value.length : 0;
}

/**
 * The model returns one flat object with every field required. This maps it to
 * the wire payload: fact ids become links, unused fields are dropped per kind,
 * and `score` / `total` are recomputed from the rows so the fit card's count
 * always agrees with what it lists. The contract bounds every value.
 */
export function toAnswerPayload(raw: unknown): ParseResult<AnswerPayload> {
	if (!isRecord(raw)) {
		return { ok: false, error: 'payload: expected an object' };
	}

	const sources = resolveSources(sourceIds(raw.sourceIds));

	if (raw.kind === 'fit') {
		const mappedRows = rows(raw.rows);

		return parseAnswerPayload({
			kind: 'fit',
			intro: raw.intro,
			tool: raw.tool,
			score: metCount(mappedRows),
			total: rowCount(mappedRows),
			role: raw.role,
			org: raw.org,
			rows: mappedRows,
			foot: raw.foot,
			assumed: assumed(raw.assumed),
			closing: raw.closing,
			sources,
			followUps: raw.followUps,
		});
	}

	if (raw.kind === 'figures') {
		return parseAnswerPayload({
			kind: 'figures',
			intro: raw.intro,
			figures: raw.figures,
			note: raw.note,
			closing: raw.closing,
			sources,
			followUps: raw.followUps,
		});
	}

	return parseAnswerPayload({
		kind: raw.kind,
		paragraphs: raw.paragraphs,
		sources,
		followUps: raw.followUps,
	});
}

const RESPONSE_FORMAT = {
	type: 'json_schema',
	json_schema: {
		name: 'ask_response',
		strict: true,
		schema: MODEL_SCHEMA,
	},
};

/**
 * An abort or a timeout is the same outcome for the reader: it took too long.
 * Everything else is the provider's problem. `AbortSignal.timeout` keeps running
 * after `fetch` resolves, so the body reads use this too.
 */
function modelFailure(error: unknown): ModelErrorReason {
	const name =
		typeof error === 'object' && error !== null
			? (error as { name?: unknown }).name
			: undefined;

	if (name === 'AbortError' || name === 'TimeoutError') {
		return 'timeout';
	}

	return 'upstream';
}

/** The wire envelope, not the answer: `choices[0].message.content`. */
function contentOf(envelope: unknown): unknown {
	if (!isRecord(envelope)) {
		return undefined;
	}

	const choices = envelope.choices;

	if (!Array.isArray(choices) || choices.length === 0) {
		return undefined;
	}

	const [choice] = choices;

	if (!isRecord(choice) || !isRecord(choice.message)) {
		return undefined;
	}

	return choice.message.content;
}

async function send(
	env: Env,
	messages: ModelMessage[],
	request: typeof fetch,
	withSchema: boolean
): Promise<Response> {
	const url = `${env.OPENAI_BASE_URL.replace(/\/$/, '')}/chat/completions`;

	try {
		return await request(url, {
			method: 'POST',
			headers: {
				authorization: `Bearer ${env.OPENAI_API_KEY}`,
				'content-type': 'application/json',
			},
			body: JSON.stringify({
				model: env.OPENAI_MODEL,
				messages,
				max_tokens: MAX_TOKENS,
				...(withSchema ? { response_format: RESPONSE_FORMAT } : {}),
			}),
			signal: AbortSignal.timeout(TIMEOUT_MS),
		});
	} catch (error) {
		throw new ModelError(modelFailure(error));
	}
}

/**
 * Calls an OpenAI-compatible chat completions endpoint and validates what comes
 * back. Not every compatible provider supports `response_format`, so a 400 that
 * names the field gets one retry without it; the system prompt carries the shape
 * description that the schema would otherwise enforce.
 */
export async function askModel(
	env: Env,
	messages: ModelMessage[],
	deps?: { fetch?: typeof fetch }
): Promise<AnswerPayload> {
	const request = deps?.fetch ?? globalThis.fetch;

	let response = await send(env, messages, request, true);

	if (response.status === 400) {
		let body: string;

		try {
			body = await response.text();
		} catch (error) {
			throw new ModelError(modelFailure(error));
		}

		if (body.includes('response_format')) {
			response = await send(env, messages, request, false);
		}
	}

	if (response.status < 200 || response.status > 299) {
		throw new ModelError('upstream');
	}

	let envelope: unknown;

	try {
		envelope = await response.json();
	} catch (error) {
		throw new ModelError(modelFailure(error));
	}

	const content = contentOf(envelope);

	if (typeof content !== 'string' || content.length === 0) {
		throw new ModelError('empty');
	}

	if (content.length > MAX_CONTENT_CHARS) {
		throw new ModelError('too-large');
	}

	let payload: unknown;

	try {
		payload = JSON.parse(content);
	} catch {
		throw new ModelError('invalid-json');
	}

	const result = toAnswerPayload(payload);

	if (!result.ok) {
		throw new ModelError('invalid-payload');
	}

	return result.value;
}
