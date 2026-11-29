# Mobile dock, menu drawer, and the animation follow-ups

## Brief summary

On phones the nav island now sits at the bottom edge, and the hamburger opens a modal bottom sheet
instead of a panel hanging under the bar. The sheet has a handle, a scrim, focus trapping, a body
scroll lock, Escape and swipe dismissal, and it returns focus to the hamburger. Desktop navigation
is unchanged. The work also adds press feedback to the island's two icon buttons, crossfades the
theme and menu glyph swaps, and gives the hero's eyebrow, deck, and actions a short staggered
first-load rise. All of that motion is CSS over existing tokens. Playwright specs pin the new
behaviour, and the theme and accessibility specs now read glyph state by opacity because both
glyphs stay mounted.

## Files and changes

| File | Change |
| --- | --- |
| `AGENTS.md` | Describes the drawer, adds its tree row, and replaces the popover trap with the portaled-sheet trap. |
| `DESIGN.md` | Adds the `menu-sheet` component entry and the docked-island and scrim prose. |
| `PORTING.md` | Describes the sheet menu, updates the primitive list, records the departure from the prototype, and names the four motion timings. |
| `README.md` | Names `drawer` instead of `popover` in the primitive list. |
| `app/globals.css` | Adds `--ease-strong` and resets `transition-delay` under reduced motion. |
| `app/layout.tsx` | Sets `viewportFit: cover` so the docked bar and sheet clear the home indicator. |
| `components/hero.tsx` | Adds the staggered `@starting-style` entrance to the eyebrow, deck, and actions. |
| `components/icons/icon-swap.tsx` | New two-glyph crossfade container used by all three icon swaps. |
| `components/site-header.tsx` | Docks the island on phones, renders the drawer, and swaps the hamburger glyph through `IconSwap`. |
| `components/theme-toggle.tsx` | Renders both theme glyphs through `IconSwap` and plays the sun only in dark mode. |
| `components/ui/button.tsx` | Adds the press scale to the `icon` variant and transitions `scale`. |
| `components/ui/drawer.tsx` | New generated Base UI drawer with the local scrim, radius, easing, and handle edits. |
| `components/ui/popover.tsx` | deleted: the popover primitive the drawer replaced. |
| `docs/superpowers/plans/2026-11-29-animation-orchestration.md` | The phase plan this branch executed, marked complete. |
| `docs/superpowers/plans/2026-11-29-mobile-dock-drawer.md` | The drawer plan with its four tasks. |
| `docs/superpowers/specs/2026-11-29-mobile-dock-drawer.md` | The spec for the dock and drawer. |
| `plans/001-mobile-menu-entrance.md` | Superseded record of the popover entrance. |
| `plans/002-icon-swap-crossfade.md` | The glyph crossfade plan, now done. |
| `plans/003-icon-button-press-feedback.md` | The island press feedback plan, now done. |
| `plans/004-hero-first-load-entrance.md` | The hero entrance plan, now done. |
| `plans/README.md` | The plan tracker, closed out with statuses and LCP medians. |
| `playwright.config.ts` | Starts the static server through node on Windows. |
| `scripts/check.mjs` | Runs every gate tool through node on Windows. |
| `tests/e2e/accessibility.spec.ts` | Reads the menu trigger label by attribute while the modal hides the header. |
| `tests/e2e/layout.spec.ts` | Measures the sheet popup's corners instead of the old panel. |
| `tests/e2e/navigation.spec.ts` | Covers the dock, the drawer, the scrim, the handle, scroll lock, and scroll restore. |
| `tests/e2e/theme.spec.ts` | Asserts glyph opacity instead of counting images. |
| `docs/superpowers/pr/2026-11-29-mobile-dock-drawer.md` | This description. |

## Testing

- `npm run check`: `103 passed`, `check: passed` (lint, static export, typecheck, token check, artifact check, Chromium).
- `npm run test:browsers`: Firefox 103 passed, 0 failed. WebKit 96 passed, 7 failed. The seven are the pre-existing Windows baseline: the skip-link Tab test, the controls Tab test, both focus-ring tests, `the island hides scrolling down and returns scrolling up`, `keyboard focus inside the island brings it back`, and `the island stays visible when keyboard focus is inside and the page scrolls`.
- `npx designmd lint DESIGN.md`: 0 errors, 0 warnings.
- Lighthouse 12 with mobile defaults, three runs per side against the served export. Before: 2924.14, 2956.76, 2906.71 ms, median 2924.14 ms. After: 2925.52, 2925.92, 2870.99 ms, median 2925.52 ms. The delta is +1.38 ms, and Lighthouse named `body#top > main#main > section.shell > p.hero__deck` as the LCP element in all six runs.
- `npx playwright test tests/e2e/hero.spec.ts --project=chromium`: 9 passed, including `clock without JavaScript`. A direct load with JavaScript disabled settles the eyebrow, deck, and actions at `opacity: 1` and `translate: none`.

## Notes

- The first two commits are Windows prerequisite fixes. The gate spawned `node_modules/.bin` entries without a shell, which fails on Windows, so every step now runs through `process.execPath`. They are separate commits so they can be reverted or dropped on a Unix runner.
- Seven WebKit tests also fail at `f965418` on this Windows machine. WebKit's Tab order skips links here, and a hydration race can turn the first scroll into the scroll baseline. This branch adds no failures. Ubuntu CI is the authority for WebKit.
- The motion contract in `PORTING.md` now names all four timings: 160ms control feedback, the 280ms island hide, the 450ms sheet slide, the 150ms/100ms glyph crossfade, and the 300ms hero rise.
- Not verified by hand: the safe-area inset on a real device, swipe feel on a phone, the 10% playback sequence, and rapid theme toggling. Chromium reports `env(safe-area-inset-bottom)` as 0, so the automated suite can only prove the meta tag.
- Nothing was pushed, and no PR was opened.
