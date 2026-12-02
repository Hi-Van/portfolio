'use client';

import { ArrowUp, Volume2, VolumeX } from 'pixelarticons/react';
import {
	type FormEvent,
	type KeyboardEvent as ReactKeyboardEvent,
	useEffect,
	useRef,
	useState,
} from 'react';

type PromptDockProps = {
	asked: string[];
	muted: boolean;
	supported: boolean;
	onToggleMute(): void;
	onSubmit(text: string): void;
};

/**
 * Field, mute, send. All three are 44px, and the field draws its 1px edge as an
 * inset shadow: a border would make it 46.
 */
export function PromptDock({
	asked,
	muted,
	supported,
	onToggleMute,
	onSubmit,
}: PromptDockProps) {
	const [value, setValue] = useState('');
	const inputRef = useRef<HTMLInputElement>(null);
	const cursorRef = useRef(asked.length);

	useEffect(() => {
		cursorRef.current = asked.length;
	}, [asked.length]);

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
		if (!question) return;

		onSubmit(question);
		setValue('');
		cursorRef.current = asked.length;
	};

	const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
		if (event.key === 'ArrowUp' && asked.length > 0) {
			event.preventDefault();
			cursorRef.current = Math.max(
				0,
				Math.min(cursorRef.current, asked.length) - 1
			);
			setValue(asked[cursorRef.current] ?? '');
			return;
		}

		if (event.key === 'ArrowDown' && asked.length > 0) {
			event.preventDefault();
			cursorRef.current = Math.min(asked.length, cursorRef.current + 1);
			setValue(asked[cursorRef.current] ?? '');
		}
	};

	return (
		<div className="dock flex flex-none justify-center px-4 pt-3.5 pb-[max(16px,env(safe-area-inset-bottom))]">
			<form
				id="prompt"
				autoComplete="off"
				onSubmit={submit}
				className="flex w-full max-w-[var(--dock)] items-center gap-2.5"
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
					placeholder="ask, or paste a job link..."
					className="field h-11 min-w-0 flex-1 rounded-control bg-card px-[18px] text-[16px] leading-[1.5] text-ink shadow-[inset_0_0_0_1px_var(--line-strong)] transition-shadow duration-150 ease-out placeholder:text-subtle focus:shadow-[inset_0_0_0_1px_var(--data)] focus:outline-none motion-reduce:transition-none"
				/>
				<button
					type="button"
					onClick={onToggleMute}
					aria-pressed={muted}
					aria-label={
						muted ? 'Turn the voice on' : 'Turn the voice off'
					}
					title={muted ? 'Voice off' : 'Voice on'}
					disabled={!supported}
					className="ctl grid size-11 flex-none place-items-center rounded-control border border-[color-mix(in_srgb,var(--ink)_22%,transparent)] bg-transparent text-ink transition-colors duration-150 ease-out hover:bg-tint disabled:opacity-40 motion-reduce:transition-none"
				>
					{muted || !supported ? (
						<VolumeX
							width={16}
							height={16}
							aria-hidden="true"
							focusable="false"
						/>
					) : (
						<Volume2
							width={16}
							height={16}
							aria-hidden="true"
							focusable="false"
						/>
					)}
				</button>
				<button
					type="submit"
					aria-label="Send"
					className="send grid size-11 flex-none place-items-center rounded-control border border-line-inverse bg-ink text-paper transition-opacity duration-150 ease-out hover:opacity-[0.88] active:opacity-[0.76] motion-reduce:transition-none"
				>
					<ArrowUp
						width={16}
						height={16}
						aria-hidden="true"
						focusable="false"
					/>
				</button>
			</form>
			<noscript>
				<p className="mt-2 text-micro text-subtle">
					The agent needs JavaScript. Email contact@vansiriso.uk
					instead.
				</p>
			</noscript>
		</div>
	);
}
