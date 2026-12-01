'use client';

import {
	type RefObject,
	useCallback,
	useEffect,
	useRef,
	useState,
} from 'react';
import type { AnswerPayload, ChatTurn } from '@/worker/src/contract';
import { type AskFailure, askAgent } from './client';

export type Turn =
	| { id: string; role: 'you'; text: string; time: string }
	| { id: string; role: 'bot'; payload: AnswerPayload; time: string }
	| { id: string; role: 'typing'; time: string }
	| { id: string; role: 'error'; text: string; retry: string; time: string };

const FAILURE_TEXT: Record<AskFailure, string> = {
	offline: 'I could not reach the agent.',
	'rate-limited': 'That is a lot of questions at once.',
	timeout: 'The agent took too long to answer.',
	server: 'The agent could not answer that.',
	'bad-response': 'The agent sent something I could not read.',
};

const HISTORY_LIMIT = 6;
const CONTENT_LIMIT = 1000;
const PIN_SLOP = 40;

const timeFormat = new Intl.DateTimeFormat('en-US', {
	hour: 'numeric',
	minute: '2-digit',
	timeZone: 'America/New_York',
});

function timeLabel(): string {
	return timeFormat.format(new Date());
}

/** True when the reader is within the pin slop of the transcript's bottom. */
function nearBottom(log: HTMLDivElement | null): boolean {
	if (!log) return true;

	return log.scrollHeight - log.scrollTop - log.clientHeight < PIN_SLOP;
}

/** The plain text of a payload, used when the exchange becomes model history. */
export function payloadText(payload: AnswerPayload): string {
	if (payload.kind === 'fit') {
		return [
			...payload.intro,
			`${payload.role} at ${payload.org}: ${payload.score} of ${payload.total} met`,
			...payload.rows.map((row) => row.requirement),
			...payload.closing,
		].join(' ');
	}

	return payload.paragraphs.join(' ');
}

function toChatTurns(turns: Turn[]): ChatTurn[] {
	const messages: ChatTurn[] = [];

	for (const turn of turns) {
		if (turn.role === 'you') {
			messages.push({ role: 'user', content: turn.text });
		} else if (turn.role === 'bot') {
			messages.push({
				role: 'assistant',
				content: payloadText(turn.payload),
			});
		}
	}

	return messages.slice(-HISTORY_LIMIT).map((message) => ({
		...message,
		content: message.content.slice(0, CONTENT_LIMIT),
	}));
}

export function useAsk(): {
	turns: Turn[];
	busy: boolean;
	history: string[];
	ask(text: string): void;
	retry(question: string): void;
	logRef: RefObject<HTMLDivElement | null>;
	onScroll(): void;
} {
	const [turns, setTurns] = useState<Turn[]>([]);
	const [busy, setBusy] = useState(false);
	const [history, setHistory] = useState<string[]>([]);

	const logRef = useRef<HTMLDivElement>(null);
	const turnsRef = useRef<Turn[]>([]);
	const busyRef = useRef(false);
	const requestRef = useRef(0);
	const pinnedRef = useRef(true);

	const run = useCallback((raw: string, record: boolean) => {
		const question = raw.trim();

		if (!question || busyRef.current) return;

		busyRef.current = true;
		setBusy(true);

		const requestId = requestRef.current + 1;
		requestRef.current = requestId;
		const typingId = `typing-${requestId}`;
		const stamp = timeLabel();
		const chatHistory = toChatTurns(turnsRef.current);

		pinnedRef.current = nearBottom(logRef.current);

		setTurns((previous) => {
			const next: Turn[] = [
				...previous,
				{
					id: `you-${requestId}`,
					role: 'you',
					text: question,
					time: stamp,
				},
				{ id: typingId, role: 'typing', time: stamp },
			];
			turnsRef.current = next;
			return next;
		});

		if (record) {
			setHistory((previous) => [...previous, question]);
		}

		askAgent({ question, history: chatHistory })
			.then((result) => {
				// A late response from an older request never replaces a newer row.
				if (requestRef.current !== requestId) return;

				const replacement: Turn = result.ok
					? {
							id: `bot-${requestId}`,
							role: 'bot',
							payload: result.payload,
							time: stamp,
						}
					: {
							id: `error-${requestId}`,
							role: 'error',
							text: FAILURE_TEXT[result.failure],
							retry: question,
							time: stamp,
						};

				setTurns((previous) => {
					const next = previous.map((turn) =>
						turn.id === typingId ? replacement : turn
					);
					turnsRef.current = next;
					return next;
				});

				busyRef.current = false;
				setBusy(false);
			})
			.catch(() => {
				// `askAgent` reports failures as a result, but a throw still has to
				// land in the transcript and free the composer rather than leave the
				// page busy forever.
				if (requestRef.current !== requestId) return;

				const replacement: Turn = {
					id: `error-${requestId}`,
					role: 'error',
					text: FAILURE_TEXT.server,
					retry: question,
					time: stamp,
				};

				setTurns((previous) => {
					const next = previous.map((turn) =>
						turn.id === typingId ? replacement : turn
					);
					turnsRef.current = next;
					return next;
				});

				busyRef.current = false;
				setBusy(false);
			});
	}, []);

	const ask = useCallback(
		(text: string) => {
			run(text, true);
		},
		[run]
	);

	const retry = useCallback(
		(question: string) => {
			run(question, false);
		},
		[run]
	);

	const onScroll = useCallback(() => {
		pinnedRef.current = nearBottom(logRef.current);
	}, []);

	useEffect(() => {
		// `turns` is the trigger: the updated rows are already in the DOM here.
		if (turns.length === 0 || !pinnedRef.current) return;

		const log = logRef.current;

		if (!log) return;

		log.scrollTop = log.scrollHeight;
	}, [turns]);

	useEffect(() => {
		const onPageShow = (event: PageTransitionEvent) => {
			if (event.persisted) location.reload();
		};

		window.addEventListener('pageshow', onPageShow);

		return () => window.removeEventListener('pageshow', onPageShow);
	}, []);

	return { turns, busy, history, ask, retry, logRef, onScroll };
}
