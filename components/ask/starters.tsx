import { ArrowRight } from 'pixelarticons/react';

/**
 * The openers, and after an answer the payload's own follow-ups. Hidden while a
 * question is in flight and while the panel is open.
 */
export function Starters({
	items,
	hidden,
	onAsk,
}: {
	items: string[];
	hidden: boolean;
	onAsk(question: string): void;
}) {
	if (hidden || items.length === 0) {
		return null;
	}

	return (
		<ul className="starts mt-[22px] w-full list-none border-y border-line p-0">
			{items.map((item) => (
				<li key={item} className="border-b border-line last:border-b-0">
					<button
						type="button"
						onClick={() => onAsk(item)}
						className="flex min-h-11 w-full items-center gap-2.5 rounded-control px-2 text-left text-[13.5px] text-subtle transition-colors duration-150 ease-out hover:bg-tint hover:text-ink focus-visible:bg-tint focus-visible:text-ink focus-visible:outline-none motion-reduce:transition-none"
					>
						<ArrowRight
							width={16}
							height={16}
							aria-hidden="true"
							focusable="false"
							className="size-4 shrink-0 text-data"
						/>
						<span>{item}</span>
					</button>
				</li>
			))}
		</ul>
	);
}
