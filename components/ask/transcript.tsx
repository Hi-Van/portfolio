'use client';

import { ArrowRight } from 'pixelarticons/react';
import { Fragment } from 'react';
import type { Turn } from '@/lib/ask/use-ask';
import type { AnswerPayload, Source } from '@/worker/src/contract';
import { FitCard } from './fit-card';
import { Message, Meta } from './message';

type TranscriptProps = {
	turns: Turn[];
	onAsk(question: string): void;
	onRetry(question: string): void;
};

const DECORATION =
	'[text-decoration-color:color-mix(in_srgb,var(--data)_35%,transparent)]';

// The concept's pulse: 1s ease-in-out between 0.25 and 1, offset per dot. The
// base opacity is the keyframe's resting value, so a dot waiting out its delay
// starts dim instead of snapping from 1 to 0.25. The reduced-motion variant
// removes the animation name and restores full opacity, rather than holding a
// collapsed first frame.
const DOT =
	'size-1 rounded-[1px] bg-data opacity-25 motion-safe:animate-ask-pulse motion-reduce:animate-none motion-reduce:opacity-100';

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

function ToolLine({ text }: { text: string }) {
	return (
		<p className="tool mt-0.5 mb-3 flex items-center gap-2 text-[11.5px] text-subtle">
			<span
				aria-hidden="true"
				className="tool__mark size-[5px] shrink-0 rounded-[1px] bg-data"
			/>
			{text}
		</p>
	);
}

function Sources({ sources }: { sources: Source[] }) {
	if (sources.length === 0) {
		return null;
	}

	return (
		<div className="src mt-0.5 flex flex-wrap items-baseline gap-2">
			<span className="src__label text-[9.5px] font-semibold tracking-[0.1em] text-subtle uppercase">
				sources
			</span>
			<span className="src__list inline">
				{sources.map((source, index) => (
					<Fragment key={`${index}-${source.href}`}>
						{index > 0 ? ', ' : null}
						<a
							href={source.href}
							className={`text-[11.5px] text-data underline underline-offset-2 ${DECORATION}`}
						>
							{source.label}
						</a>
					</Fragment>
				))}
			</span>
		</div>
	);
}

function FollowUps({
	items,
	onAsk,
}: {
	items: string[];
	onAsk(question: string): void;
}) {
	if (items.length === 0) {
		return null;
	}

	return (
		<ul className="follow mt-3.5 list-none border-t border-b border-line p-0">
			{items.map((question, index) => (
				<li
					key={`${index}-${question.slice(0, 12)}`}
					className="border-b border-line last:border-b-0"
				>
					<button
						type="button"
						onClick={() => onAsk(question)}
						className="flex min-h-11 w-full items-center gap-2.5 rounded-control px-2.5 py-0 text-left text-[13.5px] text-subtle transition-colors duration-150 ease-out hover:bg-tint hover:text-ink focus-visible:bg-tint focus-visible:text-ink motion-reduce:transition-none"
					>
						<ArrowRight
							width={13}
							height={13}
							aria-hidden="true"
							focusable="false"
							className="shrink-0 text-data"
						/>
						{question}
					</button>
				</li>
			))}
		</ul>
	);
}

function PayloadBody({
	payload,
	onAsk,
}: {
	payload: AnswerPayload;
	onAsk(question: string): void;
}) {
	if (payload.kind === 'fit') {
		return (
			<>
				<ToolLine text={payload.tool} />
				<Paragraphs lines={payload.intro} />
				<FitCard payload={payload} />
				<Paragraphs lines={payload.closing} />
				<Sources sources={payload.sources} />
				<FollowUps items={payload.followUps} onAsk={onAsk} />
			</>
		);
	}

	return (
		<>
			<Paragraphs lines={payload.paragraphs} />
			<Sources sources={payload.sources} />
			<FollowUps items={payload.followUps} onAsk={onAsk} />
		</>
	);
}

function TypingRow() {
	return (
		<article className="msg msg--bot py-2.5" data-typing="true">
			<Meta who="bot" />
			<div className="msg__body text-chat text-copy">
				<p className="typing inline-flex items-center gap-1 text-[13.5px] text-subtle">
					searching this site
					<span className="dots inline-flex gap-1" aria-hidden="true">
						<i className={DOT} />
						<i
							className={`${DOT} motion-safe:[animation-delay:0.16s]`}
						/>
						<i
							className={`${DOT} motion-safe:[animation-delay:0.32s]`}
						/>
					</span>
				</p>
			</div>
		</article>
	);
}

export function Transcript({ turns, onAsk, onRetry }: TranscriptProps) {
	return (
		<>
			{turns.map((turn) => {
				if (turn.role === 'typing') {
					return <TypingRow key={turn.id} />;
				}

				if (turn.role === 'error') {
					return (
						<Message key={turn.id} who="bot" time={turn.time}>
							<p className="mb-2.5 max-w-[620px] last:mb-0">
								{turn.text}
							</p>
							<button
								type="button"
								onClick={() => onRetry(turn.retry)}
								className="inline-flex min-h-11 items-center rounded-control px-2 text-[13.5px] text-subtle transition-colors duration-150 ease-out hover:bg-tint hover:text-ink motion-reduce:transition-none"
							>
								Try again
							</button>
						</Message>
					);
				}

				const bot = turn.role === 'bot';

				return (
					<Message
						key={turn.id}
						who={bot ? 'bot' : 'you'}
						time={turn.time}
					>
						{bot ? (
							<PayloadBody payload={turn.payload} onAsk={onAsk} />
						) : (
							<Paragraphs lines={[turn.text]} />
						)}
					</Message>
				);
			})}
		</>
	);
}
