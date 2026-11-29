import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type IconSwapProps = {
	/** Which glyph is in front. */
	active: boolean;
	/** The glyph shown while `active` is false. */
	off: ReactNode;
	/** The glyph shown while `active` is true. */
	on: ReactNode;
};

/**
 * Two decorative glyphs stacked in one 24px box. Both stay mounted so the swap
 * can retarget mid-flight: the glyph leaving runs 100ms, the one arriving runs
 * 150ms, and each duration lives on the state it is heading for.
 */
export function IconSwap({ active, off, on }: IconSwapProps) {
	return (
		<span
			data-slot="icon-swap"
			aria-hidden="true"
			className="relative inline-flex size-6 items-center justify-center"
		>
			<span
				data-glyph="off"
				className={cn(
					'absolute inset-0 inline-flex items-center justify-center transition-[opacity,scale] ease-strong',
					active
						? '[scale:0.9] opacity-0 duration-100'
						: '[scale:1] opacity-100 duration-150'
				)}
			>
				{off}
			</span>
			<span
				data-glyph="on"
				className={cn(
					'absolute inset-0 inline-flex items-center justify-center transition-[opacity,scale] ease-strong',
					active
						? '[scale:1] opacity-100 duration-150'
						: '[scale:0.9] opacity-0 duration-100'
				)}
			>
				{on}
			</span>
		</span>
	);
}
