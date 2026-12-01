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

const TIMEOUT_MS = 30_000;

function failed(failure: AskFailure): AskResult {
	return { ok: false, failure };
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

	let response: Response;

	try {
		response = await fetch(ASK_ENDPOINT, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				question: input.question,
				history: input.history,
			}),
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
