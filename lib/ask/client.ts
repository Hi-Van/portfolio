import {
	type AnswerPayload,
	type ChatTurn,
	parseAskResponse,
} from '@/worker/src/contract';
import { ASK_ENDPOINT } from './config';

export type AskFailure =
	| 'offline'
	| 'rate-limited'
	| 'timeout'
	| 'server'
	| 'bad-response';

export type AskResult =
	| { ok: true; payload: AnswerPayload }
	| { ok: false; failure: AskFailure };

/**
 * The client ceiling. The Worker allows 8 s per page hop (up to three
 * redirects, so up to 32 s of page reads) plus 25 s for the model call, which
 * puts its worst case near 57 s. This ceiling sits above that, so the Worker's
 * own budget decides a slow request; see `worker/README.md`.
 */
const TIMEOUT_MS = 60_000;
const BODY_LIMIT = 8192;
const encoder = new TextEncoder();

function failed(failure: AskFailure): AskResult {
	return { ok: false, failure };
}

/** Drop the oldest turns until the serialized body fits the Worker's 8 KB cap. */
function withinBudget(question: string, history: ChatTurn[]): ChatTurn[] {
	const kept = [...history];

	while (
		kept.length > 0 &&
		encoder.encode(JSON.stringify({ question, history: kept })).byteLength >
			BODY_LIMIT
	) {
		kept.shift();
	}

	return kept;
}

export async function askAgent(input: {
	question: string;
	history: ChatTurn[];
	signal?: AbortSignal;
}): Promise<AskResult> {
	const timeout = AbortSignal.timeout(TIMEOUT_MS);
	const signal = input.signal
		? AbortSignal.any([input.signal, timeout])
		: timeout;

	const body = {
		question: input.question,
		history: withinBudget(input.question, input.history),
	};

	let response: Response;

	try {
		response = await fetch(ASK_ENDPOINT, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body),
			signal,
		});
	} catch {
		return failed(timeout.aborted ? 'timeout' : 'offline');
	}

	if (response.status === 429) {
		return failed('rate-limited');
	}

	if (!response.ok) {
		return failed('server');
	}

	let json: unknown;

	try {
		json = await response.json();
	} catch {
		return failed(timeout.aborted ? 'timeout' : 'bad-response');
	}

	const parsed = parseAskResponse(json);

	if (!parsed.ok) {
		return failed('bad-response');
	}

	return { ok: true, payload: parsed.value.payload };
}
