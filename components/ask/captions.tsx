/**
 * The answer as captions, and the accessible equivalent of the voice.
 *
 * Every word is in the DOM from the first frame with `opacity: 0`; the reveal
 * only flips that opacity, so a screen reader gets the whole answer at once
 * instead of a word-by-word announcement storm.
 */
export function Captions({
	text,
	revealed,
	media,
}: {
	text: string;
	revealed: number;
	media: boolean;
}) {
	const words = text.split(/\s+/).filter(Boolean);

	if (words.length === 0) {
		return null;
	}

	return (
		<div className="caps mt-[22px] flex w-full justify-center max-[861px]:mt-4">
			<output
				aria-live="polite"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: a long answer overflows this box on desktop; without a tab stop a keyboard reader cannot scroll it
				tabIndex={0}
				className={`cap block max-h-[34vh] focus-visible:shadow-[inset_0_0_0_2px_var(--data)] focus-visible:outline-none w-full max-w-[38ch] overflow-y-auto overscroll-contain text-cap text-copy transition-[font-size] duration-300 ease-out max-[861px]:max-h-none max-[861px]:overflow-visible ${
					media
						? 'text-[17px] leading-[1.55]'
						: 'text-cap leading-[1.5] max-[861px]:text-[18px]'
				}`}
			>
				{words.map((word, index) => (
					<span
						// biome-ignore lint/suspicious/noArrayIndexKey: the words are positional and the list is replaced, never reordered
						key={index}
						className="w opacity-0 transition-opacity duration-150 ease-out motion-reduce:transition-none data-[on=true]:opacity-100"
						data-on={index < revealed ? 'true' : undefined}
					>
						{index === 0 ? word : ` ${word}`}
					</span>
				))}
			</output>
		</div>
	);
}
