'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ASK_FAILURE, ASK_STARTERS } from '@/content/ask';
import type { AnswerPayload, ChatTurn } from '@/worker/src/contract';
import { hasPanel, payloadCaption } from './caption';
import { askAgent } from './client';
import type { Phase } from './phase';
import { useSpeech } from './use-speech';

const HISTORY_LIMIT = 6;
const THINKING_FLOOR_MS = 520;

/** The shortest a submit stays in `thinking`, so a fast answer never flickers. */
function wait(ms: number): Promise<void> {
	return new Promise((resolve) => {
		window.setTimeout(resolve, ms);
	});
}

function isLink(question: string): boolean {
	return /https?:\/\/[^\s]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}(?:\/[^\s]*)?/i.test(
		question
	);
}

export type AskStage = 'idle' | 'media';

/**
 * One answer at a time. A new question replaces the last entirely: there is no
 * transcript and no scrollback, by design.
 */
export function useAnswer(): {
	phase: Phase;
	stage: AskStage;
	caption: string;
	revealed: number;
	payload: AnswerPayload | null;
	note: string;
	starters: string[];
	asked: string[];
	muted: boolean;
	supported: boolean;
	toggleMute(): void;
	ask(question: string): void;
} {
	const speech = useSpeech();

	const [phase, setPhase] = useState<Phase>('idle');
	const [stage, setStage] = useState<AskStage>('idle');
	const [caption, setCaption] = useState('');
	const [revealed, setRevealed] = useState(0);
	const [payload, setPayload] = useState<AnswerPayload | null>(null);
	const [note, setNote] = useState('waiting for a question');
	const [starters, setStarters] = useState<string[]>([...ASK_STARTERS]);
	const [asked, setAsked] = useState<string[]>([]);

	const abort = useRef<AbortController | null>(null);
	const request = useRef(0);
	const exchanges = useRef<ChatTurn[]>([]);

	useEffect(
		() => () => {
			request.current += 1;
			abort.current?.abort();
			speech.stop();
		},
		[speech.stop]
	);

	const settle = useCallback((result: AnswerPayload) => {
		if (hasPanel(result)) {
			setStage('media');
			setNote(
				result.kind === 'fit'
					? 'fit check on the right'
					: 'figures on the right'
			);
		} else {
			setStage('idle');
			setNote('ask again to replace this');
		}

		setPhase('idle');
	}, []);

	const fail = useCallback((message: string) => {
		abort.current = null;
		setPhase('idle');
		setStage('idle');
		setPayload(null);
		setCaption(message);
		setRevealed(Number.MAX_SAFE_INTEGER);
		setStarters([...ASK_STARTERS]);
		setNote('ask again');
	}, []);

	const ask = useCallback(
		(raw: string) => {
			const question = raw.trim();

			if (question === '') {
				return;
			}

			speech.stop();
			abort.current?.abort();

			const controller = new AbortController();
			abort.current = controller;
			const mine = request.current + 1;
			request.current = mine;

			const history = exchanges.current;

			setCaption('');
			setRevealed(0);
			setPayload(null);
			setStage('idle');
			setStarters([]);
			setPhase('thinking');
			setNote(
				isLink(question) ? 'reading the posting' : 'reading this site'
			);
			setAsked((previous) => [...previous, question]);

			Promise.all([
				askAgent({ question, history, signal: controller.signal }),
				wait(THINKING_FLOOR_MS),
			])
				.then(([result]) => {
					if (mine !== request.current) {
						return;
					}

					if (!result.ok) {
						fail(ASK_FAILURE[result.failure]);
						return;
					}

					const answer = result.payload;
					const text = payloadCaption(answer);

					abort.current = null;
					setPayload(answer);
					setCaption(text);
					setRevealed(0);
					const exchange: ChatTurn[] = [
						...history,
						{ role: 'user', content: question },
						{ role: 'assistant', content: text },
					];
					exchanges.current = exchange.slice(-HISTORY_LIMIT);
					setStarters(
						answer.followUps.length > 0
							? answer.followUps
							: [...ASK_STARTERS]
					);

					if (text.trim() === '') {
						settle(answer);
						return;
					}

					let voice = false;

					voice = speech.speak(text, {
						onWord: setRevealed,
						onEnd: () => {
							if (mine === request.current) {
								settle(answer);
							}
						},
						onSilent: () => {
							if (mine !== request.current) return;
							setPhase('responding');
							setNote(
								speech.supported
									? 'sound off'
									: 'no voice in this browser'
							);
						},
					});

					if (voice) {
						setPhase('speaking');
						setNote('answer');
					}
				})
				.catch(() => {
					if (mine === request.current) {
						fail(ASK_FAILURE.server);
					}
				});
		},
		[fail, settle, speech]
	);

	return {
		phase,
		stage,
		caption,
		revealed,
		payload,
		note,
		starters,
		asked,
		muted: speech.muted,
		supported: speech.supported,
		toggleMute: speech.toggleMute,
		ask,
	};
}
