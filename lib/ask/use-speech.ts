'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type SpeakHandlers = {
	/** How many words should be visible. Never goes backwards. */
	onWord(count: number): void;
	onEnd(): void;
	/** The answer is not being voiced: muted, unsupported, or the voice went quiet. */
	onSilent?(): void;
};

const MAX_CHUNK_CHARS = 200;
const FALLBACK_MS = 62;
const REDUCED_MS = 40;
const FASTEST_MS = 20;
const BUDGET_MS = 11_000;
const WATCHDOG_MS = 2_500;

function canSpeak(): boolean {
	return (
		typeof window !== 'undefined' &&
		'speechSynthesis' in window &&
		typeof window.SpeechSynthesisUtterance === 'function'
	);
}

/**
 * A synthesiser with no installed voice accepts `speak()` and says nothing, so
 * it must not claim to be speaking. A headless browser and a Linux box without
 * a speech service both land here.
 */
function hasVoice(): boolean {
	return canSpeak() && window.speechSynthesis.getVoices().length > 0;
}

function wordCount(text: string): number {
	return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Splits on sentence ends and packs to a character cap. Chrome is known to drop
 * the end of a long utterance, and a lost `onend` would strand the page in
 * `speaking` and never open the panel.
 */
function chunks(text: string): { text: string; start: number }[] {
	const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text];
	const parts: string[] = [];

	// One unpunctuated sentence can still exceed the cap, so split it again on
	// spaces before packing.
	for (const sentence of sentences) {
		if (sentence.length <= MAX_CHUNK_CHARS) {
			parts.push(sentence);
			continue;
		}

		let rest = sentence;

		while (rest.length > MAX_CHUNK_CHARS) {
			let cut = rest.lastIndexOf(' ', MAX_CHUNK_CHARS);

			if (cut <= 0) {
				cut = MAX_CHUNK_CHARS;
			}

			parts.push(rest.slice(0, cut + 1));
			rest = rest.slice(cut + 1);
		}

		if (rest.length > 0) {
			parts.push(rest);
		}
	}

	const out: { text: string; start: number }[] = [];

	let buffer = '';
	let start = 0;
	let cursor = 0;

	for (const part of parts) {
		if (
			buffer.length > 0 &&
			buffer.length + part.length > MAX_CHUNK_CHARS
		) {
			out.push({ text: buffer, start });
			buffer = '';
			start = cursor;
		}

		if (buffer.length === 0) {
			start = cursor;
		}

		buffer += part;
		cursor += part.length;
	}

	if (buffer.length > 0) {
		out.push({ text: buffer, start });
	}

	return out;
}

/**
 * The browser's speech queue, plus the caption reveal it drives.
 *
 * `speaking` is only ever reported from here when audio is really playing. When
 * it is muted, unsupported, or silent, the reveal runs on a timer instead, at
 * an interval that keeps a long answer inside about eleven seconds.
 */
export function useSpeech() {
	const [muted, setMuted] = useState(false);
	const [supported, setSupported] = useState(false);
	const mutedRef = useRef(false);

	const token = useRef(0);
	const timer = useRef<number | null>(null);
	const watchdog = useRef<number | null>(null);
	const active = useRef<{
		text: string;
		count: number;
		total: number;
		interval: number;
		handlers: SpeakHandlers;
	} | null>(null);

	useEffect(() => {
		if (!canSpeak()) {
			setSupported(false);
			return;
		}

		const synth = window.speechSynthesis;
		const update = () => setSupported(hasVoice());

		update();

		if (typeof synth.addEventListener !== 'function') {
			return;
		}

		synth.addEventListener('voiceschanged', update);

		return () => synth.removeEventListener('voiceschanged', update);
	}, []);

	useEffect(() => {
		mutedRef.current = muted;
	}, [muted]);

	const clearTimer = useCallback(() => {
		if (timer.current !== null) {
			window.clearInterval(timer.current);
			timer.current = null;
		}

		if (watchdog.current !== null) {
			window.clearTimeout(watchdog.current);
			watchdog.current = null;
		}
	}, []);

	const runTimer = useCallback(
		(
			from: number,
			total: number,
			interval: number,
			handlers: SpeakHandlers
		) => {
			const mine = token.current;
			let count = from;

			clearTimer();

			timer.current = window.setInterval(() => {
				if (mine !== token.current) {
					clearTimer();
					return;
				}

				count += 1;
				handlers.onWord(count);

				if (active.current) {
					active.current.count = count;
				}

				if (count >= total) {
					clearTimer();
					handlers.onEnd();
				}
			}, interval);
		},
		[clearTimer]
	);

	const stop = useCallback(() => {
		token.current += 1;
		active.current = null;
		clearTimer();

		if (canSpeak()) {
			window.speechSynthesis.cancel();
		}
	}, [clearTimer]);

	const speak = useCallback(
		(text: string, handlers: SpeakHandlers): boolean => {
			stop();

			const total = wordCount(text);

			if (total === 0) {
				handlers.onEnd();
				return false;
			}

			const pace = window.matchMedia('(prefers-reduced-motion: reduce)')
				.matches
				? REDUCED_MS
				: FALLBACK_MS;
			const interval = Math.min(
				pace,
				Math.max(FASTEST_MS, BUDGET_MS / total)
			);

			active.current = { text, count: 0, total, interval, handlers };

			if (mutedRef.current || !hasVoice()) {
				handlers.onSilent?.();
				handlers.onWord(0);
				runTimer(0, total, interval, handlers);
				return false;
			}

			const synth = window.speechSynthesis;
			const mine = token.current;
			const parts = chunks(text);
			const last = parts.length - 1;

			const armWatchdog = () => {
				if (watchdog.current !== null) {
					window.clearTimeout(watchdog.current);
				}

				watchdog.current = window.setTimeout(() => {
					if (mine !== token.current) return;

					const current = active.current;

					if (!current) return;

					// Invalidate first: a cancelled utterance can still deliver
					// `end`, and that must not count as a finished answer.
					token.current += 1;
					synth.cancel();
					current.handlers.onSilent?.();
					runTimer(
						current.count,
						current.total,
						current.interval,
						current.handlers
					);
				}, WATCHDOG_MS);
			};

			parts.forEach((part, index) => {
				const utterance = new window.SpeechSynthesisUtterance(
					part.text
				);
				const offset = wordCount(text.slice(0, part.start));

				utterance.lang = 'en-US';
				utterance.rate = 1.04;
				utterance.pitch = 1;

				utterance.onboundary = (event) => {
					if (mine !== token.current) return;

					const current = active.current;

					if (!current) return;

					armWatchdog();

					const upto =
						offset +
						wordCount(part.text.slice(0, event.charIndex ?? 0)) +
						1;

					if (upto <= current.count) return;

					current.count = Math.min(current.total, upto);
					current.handlers.onWord(current.count);
				};

				utterance.onstart = () => {
					if (mine !== token.current) return;
					armWatchdog();
				};

				utterance.onerror = () => {
					if (mine !== token.current) return;

					const current = active.current;

					if (!current) return;

					token.current += 1;
					synth.cancel();
					current.handlers.onSilent?.();
					runTimer(
						current.count,
						current.total,
						current.interval,
						current.handlers
					);
				};

				utterance.onend = () => {
					if (mine !== token.current || index !== last) return;

					const current = active.current;

					if (!current) return;

					clearTimer();
					current.count = current.total;
					current.handlers.onWord(current.total);
					current.handlers.onEnd();
				};

				synth.speak(utterance);
			});

			handlers.onWord(0);
			armWatchdog();

			return true;
		},
		[clearTimer, runTimer, stop]
	);

	const toggleMute = useCallback(() => {
		const next = !mutedRef.current;
		mutedRef.current = next;
		setMuted(next);

		if (next) {
			// The voice stops mid-sentence. Invalidate the utterance first: a
			// cancelled one can still deliver `end`, and the page must not treat
			// that as a finished answer. Then the caption continues from here and
			// the status stops claiming to speak.
			const current = active.current;

			token.current += 1;

			if (canSpeak()) {
				window.speechSynthesis.cancel();
			}

			if (!current) {
				return;
			}

			current.handlers.onSilent?.();
			runTimer(
				current.count,
				current.total,
				current.interval,
				current.handlers
			);
		}
	}, [runTimer]);

	const audible = supported && !muted;

	return { supported, muted, audible, toggleMute, speak, stop };
}
