# 002 — Crossfade the theme and menu glyph swaps instead of hard-cutting them

- **Status**: DONE
- **Commit**: f965418
- **Severity**: MEDIUM
- **Category**: Missed opportunities (state change teleports) + cohesion
- **Estimated scope**: 5 files, ~110 lines (1 new component, 2 call sites, 1 token, 1 test file)

> **As-built deviation (2026-11-29):** the shipped polarity is
> `active={light}` and `playing={!reduced && light}`. The sun is the visible
> glyph in light and the moon is visible in dark. The plan below is corrected
> to match; the earlier draft used `active={dark}`.

## Problem

Three icon controls swap one 24px glyph for another by re-rendering on a boolean. The glyph that
was there is gone and the new one is there in the same painted frame — no fade, no scale, no
transition. It reads as a pop, and it is most obvious where the control already animates something
next to it.

**1. The island theme button** — `components/theme-toggle.tsx:42-51` — current:

```tsx
			{dark ? (
				<AnimatedPxlKitIcon
					icon={PulsingSun}
					size={24}
					decorative
					playing={!reduced}
				/>
			) : (
				<PxlKitIcon icon={Moon} size={24} decorative />
			)}
```

**2. The phone switch row** — `components/theme-toggle.tsx:70-79` — the same conditional, verbatim:

```tsx
			{dark ? (
				<AnimatedPxlKitIcon
					icon={PulsingSun}
					size={24}
					decorative
					playing={!reduced}
				/>
			) : (
				<PxlKitIcon icon={Moon} size={24} decorative />
			)}
```

Here the moon/sun cut happens 10px from the switch thumb, which eases over 160ms —
`components/ui/switch.tsx:27`:

```tsx
				className="pointer-events-none absolute top-[15px] left-[10px] block size-[14px] rounded-full bg-subtle transition-[transform,background-color] duration-[160ms] ease-out data-checked:[transform:translateX(14px)] data-checked:bg-data"
```

Two things move at once and only one of them is animated. The eye catches the still one.

**3. The phone menu button** — `components/site-header.tsx:211-215` — current:

```tsx
									{open ? (
										<Close {...PIXEL_ICON_PROPS} />
									) : (
										<Menu {...PIXEL_ICON_PROPS} />
									)}
```

Frequency for all three is occasional (theme switch, opening the menu), so a standard 100–150ms
state-indication transition is the right budget — this is not a candidate for deletion. What is
wrong is only the *absence* of a transition: the swap lands in a single frame while everything
around it (island lift, switch thumb, nav hover) is smooth.

## Target

A single presentational component, both glyphs mounted at all times, stacked in the existing 24px
box, each glyph transitioning its own `opacity` and `scale` toward its new state. CSS transitions
only — no keyframes — so a rapid second toggle retargets from the current value instead of
restarting.

### Values (do not approximate)

| Glyph | Property | From → To | Duration | Timing function |
| --- | --- | --- | --- | --- |
| Incoming (becoming visible) | `opacity` | `0` → `1` | `150ms` | `cubic-bezier(0.23, 1, 0.32, 1)` |
| Incoming (becoming visible) | `scale` | `0.9` → `1` | `150ms` | `cubic-bezier(0.23, 1, 0.32, 1)` |
| Outgoing (becoming hidden) | `opacity` | `1` → `0` | `100ms` | `cubic-bezier(0.23, 1, 0.32, 1)` |
| Outgoing (becoming hidden) | `scale` | `1` → `0.9` | `100ms` | `cubic-bezier(0.23, 1, 0.32, 1)` |

- Only `opacity` and `scale` animate. No `transform`, no layout property, no `filter`.
- Never `scale(0)`. The floor is `0.9`.
- Total swap window is `150ms`, inside the 100–200ms band for small controls.
- Asymmetric on purpose: the glyph leaves in 100ms, so the box is not double-exposed for a beat;
  the incoming glyph spends the last 50ms alone, arriving on the strong ease-out curve.

### How 150-in / 100-out survives a reversal

A glyph is not permanently "incoming" — each toggle reverses the roles. The duration that applies
to a transition is the one declared on the element in the state it is heading **to**. So both
glyphs carry the same rule:

- the class set for `opacity-100 scale-100` declares `duration-150`
- the class set for `opacity-0 scale-90` declares `duration-100`

Going light → dark, the moon's destination is visible (150ms) and the sun's destination is hidden
(100ms). Going dark → light, the sun's destination is visible (150ms) and the moon's destination is
hidden (100ms). Both directions get the same asymmetry with no JavaScript and no direction state.

### The component — new file `components/icons/icon-swap.tsx`

```tsx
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
```

Resulting DOM in the light state (for the reviewer to compare against):

```html
<span data-slot="icon-swap" aria-hidden="true" class="relative inline-flex size-6 items-center justify-center">
  <span data-glyph="off" class="… transition-[opacity,scale] ease-strong [scale:0.9] opacity-0 duration-100">moon</span>
  <span data-glyph="on"  class="… transition-[opacity,scale] ease-strong [scale:1] opacity-100 duration-150">sun</span>
</span>
```

Notes on the markup:

- The container is a `<span>`, not a `<div>`: `<button>` takes phrasing content. `size-6` keeps the
  glyph box at exactly 24px so the 44px targets, the island height and the phone row height do not
  move.
- `data-slot="icon-swap"` — deliberately **not** `data-slot="icon"`; `tests/e2e/theme.spec.ts`
  asserts `span[data-slot="icon"]` has count 0 in both theme controls, and that assertion must keep
  passing unchanged.
- `aria-hidden="true"` on the container: the glyphs are decorative, the button keeps its
  `aria-label` / `aria-pressed`, and the switch keeps `role="switch"` + `aria-checked`. The hidden
  glyph must never be announced.
- `on` is rendered after `off`, so the arriving-toward-visible glyph paints above the leaving one.
  Do not reorder the two spans.
- `[scale:1]` / `[scale:0.9]` write the individual `scale` property directly, which is what
  `transition-[opacity,scale]` transitions. Do not swap these for `transform` or for `scale-90`/
  `scale-100`, which could land on a different declaration than the transition names.

### Call sites

**`components/theme-toggle.tsx` — island button** (replaces lines 42-51):

```tsx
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
```

**`components/theme-toggle.tsx` — phone switch row** (replaces lines 70-79): the identical block.

`active={light}` is what preserves the neutral state: `useTheme` reports `theme: null` until the
layout effect reads the applied attribute, `light` is `theme === 'light'`, so the neutral first render
puts the static moon in front and the sun at `opacity-0`. The island keeps `aria-pressed` only once
`known`, and the phone `Switch` keeps rendering unchecked. No theme semantics change.

**`components/site-header.tsx` — menu button** (replaces lines 211-215):

```tsx
									<IconSwap
										active={open}
										off={<Menu {...PIXEL_ICON_PROPS} />}
										on={<Close {...PIXEL_ICON_PROPS} />}
									/>
```

### The frame-loop constraint (read this before writing the call sites)

`AnimatedPxlKitIcon` used to exist in the DOM only while light. Both glyphs now stay mounted, so in
dark mode a sun is sitting in the DOM at `opacity-0`. It must not animate there. Pass
**`playing={!reduced && light}`** — the sun is mounted always, plays only in light and only when
reduced motion is off. In `@pxlkit/core` 1.4.0 (`package.json:22`), `AnimatedPxlKitIcon` drives its
frames from a layout effect, and `shouldPlay()` returns false whenever `playing` is `false`, which
stops the interval clock. Dependencies are not installed in this checkout, so confirm the exact call
in `node_modules/@pxlkit/core/dist/index.js` after `npm ci`. A hidden icon runs no frame loop and
holds frame 0.

This also means the sun's frost-frame reads: in light with reduced motion, `playing` is false and the
visible sun holds its first frame, exactly as today.

### `PORTING.md` line 153

"Motion is limited to colour, border, shadow and a 160ms ease-out." The icons sit inside controls
that already animate (the switch thumb slides over 160ms, the island transitions its box-shadow at
200ms, the buttons transition colour at 160ms); this is a state-indication swap inside an animating
control, not added decoration. Note it in `PORTING.md` only if you are editing that file for another
reason — this plan does not change it.

## Repo conventions to follow

- **Easing tokens live in `@theme inline` in `app/globals.css:7-77`**, alongside `--radius-*` and
  `--text-*`. The curve `cubic-bezier(0.23, 1, 0.32, 1)` is already used by hand in
  `components/site-header.tsx:154` (`[transition:transform_280ms_cubic-bezier(0.23,1,0.32,1),…]`);
  the token exists so this plan and plan 001 stop hand-typing it.
- **`cn()` merges, it never composes.** `components/ui/switch.tsx:17-22` is the exemplar: base class
  string first, conditionals second, full class names only, no template strings.
- **`components/icons/` holds presentational icon files** — `index.tsx` (the SVG shell and
  `PIXEL_ICON_PROPS`), `nav-mark.tsx`, `footer-scene.tsx`. Files there must contain no `<symbol>`,
  no "sprite" reference and no hand-inlined `<rect>`/`<path>`; `scripts/check-artifacts.mjs:56-68`
  enforces the first two on every `.ts`/`.tsx` in that directory.
- **`data-slot` hooks** mark structural parts for tests (`data-slot="button"`,
  `data-slot="switch"`, `data-slot="switch-thumb"`, `data-slot="icon"`). Follow the pattern.
- **Files are tab-indented, single-quoted, semicolons, 80-column** (`biome.json:20-31`).
- **Component shape**: a `type XProps` above the function, one short doc comment, no `'use client'`
  unless hooks or browser APIs are used. `components/icons/icon-swap.tsx` has neither, so it stays
  directive-free and importable from either world.

## Steps

1. **Add the shared easing token (idempotent).** Open `app/globals.css` and look inside the
   `@theme inline { … }` block that opens at line 7; its last declaration is
   `--spacing-section: var(--section);` on line 76, and the closing brace is line 77.
   - If a line matching `--ease-strong` already exists anywhere in that block (plan 001 may have
     landed it), **skip this step**.
   - Otherwise insert as the last declaration in the block:

     ```css
     	--ease-strong: cubic-bezier(0.23, 1, 0.32, 1);
     ```

   This makes the utility `ease-strong` available to every component. Do not add it to `:root`,
   and do not edit any of the three dark-theme ramps.

2. **Create `components/icons/icon-swap.tsx`** with the exact contents in **Target → The
   component** above.

3. **Rewire the island button.** In `components/theme-toggle.tsx`, add the import (keep imports
   sorted, `@/components/icons/icon-swap` comes before `@/components/ui/button`):

   ```tsx
   import { IconSwap } from '@/components/icons/icon-swap';
   ```

   Then replace lines 42-51 (the `{dark ? … : …}` block inside `<Button>`) with the `IconSwap` call
   from **Target → Call sites**. `AnimatedPxlKitIcon`, `PxlKitIcon`, `Moon`, `PulsingSun` and
   `useReducedMotion` all stay imported and used.

4. **Rewire the phone switch row.** In the same file, replace lines 70-79 (the identical
   `{dark ? … : …}` block at the top of the `ThemeSwitch` row) with the same `IconSwap` call,
   including `playing={!reduced && light}`. Nothing else in that row changes — the `Label`,
   the `Switch` and its `data-theme-toggle` stay exactly as they are.

5. **Rewire the menu button.** In `components/site-header.tsx`, add
   `import { IconSwap } from '@/components/icons/icon-swap';` after the existing
   `import { PIXEL_ICON_PROPS } from '@/components/icons';`, then replace lines 211-215 with the
   `IconSwap` call from **Target → Call sites**. Keep the `aria-label`, `aria-controls` and
   `className` on the `Button` untouched.

6. **Update the two selectors in `tests/e2e/theme.spec.ts` that count icons.** Both glyphs are now
   always in the DOM, so `div:has(> img)` and `img` counts no longer express the state. Assert the
   glyph state by opacity instead, scoped to the control (the island button is still mounted but
   `display:none` at phone width, so an unscoped `[data-glyph]` locator would match twice).

   In the desktop test, replace lines 24-26:

   ```ts
   		const moon = toggle.locator('[data-glyph="off"]');
   		const sun = toggle.locator('[data-glyph="on"]');
   		await expect(moon).toHaveCSS('opacity', '1');
   		await expect(sun).toHaveCSS('opacity', '0');
   ```

   and replace lines 34-36 (after `toggle.click()`) with:

   ```ts
   		await expect(sun).toHaveCSS('opacity', '1');
   		await expect(moon).toHaveCSS('opacity', '0');
   		await expect(toggle.locator('span[data-slot="icon"]')).toHaveCount(0);
   ```

   In the mobile test, replace lines 72-78:

   ```ts
   		const control = panel.locator('[role="switch"]:visible');
   		const moon = panel.locator('[data-glyph="off"]');
   		const sun = panel.locator('[data-glyph="on"]');
   		await expect(control).toHaveCount(1);
   		await expect(control).toHaveAttribute('aria-checked', 'false');
   		await expect(moon).toHaveCSS('opacity', '1');
   		await expect(sun).toHaveCSS('opacity', '0');
   		await expect(panel.locator('span[data-slot="icon"]')).toHaveCount(0);
   ```

   and replace lines 86-89 (after `control.click()`) with:

   ```ts
   		await expect(control).toHaveAttribute('aria-checked', 'true');
   		await expect(sun).toHaveCSS('opacity', '1');
   		await expect(moon).toHaveCSS('opacity', '0');
   		await expect(panel.locator('span[data-slot="icon"]')).toHaveCount(0);
   ```

   The old `animated` / `icons` consts must be deleted with them or biome fails on unused
   variables. `toHaveCSS` retries, so it observes the correct value once the 100/150ms transition
   settles. No other test needs an edit: `tests/e2e/accessibility.spec.ts:218` counts
   `div:has(> img)` in dark and still finds exactly two (the stack gear and the sun), and
   `tests/e2e/layout.spec.ts:79-93` only checks that every `img` has `alt=""`, which
   `decorative` already guarantees.

## Boundaries

- **Do NOT touch `components/ui/switch.tsx`, `components/ui/button.tsx`, `components/ui/popover.tsx`
  or `components/ui/label.tsx`.** The thumb, track, island and menu geometry are out of scope.
- **Do NOT change theme semantics.** `components/use-theme.ts`, `lib/theme.ts` and the pre-paint
  script in `app/layout.tsx` stay byte-identical. `theme: null` before resolution must still
  render the moon in front, the island must still omit `aria-pressed` until `known`, and the phone
  `Switch` must still render unchecked in the neutral state.
- **Do NOT add motion to anything else.** No press-scale on these buttons, no hover scale, no
  transition on the nav links, no change to the 280ms island lift.
- **Do NOT use `@keyframes`, `animation`, or `motion`/Framer.** Keyframes restart from zero on a
  rapid second toggle; CSS transitions retarget.
- **Do NOT add `scale(0)`, `filter: blur()`, `will-change`, or `transition: all`.**
- **Do NOT change the 44px targets, the island height (`h-[60px]`), or the phone row height
  (`h-12`).** `size-6` is exactly the glyph size the icons already rendered at.
- **Do NOT give the swap container `data-slot="icon"`** — `tests/e2e/theme.spec.ts` asserts that
  count is 0.
- **Do NOT set `playing={!reduced}` on the sun.** A hidden icon must not run a frame loop; it is
  `playing={!reduced && light}`.
- **Do NOT add a dependency**, and do not hand-inline any SVG in the new component — leave the
  glyphs to `pixelarticons/react` and `@pxlkit/*`.
- **Do NOT add `dark:` utilities** for this. Both glyphs are always mounted; the token ramp and the
  glyph's own colours handle the theme.
- If a file does not match the excerpts above (drift since `f965418`), STOP and report instead of
  improvising.

## Verification

- **Mechanical** (run from the repo root, in this order; `npm run check` stops at the first
  failure):
  - `npm run lint` — biome check, no formatting or unused-variable errors.
    If it reports formatting only, run `npm run format` and re-run `npm run lint`.
  - `npm run typecheck` — `tsc --noEmit`, no errors. `IconSwap`'s `ReactNode` props accept both
    `PxlKitIcon` elements and the Pixarticons SVG elements.
  - `npm run check` — the full gate: lint, static export, typecheck, token check, artifact check,
    Playwright chromium. Expect `check: passed`, including the rewritten theme assertions and the
    unchanged `accessibility` / `layout` icon tests.
- **Feel check** (`npm run serve`, then `http://localhost:3100`):
  - Click the island theme button 5 times as fast as you can. Each click retargets: no glyph
    restarts from a smaller scale, and at no point are both glyphs fully visible for a beat — the
    moon goes first, the sun takes the extra 50ms alone.
  - Do the same on the phone row at 390px (open the menu, then tap the switch 5 times). Confirm the
    glyph swap and the thumb's 160ms slide now read as one controlled move, not one animated thing
    beside one popping thing.
  - Open and close the phone menu repeatedly: `Menu` → `Close` crosses over with the same timing and
    never double-exposes.
  - In DevTools, Animations panel, set playback to 10%: confirm each glyph's `opacity` and `scale`
    interpolate together (0.9 → 1 while fading in, 1 → 0.9 while fading out), that the leaving
    glyph finishes before the arriving one, and that the box is never empty mid-swap.
  - Look at the swap at 200% zoom on a 1x display: the 0.9 scale of pixel art is a small step, not
    a wobble. If it reads as blurry, do not enlarge the scale range — it is capped at 0.9 on
    purpose.
  - Turn the theme to dark and watch the Performance panel for ~3s with the sun hidden: no
    interval/rAF work from the sun. Or read the call site: `playing={!reduced && light}`. Then
    confirm the sun does animate in light.
  - Enable reduced motion (DevTools → Rendering → Emulate `prefers-reduced-motion: reduce`) and
    confirm the swap is instant in both directions and that the sun holds frame 0 while light.
  - Reload with the OS in light and an explicit light choice stored: the icon resolves from moon to
    sun once, over the same 150ms. That is the neutral→resolved transition, it is not a bug, and it
    must not be "fixed" with keyframes or a mount guard.
- **Done when**: no glyph appears or disappears in a single painted frame in either direction, the
  hidden glyph's computed `opacity` is exactly `0` in both themes (and `1` for the shown one), and
  `npm run check` passes without touching the switch, the theme state, or any test other than the
  two selector blocks in `tests/e2e/theme.spec.ts`.
