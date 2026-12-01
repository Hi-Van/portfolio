'use client';

import { useAsk } from '@/lib/ask/use-ask';
import { Composer } from './composer';
import { Message } from './message';
import { Transcript } from './transcript';

function ChannelHeader() {
	return (
		<div className="chan flex-none border-b border-line bg-[color-mix(in_srgb,var(--paper)_88%,transparent)]">
			<div className="chan__in mx-auto flex h-14 w-full max-w-[var(--chat)] items-center gap-2 px-[var(--chat-pad)]">
				<h1 className="sr-only">Ask Vanouphon Sirisouk</h1>
				<span
					aria-hidden="true"
					className="chan__hash text-nav font-medium text-subtle"
				>
					#
				</span>
				<p className="chan__name text-nav font-semibold tracking-[-0.01em] text-ink">
					ask-van
				</p>
				<span
					aria-hidden="true"
					className="chan__rule mx-1.5 h-3.5 w-px bg-line-strong max-[520px]:hidden"
				/>
				<span
					aria-hidden="true"
					className="chan__dot size-[5px] rounded-[1px] bg-data max-[520px]:hidden"
				/>
				<span className="chan__scope text-[12px] text-subtle max-[520px]:hidden">
					reads this site only · this session is not saved
				</span>
			</div>
		</div>
	);
}

function Intro() {
	return (
		<Message who="bot">
			<p className="mb-2.5 max-w-[620px] last:mb-0">
				Ask me about the roles, the numbers, or the stack. I answer from
				this site and nothing else, so if something is not written down
				here, I will say so.
			</p>
			<p className="mb-2.5 max-w-[620px] last:mb-0">
				You can also paste a job posting and I will mark it against the
				site, line by line.
			</p>
		</Message>
	);
}

export function AskPage() {
	const { turns, busy, history, ask, retry, logRef, onScroll } = useAsk();

	return (
		<>
			<ChannelHeader />

			<div
				ref={logRef}
				role="log"
				aria-live="polite"
				aria-label="Conversation"
				aria-busy={busy}
				// biome-ignore lint/a11y/noNoninteractiveTabindex: the document is clipped on this page, so the transcript is the only scroller; without a tab stop a keyboard reader cannot scroll it
				tabIndex={0}
				onScroll={onScroll}
				className="log min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:shadow-[inset_0_0_0_2px_var(--data)] focus-visible:outline-none"
			>
				<div className="log__in mx-auto flex w-full max-w-[var(--chat)] flex-col px-[var(--chat-pad)] pt-[22px] pb-2">
					<Intro />
					<Transcript turns={turns} onAsk={ask} onRetry={retry} />
				</div>
			</div>

			<Composer history={history} busy={busy} onSubmit={ask} />
		</>
	);
}
