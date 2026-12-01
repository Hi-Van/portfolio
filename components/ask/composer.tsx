'use client';

import { ArrowUp } from 'pixelarticons/react';
import {
	type FormEvent,
	type KeyboardEvent as ReactKeyboardEvent,
	useEffect,
	useRef,
	useState,
} from 'react';

type ComposerProps = {
	history: string[];
	busy: boolean;
	onSubmit(text: string): void;
};

export function Composer({ history, busy, onSubmit }: ComposerProps) {
	const [value, setValue] = useState('');
	const inputRef = useRef<HTMLInputElement>(null);
	const cursorRef = useRef(history.length);

	useEffect(() => {
		cursorRef.current = history.length;
	}, [history.length]);

	useEffect(() => {
		inputRef.current?.focus({ preventScroll: true });
	}, []);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== 'Escape') return;
			if (event.defaultPrevented) return;
			if (document.querySelector('[role="dialog"]')) return;

			location.assign('/');
		};

		document.addEventListener('keydown', onKeyDown);

		return () => document.removeEventListener('keydown', onKeyDown);
	}, []);

	const submit = (event: FormEvent<HTMLFormElement>) => {
		event.preventDefault();

		const question = value.trim();
		if (!question || busy) return;

		onSubmit(question);
		setValue('');
		cursorRef.current = history.length;
	};

	const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
		if (event.key === 'ArrowUp' && history.length > 0) {
			event.preventDefault();
			cursorRef.current = Math.max(
				0,
				Math.min(cursorRef.current, history.length) - 1
			);
			setValue(history[cursorRef.current] ?? '');
			return;
		}

		if (event.key === 'ArrowDown' && history.length > 0) {
			event.preventDefault();
			cursorRef.current = Math.min(history.length, cursorRef.current + 1);
			setValue(history[cursorRef.current] ?? '');
		}
	};

	return (
		<div className="dock flex-none border-t border-line bg-paper pb-[max(14px,env(safe-area-inset-bottom))]">
			<div className="chat mx-auto w-full max-w-[var(--chat)] px-[var(--chat-pad)]">
				<form
					autoComplete="off"
					onSubmit={submit}
					className="composer mx-auto mt-3.5 flex max-w-[var(--compose)] items-center gap-3"
				>
					<label htmlFor="q" className="sr-only">
						Ask a question
					</label>
					<input
						ref={inputRef}
						id="q"
						name="q"
						type="text"
						enterKeyHint="send"
						maxLength={2000}
						value={value}
						onChange={(event) => setValue(event.target.value)}
						onKeyDown={onKeyDown}
						placeholder="ask about me, or paste a job link..."
						className="field h-11 min-w-0 flex-1 rounded-control bg-card px-5 text-chat text-ink shadow-[inset_0_0_0_1px_var(--line-strong)] transition-shadow duration-150 ease-out placeholder:text-subtle focus:shadow-[inset_0_0_0_1px_var(--data)] focus:outline-none motion-reduce:transition-none max-[520px]:px-[18px]"
					/>
					<button
						type="submit"
						aria-label="Send"
						disabled={busy}
						className="send grid size-11 flex-none place-items-center rounded-control border border-line-inverse bg-ink text-paper transition-opacity duration-150 ease-out hover:opacity-[0.88] active:opacity-[0.76] disabled:opacity-50 motion-reduce:transition-none [&_svg]:size-4"
					>
						<ArrowUp
							width={16}
							height={16}
							aria-hidden="true"
							focusable="false"
						/>
					</button>
				</form>
				<p className="hint mt-2 text-micro text-subtle max-[520px]:hidden">
					Enter to send · esc to leave · it reads this site only
				</p>
				<noscript>
					<p className="mt-2 text-micro text-subtle">
						The agent needs JavaScript. Email contact@vansiriso.uk
						instead.
					</p>
				</noscript>
			</div>
		</div>
	);
}
