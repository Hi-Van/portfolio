export type StatusWord = 'idle' | 'thinking' | 'speaking' | 'responding';

const DOT: Record<StatusWord, string> = {
	idle: 'bg-line-strong',
	thinking: 'bg-data motion-safe:animate-status-pulse',
	speaking: 'bg-ink',
	responding: 'bg-ink',
};

/**
 * The line under the orb. The dot, the pulse, and the four-bar meter follow the
 * status word rather than the layout, because the panel can already be open
 * while the answer is still arriving.
 *
 * `speaking` means audio is actually playing. Muted, or a browser with no
 * `speechSynthesis`, is `responding` and the meter stays hidden.
 */
export function StatusLine({ word, note }: { word: StatusWord; note: string }) {
	const speaking = word === 'speaking';

	return (
		<p
			className="status mt-[18px] flex min-h-5 items-center gap-[9px] text-[11px] font-semibold tracking-[0.1em] text-subtle uppercase max-[861px]:mt-3.5"
			data-word={word}
		>
			<span
				aria-hidden="true"
				className={`status__dot size-[5px] rounded-[1px] transition-colors duration-200 ease-out motion-reduce:animate-none ${DOT[word]}`}
			/>
			<span className="status__word">{word}</span>
			<span
				aria-hidden="true"
				className={`meter h-2.5 items-end gap-[2px] ${
					speaking ? 'inline-flex' : 'hidden'
				}`}
			>
				<i
					className={`h-[3px] w-[3px] bg-ink motion-reduce:animate-none ${
						speaking ? 'animate-eq' : ''
					}`}
				/>
				<i
					className={`h-[3px] w-[3px] bg-ink motion-reduce:animate-none motion-reduce:h-1.5 ${
						speaking
							? 'animate-eq [animation-delay:100ms] [animation-duration:0.7s]'
							: ''
					}`}
				/>
				<i
					className={`h-[3px] w-[3px] bg-ink motion-reduce:animate-none motion-reduce:h-1.5 ${
						speaking
							? 'animate-eq [animation-delay:200ms] [animation-duration:1.05s]'
							: ''
					}`}
				/>
				<i
					className={`h-[3px] w-[3px] bg-ink motion-reduce:animate-none motion-reduce:h-1.5 ${
						speaking
							? 'animate-eq [animation-delay:50ms] [animation-duration:0.8s]'
							: ''
					}`}
				/>
			</span>
			<span className="status__note text-[12px] font-normal tracking-[0.02em] normal-case">
				{note}
			</span>
		</p>
	);
}
