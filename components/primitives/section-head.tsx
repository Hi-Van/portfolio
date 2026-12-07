import type { ReactNode } from 'react';

type SectionHeadProps = {
	id: string;
	index: string;
	icon: ReactNode;
	label: string;
	note?: string;
};

export function SectionHead({
	id,
	index,
	icon,
	label,
	note,
}: SectionHeadProps) {
	return (
		<div
			data-section={id}
			className="section__head flex items-baseline justify-between gap-6 border-b border-line-strong pb-[18px] max-[521px]:flex-col max-[521px]:gap-1.5"
		>
			<div className="section__title flex items-center gap-3">
				<span
					aria-hidden="true"
					className="section__index translate-y-[-3px] font-pixel text-[18px] leading-none font-normal text-ink"
				>
					{index}
				</span>
				<h2
					id={id}
					className="label inline-flex items-center gap-2 text-micro font-medium tracking-[0.1em] text-subtle uppercase"
				>
					{icon}
					{label}
				</h2>
			</div>
			{note ? (
				<p className="section__note text-small text-subtle">{note}</p>
			) : null}
		</div>
	);
}
