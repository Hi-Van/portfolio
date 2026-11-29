'use client';

import { AnimatedPxlKitIcon } from '@pxlkit/core';
import { WavingFlag } from '@pxlkit/social';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

/**
 * The eyebrow's waving flag. It is a client island so the hero keeps rendering
 * on the server, and it holds its first frame under reduced motion.
 */
export function WavingFlagIcon({ className }: { className?: string }) {
	const reduced = useReducedMotion();

	return (
		<AnimatedPxlKitIcon
			icon={WavingFlag}
			size={24}
			decorative
			playing={!reduced}
			className={className}
		/>
	);
}
