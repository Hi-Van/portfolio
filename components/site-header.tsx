'use client';

import { usePathname } from 'next/navigation';
import { Close, Menu, Robot } from 'pixelarticons/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { PIXEL_ICON_PROPS } from '@/components/icons';
import { IconSwap } from '@/components/icons/icon-swap';
import { NavMark } from '@/components/icons/nav-mark';
import { ThemeSwitch, ThemeToggle } from '@/components/theme-toggle';
import { Button, buttonVariants } from '@/components/ui/button';
import { Drawer, DrawerContent, DrawerTitle } from '@/components/ui/drawer';
import { useTheme } from '@/components/use-theme';
import { SITE } from '@/content/site';
import { cn } from '@/lib/utils';

// The prototype captures its scroll baseline when the script runs, before the
// reader has moved the page. This module is evaluated before `load`, so it is
// the same baseline in the port; taking it in the effect would be too late if
// hydration finished after the first scroll.
const initialScrollY = typeof window === 'undefined' ? 0 : window.scrollY;

function BrandName() {
	return (
		<span className="brand__name font-pixel text-[18px] leading-none font-normal tracking-[0] whitespace-nowrap">
			{SITE.nameSegments.map((segment, index) =>
				segment.mark ? (
					<span
						key={`${segment.text}-${index}`}
						className="brand__hl text-data"
					>
						{segment.text}
					</span>
				) : (
					<span key={`${segment.text}-${index}`}>{segment.text}</span>
				)
			)}
		</span>
	);
}

export function SiteHeader() {
	const pathname = usePathname();
	const onAsk = pathname.startsWith('/ask');
	const { theme, toggle } = useTheme();
	const [open, setOpen] = useState(false);

	const headerRef = useRef<HTMLElement>(null);

	const openRef = useRef(false);
	const lastYRef = useRef(0);
	const pinnedUntilRef = useRef(0);

	const setMenuOpen = useCallback((next: boolean) => {
		openRef.current = next;
		setOpen(next);
	}, []);

	const onNavLinkClick = useCallback(() => {
		// A nav click scrolls the page; keep the island up long enough that it
		// does not disappear under the pointer that just used it.
		pinnedUntilRef.current = Date.now() + 1000;
		setMenuOpen(false);
	}, [setMenuOpen]);

	useEffect(() => {
		const header = headerRef.current;
		if (!header) return;

		lastYRef.current = initialScrollY;

		const onScroll = () => {
			const y = window.scrollY;

			// The shadow follows the page, not the pin: a nav click scrolls the
			// page too, and the island should read as lifted the moment it does.
			if (y > 8) header.setAttribute('data-scrolled', '');
			else header.removeAttribute('data-scrolled');

			if (Date.now() < pinnedUntilRef.current) {
				header.removeAttribute('data-hidden');
				lastYRef.current = y;
				return;
			}

			// Never hide while keyboard focus is inside: the reader is using the
			// island. A pointer click also focuses its target, so gate on
			// :focus-visible; otherwise a mouse nav click would hold the island
			// up on every later scroll until focus leaves the header.
			const active = document.activeElement;
			if (
				active instanceof HTMLElement &&
				header.contains(active) &&
				active.matches(':focus-visible')
			) {
				header.removeAttribute('data-hidden');
				lastYRef.current = y;
				return;
			}

			// Never hide while the mobile menu is open.
			if (openRef.current) {
				header.removeAttribute('data-hidden');
				lastYRef.current = y;
				return;
			}

			if (y > 180 && y > lastYRef.current + 6) {
				header.setAttribute('data-hidden', '');
			} else if (y < lastYRef.current - 6 || y < 180) {
				header.removeAttribute('data-hidden');
			}

			lastYRef.current = y;
		};

		onScroll();
		window.addEventListener('scroll', onScroll, { passive: true });

		const onFocusIn = (event: FocusEvent) => {
			if (event.target instanceof Node && header.contains(event.target)) {
				header.removeAttribute('data-hidden');
			}
		};

		document.addEventListener('focusin', onFocusIn);

		return () => {
			window.removeEventListener('scroll', onScroll);
			document.removeEventListener('focusin', onFocusIn);
		};
	}, []);

	// The panel is phone-only and the trigger disappears at the desktop layout.
	// Close the menu when the viewport crosses that line, so an open panel is
	// never left mounted without a visible control to dismiss it.
	useEffect(() => {
		const query = window.matchMedia('(min-width: 861px)');
		const onChange = (event: MediaQueryListEvent) => {
			if (event.matches) setMenuOpen(false);
		};

		query.addEventListener('change', onChange);

		return () => query.removeEventListener('change', onChange);
	}, [setMenuOpen]);

	return (
		<header
			ref={headerRef}
			id="site-header"
			data-ask={onAsk ? '' : undefined}
			className="top group/top pointer-events-none fixed right-0 left-0 z-[60] flex justify-center px-4 top-4 [--hidden-y:-120%] max-[861px]:top-auto max-[861px]:bottom-[calc(10px_+_env(safe-area-inset-bottom))] max-[861px]:[--hidden-y:120%] data-[ask]:max-[861px]:top-4 data-[ask]:max-[861px]:bottom-auto data-[ask]:max-[861px]:[--hidden-y:-120%] [transition:transform_280ms_cubic-bezier(0.23,1,0.32,1),opacity_200ms_ease-out] data-[hidden]:[transform:translateY(var(--hidden-y))] data-[hidden]:opacity-0 max-[861px]:px-3 max-[861px]:z-40 print:hidden"
		>
			<div className="bar pointer-events-auto relative flex h-[60px] min-w-[640px] max-w-[calc(100vw-32px)] items-center justify-between gap-0 rounded-island border border-[color-mix(in_srgb,var(--ink)_14%,transparent)] bg-[var(--island-fill)] px-[7px] pl-[22px] shadow-[var(--island-shadow)] backdrop-blur-[8px] transition-[box-shadow,background-color] duration-200 ease-out group-data-[scrolled]/top:shadow-[var(--island-shadow-scrolled)] max-[861px]:h-14 max-[861px]:w-full max-[861px]:min-w-0 max-[861px]:px-3 max-[861px]:pl-4 dark:border-[color-mix(in_srgb,var(--ink)_18%,transparent)]">
				<a
					href={onAsk ? '/' : '#top'}
					className="brand inline-flex h-11 items-center gap-3 text-[15px] font-medium tracking-[-0.01em] text-ink max-[381px]:gap-2"
				>
					<span className="inline-flex size-6 shrink-0 items-center justify-center [&>svg]:size-6">
						<NavMark />
					</span>
					<BrandName />
				</a>

				<nav
					aria-label="Site"
					className="nav hidden min-[861px]:ml-auto min-[861px]:flex min-[861px]:items-center min-[861px]:justify-end min-[861px]:gap-1 min-[861px]:pr-6"
				>
					{SITE.nav.map((item) => (
						<a
							key={item.href}
							href={onAsk ? `/${item.href}` : item.href}
							onClick={onNavLinkClick}
							className={buttonVariants({
								variant: 'ghost',
								size: 'nav',
							})}
						>
							{item.label}
						</a>
					))}
					<a
						href={onAsk ? '/' : SITE.askHref}
						onClick={onNavLinkClick}
						/* On the agent page the visible text is the name: an
						   aria-label that did not contain "Ask" would break the
						   label-in-name rule. The title explains the hop. */
						aria-label={onAsk ? undefined : 'Ask my agent'}
						title={
							onAsk
								? 'Leave the agent and go back to the site'
								: undefined
						}
						className={cn(
							buttonVariants({ variant: 'ghost', size: 'nav' }),
							'gap-2 [&_svg]:size-4',
							// On the agent page the switch keeps its label and takes
							// the ink fill: it reads as the mode the site is in, not
							// as a link away from it.
							onAsk &&
								'bg-ink text-paper hover:bg-ink hover:text-paper'
						)}
					>
						<Robot
							width={16}
							height={16}
							aria-hidden="true"
							focusable="false"
						/>
						<span>Ask</span>
					</a>
				</nav>

				<div className="top__actions flex items-center gap-2">
					<ThemeToggle theme={theme} onToggle={toggle} />

					<Button
						type="button"
						variant="ghost"
						size="icon"
						className="menu-btn min-[861px]:hidden text-ink active:scale-[0.96]"
						aria-label={open ? 'Close menu' : 'Open menu'}
						aria-controls={open ? 'site-nav' : undefined}
						aria-expanded={open}
						aria-haspopup="dialog"
						onClick={() => setMenuOpen(!openRef.current)}
					>
						<IconSwap
							active={open}
							off={<Menu {...PIXEL_ICON_PROPS} />}
							on={<Close {...PIXEL_ICON_PROPS} />}
						/>
					</Button>

					<Drawer
						open={open}
						onOpenChange={setMenuOpen}
						showSwipeHandle
					>
						<DrawerContent className="bg-paper data-[swipe-direction=down]:border-line-strong">
							<DrawerTitle className="sr-only">Site</DrawerTitle>
							<nav
								id="site-nav"
								aria-label="Site"
								className="nav flex flex-col px-3 pt-1 pb-[calc(12px_+_env(safe-area-inset-bottom))]"
							>
								{SITE.nav.map((item) => (
									<a
										key={item.href}
										href={
											onAsk ? `/${item.href}` : item.href
										}
										onClick={onNavLinkClick}
										className="flex h-11 items-center rounded-secondary px-3.5 text-nav font-medium text-copy transition-colors duration-150 ease-out hover:bg-tint hover:text-ink"
									>
										{item.label}
									</a>
								))}
								<a
									href={onAsk ? '/' : SITE.askHref}
									onClick={onNavLinkClick}
									aria-label={
										onAsk ? undefined : 'Ask my agent'
									}
									title={
										onAsk
											? 'Leave the agent and go back to the site'
											: undefined
									}
									className={cn(
										'flex h-11 items-center gap-2 rounded-secondary px-3.5 text-nav font-medium text-copy transition-colors duration-150 ease-out hover:bg-tint hover:text-ink [&_svg]:size-4',
										onAsk &&
											'bg-ink text-paper hover:bg-ink hover:text-paper'
									)}
								>
									<Robot
										width={16}
										height={16}
										aria-hidden="true"
										focusable="false"
									/>
									<span>
										{onAsk
											? 'Back to the site'
											: 'Ask my agent'}
									</span>
								</a>
								<ThemeSwitch theme={theme} onToggle={toggle} />
							</nav>
						</DrawerContent>
					</Drawer>
				</div>
			</div>
		</header>
	);
}
