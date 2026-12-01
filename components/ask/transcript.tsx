'use client';

import type { Turn } from '@/lib/ask/use-ask';
import type { AnswerPayload } from '@/worker/src/contract';

type TranscriptProps = {
	turns: Turn[];
	onRetry(question: string): void;
};

export function Meta({ who, time }: { who: 'bot' | 'you'; time?: string }) {
	const bot = who === 'bot';

	return (
		<div className="msg__meta mb-1 flex items-center gap-2">
			<span
				aria-hidden="true"
				className={
					bot
						? 'av av--bot grid size-[26px] shrink-0 place-items-center rounded-[4px] border border-line-strong bg-card pb-0.5 font-pixel text-[18px] leading-none text-data'
						: 'av av--you grid size-[26px] shrink-0 place-items-center rounded-[4px] border border-line-strong bg-card text-[12px] font-semibold text-subtle'
				}
			>
				{bot ? 'V' : 'Y'}
			</span>
			<span className="msg__name text-[13px] font-semibold text-ink">
				{bot ? "Van's agent" : 'you'}
			</span>
			{bot ? (
				<span className="msg__tag rounded-[4px] border border-line-strong px-[5px] py-px text-[9.5px] font-semibold tracking-[0.08em] text-subtle uppercase leading-[1.4]">
					bot
				</span>
			) : null}
			{time ? (
				<span className="msg__time text-[11px] text-subtle tabular-nums">
					{time}
				</span>
			) : null}
		</div>
	);
}

function Paragraphs({ lines }: { lines: string[] }) {
	return (
		<>
			{lines.map((line, index) => (
				<p
					key={`${index}-${line.slice(0, 12)}`}
					className="mb-2.5 max-w-[620px] last:mb-0"
				>
					{line}
				</p>
			))}
		</>
	);
}

function PayloadBody({ payload }: { payload: AnswerPayload }) {
	if (payload.kind === 'fit') {
		return (
			<>
				<Paragraphs lines={payload.intro} />
				<p className="mb-2.5 max-w-[620px]">
					{payload.role} at {payload.org}: {payload.score} of{' '}
					{payload.total} met
				</p>
				<ul className="mb-2.5 max-w-[620px] list-disc pl-5">
					{payload.rows.map((row, index) => (
						<li key={`${index}-${row.requirement.slice(0, 12)}`}>
							{row.requirement}
						</li>
					))}
				</ul>
				<Paragraphs lines={payload.closing} />
			</>
		);
	}

	return <Paragraphs lines={payload.paragraphs} />;
}

function TypingRow() {
	return (
		<article className="msg msg--bot py-2.5" data-typing="true">
			<Meta who="bot" />
			<div className="msg__body text-chat text-copy">
				<p className="typing inline-flex items-center gap-1 text-[13.5px] text-subtle">
					searching this site
					<span className="dots inline-flex gap-1" aria-hidden="true">
						<i className="size-1 rounded-[1px] bg-data" />
						<i className="size-1 rounded-[1px] bg-data" />
						<i className="size-1 rounded-[1px] bg-data" />
					</span>
				</p>
			</div>
		</article>
	);
}

export function Transcript({ turns, onRetry }: TranscriptProps) {
	return (
		<>
			{turns.map((turn) => {
				if (turn.role === 'typing') {
					return <TypingRow key={turn.id} />;
				}

				if (turn.role === 'error') {
					return (
						<article key={turn.id} className="msg msg--bot py-2.5">
							<Meta who="bot" time={turn.time} />
							<div className="msg__body text-chat text-copy">
								<p className="mb-2.5 max-w-[620px] last:mb-0">
									{turn.text}
								</p>
								<button
									type="button"
									onClick={() => onRetry(turn.retry)}
									className="inline-flex min-h-11 items-center rounded-control px-2 text-[13.5px] text-subtle transition-colors duration-150 ease-out hover:bg-tint hover:text-ink"
								>
									Try again
								</button>
							</div>
						</article>
					);
				}

				const bot = turn.role === 'bot';

				return (
					<article
						key={turn.id}
						className={
							bot ? 'msg msg--bot py-2.5' : 'msg msg--you py-2.5'
						}
					>
						<Meta who={bot ? 'bot' : 'you'} time={turn.time} />
						<div
							className={
								bot
									? 'msg__body text-chat text-copy'
									: 'msg__body text-chat text-ink'
							}
						>
							{bot ? (
								<PayloadBody payload={turn.payload} />
							) : (
								<Paragraphs lines={[turn.text]} />
							)}
						</div>
					</article>
				);
			})}
		</>
	);
}
