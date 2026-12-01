'use client';

import { useEffect, useRef } from 'react';

export type OrbState = 'idle' | 'thinking' | 'speaking';

/** Cells across. The port keeps the prototype's 22 so every authored size is a whole pitch. */
const N = 22;

type Cell = { x: number; y: number; nx: number; ny: number; nz: number };

/**
 * A dot-matrix sphere on an integer lattice. Each cell keeps the unit normal of
 * the point it sits on, so the light can be fixed in screen space and drift.
 */
const GRID: Cell[] = (() => {
	const cells: Cell[] = [];

	for (let y = 0; y < N; y += 1) {
		for (let x = 0; x < N; x += 1) {
			const nx = ((x + 0.5) / N) * 2 - 1;
			const ny = ((y + 0.5) / N) * 2 - 1;
			const r2 = nx * nx + ny * ny;

			if (r2 <= 1) {
				cells.push({ x, y, nx, ny, nz: Math.sqrt(1 - r2) });
			}
		}
	}

	return cells;
})();

/**
 * A canvas cannot inherit a custom property, so the ink is read as RGB once and
 * re-read on every theme change. A stale ink draws a near-invisible orb.
 */
function readInk(): string {
	const value = getComputedStyle(document.documentElement)
		.getPropertyValue('--ink')
		.trim();
	const match = value.match(/^#([0-9a-f]{6})$/i);

	if (!match) {
		return '19,26,43';
	}

	const hex = match[1];

	return [0, 2, 4]
		.map((offset) => Number.parseInt(hex.slice(offset, offset + 2), 16))
		.join(',');
}

export function Orb({ state }: { state: OrbState }) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const stateRef = useRef<OrbState>(state);
	const redrawRef = useRef<(() => void) | null>(null);

	stateRef.current = state;

	useEffect(() => {
		const canvas = canvasRef.current;
		const context = canvas?.getContext('2d');

		if (!(canvas && context)) {
			return;
		}

		const ctx = context;
		const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
		const scheme = window.matchMedia('(prefers-color-scheme: dark)');
		const started = performance.now();

		let ink = readInk();
		let pitch = 9;
		let cell = 6;
		let raf: number | null = null;

		const size = () => {
			const width = canvas.getBoundingClientRect().width || 198;
			pitch = Math.max(3, Math.round(width / N));
			cell = Math.max(2, Math.round(pitch * 0.66));

			const box = pitch * N;
			const dpr = Math.min(2, window.devicePixelRatio || 1);

			canvas.width = Math.round(box * dpr);
			canvas.height = Math.round(box * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		};

		const draw = (now: number) => {
			const t = (now - started) / 1000;
			const current = stateRef.current;
			const scan = ((t * 0.55) % 1) * 2.4 - 1.2;
			const amp =
				0.62 + 0.38 * Math.sin(t * 6.7) * Math.sin(t * 2.9 + 0.8);

			/* The light is fixed in screen space. Rotating the normals instead
			   moved the lit hemisphere to the rim and the ball went flat. */
			const lx = 0.44 * Math.sin(t * 0.35 + 1.1);
			const ly = -0.3;
			const lz = 0.86;

			ctx.clearRect(0, 0, canvas.width, canvas.height);

			for (const dot of GRID) {
				const lit = Math.max(
					0,
					dot.nx * lx + dot.ny * ly + dot.nz * lz
				);
				const front = lit * lit;
				let alpha: number;

				if (current === 'thinking') {
					const band = Math.max(0, 1 - Math.abs(dot.ny - scan) / 0.2);
					alpha = 0.22 + 0.1 * front + 0.58 * band;
				} else if (current === 'speaking') {
					const ring =
						0.5 +
						0.5 *
							Math.sin(
								Math.sqrt(dot.nx * dot.nx + dot.ny * dot.ny) *
									8 -
									t * 5
							);
					alpha = 0.26 + 0.3 * front + (0.1 + 0.4 * amp) * ring;
				} else {
					const breathe =
						0.5 + 0.5 * Math.sin(t * 0.8 - dot.ny * 1.6);
					alpha = 0.28 + 0.6 * front * (0.75 + 0.25 * breathe);
				}

				if (alpha <= 0.02) {
					continue;
				}

				ctx.fillStyle = `rgba(${ink},${Math.min(1, alpha).toFixed(3)})`;
				ctx.fillRect(
					Math.round(dot.x * pitch + (pitch - cell) / 2),
					Math.round(dot.y * pitch + (pitch - cell) / 2),
					cell,
					cell
				);
			}
		};

		const loop = (now: number) => {
			draw(now);
			raf = requestAnimationFrame(loop);
		};

		const start = () => {
			if (motion.matches) {
				draw(performance.now());
				return;
			}

			if (raf === null) {
				raf = requestAnimationFrame(loop);
			}
		};

		const stop = () => {
			if (raf !== null) {
				cancelAnimationFrame(raf);
				raf = null;
			}
		};

		const redraw = () => {
			size();
			draw(performance.now());
		};

		redrawRef.current = redraw;

		size();
		start();

		/* The state changes the box the canvas sits in, and the transition
		   animates that box, so watch the element rather than the window. */
		const resize =
			typeof ResizeObserver === 'undefined'
				? null
				: new ResizeObserver(redraw);

		resize?.observe(canvas);

		const onVisibility = () => {
			if (document.hidden) {
				stop();
			} else {
				start();
			}
		};

		const onMotion = () => {
			stop();
			start();
		};

		const onTheme = () => {
			ink = readInk();
			draw(performance.now());
		};

		const themeObserver = new MutationObserver(onTheme);

		themeObserver.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['data-theme'],
		});

		document.addEventListener('visibilitychange', onVisibility);

		// The OS ramp arrives through a media query with no `data-theme`
		// attribute, so a mutation observer alone leaves the orb in the old ink.
		if (typeof motion.addEventListener === 'function') {
			motion.addEventListener('change', onMotion);
		}

		if (typeof scheme.addEventListener === 'function') {
			scheme.addEventListener('change', onTheme);
		}

		return () => {
			stop();
			resize?.disconnect();
			themeObserver.disconnect();
			document.removeEventListener('visibilitychange', onVisibility);

			if (typeof motion.removeEventListener === 'function') {
				motion.removeEventListener('change', onMotion);
			}

			if (typeof scheme.removeEventListener === 'function') {
				scheme.removeEventListener('change', onTheme);
			}

			redrawRef.current = null;
		};
	}, []);

	// Under reduced motion nothing ticks, so the state is only a redraw trigger.
	// biome-ignore lint/correctness/useExhaustiveDependencies: the state is the trigger, not a value the effect reads
	useEffect(() => {
		redrawRef.current?.();
	}, [state]);

	return (
		// biome-ignore lint/a11y/noAriaHiddenOnFocusable: a canvas is not focusable; it is decoration and must stay out of the accessibility tree
		<canvas ref={canvasRef} className="orb" aria-hidden="true" />
	);
}
