'use client';

import { AnimatedPxlKitIcon } from '@pxlkit/core';
import { HeartPulse } from '@pxlkit/gamification';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

/**
 * The footer's pulsing heart. It is a client island so the footer keeps
 * rendering on the server, and it holds its first frame under reduced motion.
 */
export function PulsingHeart({ className }: { className?: string }) {
	const reduced = useReducedMotion();

	return (
		<AnimatedPxlKitIcon
			icon={HeartPulse}
			size={16}
			decorative
			playing={!reduced}
			className={className}
		/>
	);
}
