import type { ReactNode } from 'react';

type MessageProps = {
	who: 'bot' | 'you';
	time?: string;
	children: ReactNode;
};

/**
 * The 26px avatar, name, bot tag, and tabular time that head every turn. The
 * bot glyph is Geist Pixel at 18px, the port's floor, not the concept's 15px.
 */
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

// Inline code is pixel type at the 18px floor, not the concept's 14px. Written
// as one static string so Tailwind sees every class.
const CODE =
	'[&_code]:rounded-[4px] [&_code]:bg-tint-strong [&_code]:px-[5px] [&_code]:py-px [&_code]:font-pixel [&_code]:text-[18px] [&_code]:text-ink';

/**
 * One turn. The body is the shared prose surface: 16.5px on `--body`, or
 * `--ink` when the reader is the speaker.
 */
export function Message({ who, time, children }: MessageProps) {
	const bot = who === 'bot';

	return (
		<article
			className={bot ? 'msg msg--bot py-2.5' : 'msg msg--you py-2.5'}
		>
			<Meta who={who} time={time} />
			<div
				className={`msg__body text-chat ${bot ? 'text-copy' : 'text-ink'} ${CODE}`}
			>
				{children}
			</div>
		</article>
	);
}
