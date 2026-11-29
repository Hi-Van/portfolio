'use client';

import { AnimatedPxlKitIcon, PxlKitIcon } from '@pxlkit/core';
import { Moon, PulsingSun } from '@pxlkit/weather';
import { IconSwap } from '@/components/icons/icon-swap';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import type { Theme } from '@/lib/theme';

type ThemeControlProps = {
	theme: Theme | null;
	onToggle: () => void;
};

/**
 * The island's theme button shows the theme that is currently applied: the sun
 * in light, the moon in dark. The label still names the action. Before the
 * theme resolves the control shows the static moon so it claims no theme.
 */
export function ThemeToggle({ theme, onToggle }: ThemeControlProps) {
	const reduced = useReducedMotion();
	const known = theme !== null;
	const dark = theme === 'dark';
	const light = theme === 'light';

	return (
		<Button
			type="button"
			variant="icon"
			size="icon"
			className="icon-btn theme-toggle max-[861px]:hidden"
			aria-label={
				known
					? dark
						? 'Switch to light theme'
						: 'Switch to dark theme'
					: 'Toggle color theme'
			}
			aria-pressed={known ? dark : undefined}
			data-theme-toggle=""
			onClick={onToggle}
		>
			<IconSwap
				active={light}
				off={<PxlKitIcon icon={Moon} size={24} decorative />}
				on={
					<AnimatedPxlKitIcon
						icon={PulsingSun}
						size={24}
						decorative
						playing={!reduced && light}
					/>
				}
			/>
		</Button>
	);
}

/**
 * The mobile row: the label is the visible name for the switch, and both the
 * label and the 50 by 44 switch drive the same theme state.
 */
export function ThemeSwitch({
	theme,
	onToggle,
	id = 'theme-switch',
}: ThemeControlProps & { id?: string }) {
	const reduced = useReducedMotion();
	const dark = theme === 'dark';
	const light = theme === 'light';

	return (
		<div className="flex h-12 w-full items-center gap-2.5 border-t border-line px-3.5">
			<IconSwap
				active={light}
				off={<PxlKitIcon icon={Moon} size={24} decorative />}
				on={
					<AnimatedPxlKitIcon
						icon={PulsingSun}
						size={24}
						decorative
						playing={!reduced && light}
					/>
				}
			/>
			<Label
				htmlFor={id}
				className="flex-1 text-nav font-medium text-ink"
			>
				Dark mode
			</Label>
			<Switch
				id={id}
				checked={dark}
				onCheckedChange={onToggle}
				aria-label="Dark mode"
				data-theme-toggle=""
				className="theme-toggle"
			/>
		</div>
	);
}
