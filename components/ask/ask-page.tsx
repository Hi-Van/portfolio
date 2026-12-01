'use client';

import { useAsk } from '@/lib/ask/use-ask';
import { Composer } from './composer';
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
		<article className="msg msg--bot py-2.5">
			<div className="msg__meta mb-1 flex items-center gap-2">
				<span
					aria-hidden="true"
					className="av av--bot grid size-[26px] shrink-0 place-items-center rounded-[4px] border border-line-strong bg-card pb-0.5 font-pixel text-[18px] leading-none text-data"
				>
					V
				</span>
				<span className="msg__name text-[13px] font-semibold text-ink">
					Van&apos;s agent
				</span>
				<span className="msg__tag rounded-[4px] border border-line-strong px-[5px] py-px text-[9.5px] font-semibold tracking-[0.08em] text-subtle uppercase leading-[1.4]">
					bot
				</span>
			</div>
			<div className="msg__body text-chat text-copy">
				<p className="mb-2.5 max-w-[620px] last:mb-0">
					Ask me about the roles, the numbers, or the stack. I answer
					from this site and nothing else, so if something is not
					written down here, I will say so.
				</p>
				<p className="mb-2.5 max-w-[620px] last:mb-0">
					You can also paste a job posting and I will mark it against
					the site, line by line.
				</p>
			</div>
		</article>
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
				tabIndex={-1}
				onScroll={onScroll}
				className="log min-h-0 flex-1 overflow-y-auto overscroll-contain"
			>
				<div className="log__in mx-auto flex w-full max-w-[var(--chat)] flex-col px-[var(--chat-pad)] pt-[22px] pb-2">
					<Intro />
					<Transcript turns={turns} onRetry={retry} />
				</div>
			</div>

			<Composer history={history} busy={busy} onSubmit={ask} />
		</>
	);
}
