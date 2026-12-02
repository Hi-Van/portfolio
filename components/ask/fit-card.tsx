import type { AnswerPayload, FitStatus } from '@/worker/src/contract';

type FitPayload = Extract<AnswerPayload, { kind: 'fit' }>;

const STATUS: Record<
	FitStatus,
	{ label: string; modifier: string; tone: string }
> = {
	met: { label: 'met', modifier: 'fit__tag--met', tone: 'text-data' },
	partial: { label: 'partial', modifier: 'fit__tag--part', tone: 'text-ink' },
	gap: {
		label: 'not stated',
		modifier: 'fit__tag--gap',
		tone: 'text-assume',
	},
};

// One static string so Tailwind sees every class. The square is the concept's
// 5px marker, drawn as a pseudo-element in `currentColor`.
const TAG =
	"fit__tag inline-flex items-center gap-1.5 self-start whitespace-nowrap pt-0.5 text-[9.5px] font-semibold tracking-[0.1em] uppercase before:size-[5px] before:rounded-[1px] before:bg-current before:content-['']";

// The status column is 84px at every width, so the evidence sits in the second
// track under the requirement rather than in a third column that would not fit
// the 556px panel.
const EVIDENCE =
	'fit__ev col-start-2 justify-self-start text-[11px] whitespace-nowrap';
const EVIDENCE_LINK = `${EVIDENCE} text-data underline underline-offset-2 [text-decoration-color:color-mix(in_srgb,var(--data)_35%,transparent)]`;
const EVIDENCE_NONE = `${EVIDENCE} fit__ev--none text-subtle`;

/**
 * The fit check: the met count the Worker recomputed from the rows, the role it
 * was checked against, one row per requirement, and the assumption note.
 */
export function FitCard({ payload }: { payload: FitPayload }) {
	return (
		<div className="fit overflow-hidden rounded-surface border border-line-strong bg-card">
			<p className="fit__tool flex items-center gap-2 border-b border-line px-[18px] py-2 text-[11px] text-subtle max-[861px]:px-4">
				<span
					aria-hidden="true"
					className="size-[5px] shrink-0 rounded-[1px] bg-data"
				/>
				{payload.tool}
			</p>
			<div className="fit__head flex items-start justify-between gap-4 px-[18px] pt-4 pb-3.5 max-[861px]:flex-col max-[861px]:items-start max-[861px]:gap-2.5 max-[861px]:px-4">
				<div className="fit__score flex items-baseline gap-2">
					<span className="fit__num font-pixel text-[30px] leading-none tracking-normal text-data">
						{payload.score}
					</span>
					<span className="fit__of max-w-[20ch] text-[12px] leading-[1.45] text-subtle">
						of {payload.total} requirements met outright
					</span>
				</div>
				<div className="fit__who text-right max-[861px]:text-left">
					<p className="fit__role text-[13px] font-semibold leading-[1.4] text-ink">
						{payload.role}
					</p>
					<p className="fit__org mt-0.5 text-[11.5px] text-subtle">
						{payload.org}
					</p>
				</div>
			</div>

			<ul className="fit__rows m-0 list-none border-t border-line p-0">
				{payload.rows.map((row, index) => {
					const status = STATUS[row.status];

					return (
						<li
							key={`${index}-${row.requirement.slice(0, 12)}`}
							className="fit__row grid grid-cols-[84px_minmax(0,1fr)] items-baseline gap-x-3.5 gap-y-1 border-b border-line px-[18px] py-[9px] last:border-b-0 max-[861px]:px-4"
						>
							<span
								className={`${TAG} ${status.modifier} ${status.tone}`}
							>
								{status.label}
							</span>
							<span className="fit__req text-[13px] leading-[1.5] text-copy">
								{row.requirement}
							</span>
							{row.href ? (
								<a href={row.href} className={EVIDENCE_LINK}>
									{row.evidence}
								</a>
							) : (
								<span className={EVIDENCE_NONE}>
									{row.evidence}
								</span>
							)}
						</li>
					);
				})}
			</ul>

			<p className="fit__foot border-t border-line px-5 pt-3 pb-3.5 text-[12px] leading-[1.55] text-subtle max-[861px]:px-4">
				{payload.assumed ? (
					<>
						<span className="text-assume font-semibold">
							{payload.assumed}
						</span>{' '}
					</>
				) : null}
				{payload.foot}
			</p>
		</div>
	);
}
