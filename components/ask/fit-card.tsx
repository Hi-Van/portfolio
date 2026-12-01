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
	"fit__tag inline-flex items-center gap-1.5 whitespace-nowrap text-[10px] font-semibold tracking-[0.1em] uppercase before:size-[5px] before:rounded-[1px] before:bg-current before:content-[''] max-[520px]:self-start max-[520px]:pt-0.5";

// The phone grid drops to two tracks, so the evidence has to be placed in the
// second one explicitly; auto-placement would drop it under the status tag.
const EVIDENCE =
	'fit__ev text-[11.5px] whitespace-nowrap max-[520px]:col-start-2 max-[520px]:justify-self-start';
const EVIDENCE_LINK = `${EVIDENCE} text-data underline underline-offset-2 [text-decoration-color:color-mix(in_srgb,var(--data)_35%,transparent)]`;
const EVIDENCE_NONE = `${EVIDENCE} fit__ev--none text-subtle`;

/**
 * The fit check: the met count the Worker recomputed from the rows, the role it
 * was checked against, one row per requirement, and the assumption note.
 */
export function FitCard({ payload }: { payload: FitPayload }) {
	return (
		<div className="fit mt-0.5 mb-3.5 overflow-hidden rounded-surface border border-line-strong bg-card">
			<div className="fit__head flex items-start justify-between gap-4 px-5 pt-[18px] pb-4 max-[520px]:flex-col max-[520px]:gap-3 max-[520px]:px-4 max-[520px]:pt-4 max-[520px]:pb-3.5">
				<div className="fit__score flex items-baseline gap-2">
					<span className="fit__num font-pixel text-[40px] leading-none tracking-normal text-data">
						{payload.score}
					</span>
					<span className="fit__of max-w-[20ch] text-[12px] leading-[1.45] text-subtle">
						of {payload.total} requirements met outright
					</span>
				</div>
				<div className="fit__who text-right max-[520px]:text-left">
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
							className="fit__row grid grid-cols-[96px_minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 border-b border-line px-5 py-2.5 last:border-b-0 max-[520px]:grid-cols-[84px_minmax(0,1fr)] max-[520px]:gap-x-[10px] max-[520px]:gap-y-[3px] max-[520px]:px-4 max-[520px]:py-[9px]"
						>
							<span
								className={`${TAG} ${status.modifier} ${status.tone}`}
							>
								{status.label}
							</span>
							<span className="fit__req text-[14px] leading-[1.5] text-copy">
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

			<p className="fit__foot border-t border-line px-5 pt-3.5 pb-4 text-[12.5px] leading-[1.55] text-subtle max-[520px]:px-4 max-[520px]:pt-3 max-[520px]:pb-3.5">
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
