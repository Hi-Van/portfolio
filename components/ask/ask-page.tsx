'use client';

import { useEffect, useRef } from 'react';
import { hasPanel } from '@/lib/ask/caption';
import { useAnswer } from '@/lib/ask/use-answer';
import { Captions } from './captions';
import { Orb, type OrbState } from './orb';
import { Panel, Sources } from './panel';
import { PromptDock } from './prompt-dock';
import { Starters } from './starters';
import { StatusLine } from './status-line';

function orbState(
	phase: 'idle' | 'thinking' | 'speaking' | 'responding'
): OrbState {
	if (phase === 'thinking') {
		return 'thinking';
	}

	return phase === 'speaking' || phase === 'responding' ? 'speaking' : 'idle';
}

export function AskPage() {
	const {
		phase,
		stage,
		caption,
		revealed,
		payload,
		note,
		starters,
		asked,
		muted,
		supported,
		toggleMute,
		ask,
	} = useAnswer();

	const media = stage === 'media';
	const panel =
		media && payload !== null && hasPanel(payload) ? payload : null;
	const stageRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		if (stage !== 'media') {
			return;
		}

		const el = stageRef.current;

		if (!el || !window.matchMedia('(max-width: 861px)').matches) {
			return;
		}

		const side = el.querySelector('.stage__side');

		if (!side) {
			return;
		}

		// Show the top of the panel at the foot of the screen rather than
		// scrolling it to the top: a full scroll would take the orb and the
		// captions away at the moment they finish.
		const top =
			side.getBoundingClientRect().top -
			el.getBoundingClientRect().top +
			el.scrollTop;
		const target =
			top - el.clientHeight + Math.min(160, el.clientHeight * 0.28);
		const reduce = window.matchMedia(
			'(prefers-reduced-motion: reduce)'
		).matches;

		el.scrollTo({
			top: Math.max(0, target),
			behavior: reduce ? 'auto' : 'smooth',
		});
	}, [stage]);

	return (
		<>
			<div
				ref={stageRef}
				className="stage mx-auto grid min-h-0 w-full max-w-[var(--stage)] flex-1 content-center items-start justify-center px-[var(--pad)] max-[861px]:px-4"
				data-state={stage}
			>
				<div className="stage__col">
					<Orb state={orbState(phase)} />
					<h1 className="sr-only">Ask Vanouphon Sirisouk</h1>
					<StatusLine word={phase} note={note} />
					<Captions
						text={caption}
						revealed={revealed}
						media={media}
					/>
					{panel || !payload || phase !== 'idle' ? null : (
						<Sources sources={payload.sources} />
					)}
					<Starters
						items={starters}
						hidden={phase !== 'idle'}
						onAsk={ask}
					/>
				</div>

				<aside className="stage__side" aria-label="What the agent made">
					<div className="max-w-[var(--panel-w)] overflow-y-auto pb-2">
						{panel ? <Panel payload={panel} /> : null}
					</div>
				</aside>
			</div>

			<PromptDock
				asked={asked}
				muted={muted}
				supported={supported}
				onToggleMute={toggleMute}
				onSubmit={ask}
			/>
		</>
	);
}
