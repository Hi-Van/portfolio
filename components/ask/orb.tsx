'use client';

import { useEffect, useState } from 'react';
import MatrixOrb, { type MatrixOrbState } from '@/components/ui/matrix-orb';
import type { Phase } from '@/lib/ask/phase';

/**
 * The component knows three states. `speaking` and `responding` both ride its
 * ripple, because that is the pattern that reads as a voice.
 */
const STATE: Record<Phase, MatrixOrbState> = {
	idle: 'idle',
	thinking: 'thinking',
	speaking: 'listening',
	responding: 'listening',
};

/** The buffer geometry. The CSS box transitions; this never changes. */
const SIZE = 198;

function readInk(): string {
	const value = getComputedStyle(document.documentElement)
		.getPropertyValue('--ink')
		.trim();

	return value === '' ? 'transparent' : value;
}

export function Orb({ phase, note }: { phase: Phase; note: string }) {
	// Read the applied token in the initializer so the first draw already has
	// the ink. Starting at `transparent` and correcting in an effect costs a
	// second paint pass, and the canvas is blank in between.
	const [ink, setInk] = useState<string>(() =>
		typeof window === 'undefined' ? 'transparent' : readInk()
	);

	useEffect(() => {
		const scheme = window.matchMedia('(prefers-color-scheme: dark)');
		const read = () => setInk(readInk());
		const observer = new MutationObserver(read);

		observer.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['data-theme'],
		});
		scheme.addEventListener('change', read);
		read();

		return () => {
			observer.disconnect();
			scheme.removeEventListener('change', read);
		};
	}, []);

	return (
		<MatrixOrb
			className="status"
			data-word={phase}
			state={STATE[phase]}
			labels={{ [STATE[phase]]: `${phase} · ${note}` }}
			size={SIZE}
			color={ink}
			canvasClassName="orb"
		/>
	);
}
