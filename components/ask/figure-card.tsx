import type { AnswerPayload } from '@/worker/src/contract';

type FiguresPayload = Extract<AnswerPayload, { kind: 'figures' }>;

/**
 * The measured figures, one per row. The number is the only pixel type on the
 * page, because it is the one value being compared.
 */
export function FigureCard({ payload }: { payload: FiguresPayload }) {
	return (
		<div className="figs overflow-hidden rounded-surface border border-line-strong bg-card">
			{payload.figures.map((figure, index) => (
				<div
					key={`${index}-${figure.value}`}
					className="figs__row grid grid-cols-[150px_minmax(0,1fr)] items-baseline gap-4 border-b border-line px-[18px] py-3.5 last:border-b-0 max-[861px]:grid-cols-1 max-[861px]:gap-1.5 max-[861px]:px-4"
				>
					<span className="figs__num min-w-0 truncate font-pixel text-[26px] leading-none tracking-normal text-data">
						{figure.value}
					</span>
					<span className="figs__label text-[12px] leading-[1.5] text-subtle">
						{figure.label}
					</span>
				</div>
			))}

			<p className="figs__note border-t border-line px-5 pt-3 pb-3.5 text-[12px] leading-[1.55] text-subtle max-[861px]:px-4">
				{payload.note}
			</p>
		</div>
	);
}
