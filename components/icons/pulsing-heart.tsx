'use client';

import { AnimatedPxlKitIcon } from '@pxlkit/core';
import { HeartPulse } from '@pxlkit/gamification';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

// HeartPulse ships a gold palette. Re-map its three tones to the palette of the
// pack's original Heart so the pulse reads the same red as the static heart it
// replaced: R #FF0000, D #CC0000, W #FFFFFF.
const RedHeartPulse = {
	...HeartPulse,
	palette: {
		G: '#FF0000',
		D: '#CC0000',
		W: '#FFFFFF',
	},
};

/**
 * The footer's pulsing heart. It is a client island so the footer keeps
 * rendering on the server, and it holds its first frame under reduced motion.
 */
export function PulsingHeart({ className }: { className?: string }) {
	const reduced = useReducedMotion();

	return (
		<AnimatedPxlKitIcon
			icon={RedHeartPulse}
			size={16}
			decorative
			playing={!reduced}
			className={className}
		/>
	);
}
