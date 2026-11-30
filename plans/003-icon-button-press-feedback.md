# 003 — Give the island's icon buttons press feedback

- **Status**: DONE
- **Commit**: f965418
- **Severity**: LOW
- **Category**: 3. Physicality & origin (press feedback), bounded by 1. Purpose & frequency
- **Estimated scope**: 2 files, 3 class-token edits, no net lines

## Problem

The island holds the two controls a reader touches most often, and neither one responds to being
pressed. Only the `line` variant has press feedback, so the hero CTA compresses while the theme button
and the menu button feel inert under the finger.

`components/ui/button.tsx:6` — base string, verbatim:

```tsx
'group/button inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-control border bg-clip-padding text-nav font-medium tracking-[-0.01em] whitespace-nowrap transition-[background-color,border-color,color,transform] duration-[160ms] ease-out select-none focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-data disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
```

`components/ui/button.tsx:10` and `:12` — the variant map, verbatim:

```tsx
line: 'border-line-strong bg-transparent text-ink hover:border-ink hover:bg-tint active:scale-[0.985]',
ghost: 'border-0 text-copy hover:bg-tint hover:text-ink',
icon: 'size-11 border-[color-mix(in_srgb,var(--ink)_22%,transparent)] bg-transparent p-0 text-ink hover:border-ink hover:bg-tint',
```

`icon` is used in exactly one place, the island theme button at `components/theme-toggle.tsx:26-30`:

```tsx
<Button
	type="button"
	variant="icon"
	size="icon"
	className="icon-btn theme-toggle max-[861px]:hidden"
```

The menu button at `components/site-header.tsx:196-216` uses `ghost` + `size="icon"`, so it inherits the
ghost variant's total lack of press state. Its className, `components/site-header.tsx:203`:

```tsx
className="menu-btn min-[861px]:hidden text-ink"
```

Editing the `ghost` variant to fix it would be wrong: the desktop nav links are built from the same
variant at `components/site-header.tsx:174-189` via `buttonVariants({ variant: 'ghost', size: 'nav' })`,
so every nav label would scale on press too.

### One correction to the assumption in the brief

The brief states the base already transitions `transform`, so a `scale` utility would animate. In
Tailwind 4.3.3 (`package.json:46`) that is not what the utilities compile to. Tailwind v4 emits scaling
utilities as the standalone `scale` property, and the base's transition list names `transform` only.
Dependencies are not installed in this checkout, so confirm the shape after `npm ci` by running
`npm run build` and grepping `out/_next/static/css/` for `scale:`. The utilities compile to:

```css
/* expected shape */
.transition-\[background-color\,border-color\,color\,transform\] {
  transition-property: background-color, border-color, color, transform;
}
.active\:scale-\[0\.985\]:active {
  scale: .985;
}
```

`transition-property: transform` does not cover the `scale` property. So today the `line` variant's
press is a one-frame snap, and adding `active:scale-[0.96]` on its own would produce a snap on the icon
buttons too: a hard 4% jump on a 44px control, which reads as a glitch rather than a press. The target
below therefore also appends `scale` to the base's transition list. This is one property added to an
existing list — the duration (`160ms`) and easing (`ease-out`) are unchanged and not duplicated.

## Target

Press feedback on exactly the two island buttons, at the existing duration and curve:

- `components/ui/button.tsx:6` — transition list gains one property:

```tsx
// target, base string (only the transition-[…] utility changes)
transition-[background-color,border-color,color,transform,scale] duration-[160ms] ease-out
```

- `components/ui/button.tsx:12` — icon variant appends the press scale:

```tsx
icon: 'size-11 border-[color-mix(in_srgb,var(--ink)_22%,transparent)] bg-transparent p-0 text-ink hover:border-ink hover:bg-tint active:scale-[0.96]',
```

- `components/site-header.tsx:203` — menu button className appends the same press scale:

```tsx
className="menu-btn min-[861px]:hidden text-ink active:scale-[0.96]"
```

Resulting behaviour: while `:active`, the painted box is 96% of its layout box — 44px painted as
42.24px — interpolated over 160ms on `ease-out`, then back over the same 160ms on release. `scale`
originates from the element centre by default, which is correct for a press. No spring, no keyframes,
so nothing bounces or restarts.

Do not touch the `line` variant's existing `active:scale-[0.985]`. The two depths differ on purpose:
1.5% on a wide text button is visible, while 4% on a 44px square icon is the smallest step that reads
at all on a button this size.

Reduced motion is already covered by the global block at `app/globals.css:266-280`, which collapses
every transition duration, so no extra handling is needed here.

## Repo conventions to follow

- Motion lives in Tailwind utilities on the element, with `duration-[160ms] ease-out` as the house
  button timing — the same pair is used by the switch thumb
  (`components/ui/switch.tsx:27`) and the skip link (`components/skip-link.tsx:5`). Do not introduce a
  new duration, easing token, or `@keyframes`.
- Press feedback is expressed as an `active:` variant on the element that owns the surface, e.g. the
  existing `line` variant at `components/ui/button.tsx:10`. Follow that shape; do not add a wrapper,
  a shadow, or an opacity change.
- Variant-scoped behaviour goes in the `cva` map in `components/ui/button.tsx`; one-off behaviour goes
  in the call site's `className`, merged through `cn()` (site-header already imports it at
  `components/site-header.tsx:16`). `cn` uses tailwind-merge, which understands `scale` as its own
  class group, so an `active:scale-*` in a call site would win over a variant's — there is no variant
  scale here, so nothing is merged away.
- Keep the prototype class hooks intact: `menu-btn`, `icon-btn`, `theme-toggle` must survive verbatim;
  append the new utility after them.

## Steps

1. **`components/ui/button.tsx:6`** — in the base string, replace
   `transition-[background-color,border-color,color,transform]` with
   `transition-[background-color,border-color,color,transform,scale]`. Change nothing else in the line,
   in particular leave `duration-[160ms] ease-out` alone.

2. **`components/ui/button.tsx:12`** — append ` active:scale-[0.96]` to the `icon` variant string, inside
   the quotes, after `hover:bg-tint`. The line must end:

```tsx
icon: 'size-11 border-[color-mix(in_srgb,var(--ink)_22%,transparent)] bg-transparent p-0 text-ink hover:border-ink hover:bg-tint active:scale-[0.96]',
```

   Do not edit lines `:10` (`line`) or `:11` (`ghost`).

3. **`components/site-header.tsx:203`** — append ` active:scale-[0.96]` to the menu Button's className:

```tsx
className="menu-btn min-[861px]:hidden text-ink active:scale-[0.96]"
```

   Nothing else in that `Button` changes: `variant="ghost"`, `size="icon"`, the ref, the aria-label and
   `aria-controls` stay exactly as they are.

4. Confirm the diff is three token edits total: one property added to a transition list, one utility on
   the `icon` variant, one utility on the menu button. No file may change beyond these two.

## Boundaries

- Do NOT modify `components/ui/switch.tsx`; the switch's track and thumb already have their own
  feedback and its own 160ms timing.
- Do NOT modify `components/hero.tsx` or the social strip at `components/hero.tsx:66-91` — scaling one
  cell of a joined strip opens a seam against its neighbour.
- Do NOT modify `components/skip-link.tsx`.
- Do NOT add press scale to the `ghost` variant, to `buttonVariants({ variant: 'ghost', size: 'nav' })`,
  or to the phone menu links at `components/site-header.tsx:230-239`.
- Do NOT change markup, add a variant, add a `transform-origin`, add a shadow, or add a dependency.
- Do NOT introduce a second duration, a second easing, a `transition-all`, or a keyframe animation.
- Do NOT change `DESIGN.md`, `app/globals.css`, `content/`, or any test.
- Ignore `C:\Users\vansi\Projects\portfolio\web\` entirely; it is an unrelated old checkout.
- Do not run `npm install`, and never run `npm run check` while a dev server or test run is active in
  this checkout (`.next`, `out`, and port 3100 are shared).
- If a step does not match the code you find (line numbers drifted since commit `f965418`), STOP and
  report instead of improvising.
- If you test on iOS Safari and see no press response, do not add touch handlers to work around it;
  report it instead.

## Verification

- **Mechanical**:
  - `npm run lint` → clean (`biome check`, no formatting complaints; the edits are whitespace-neutral).
  - `npm run typecheck` → no errors (`tsc --noEmit --incremental false`).
  - `npm run check` → runs lint, `next build`, typecheck, token check, artifact check, then Playwright
    chromium; must end with `check: passed`. This covers the 44px target specs at
    `tests/e2e/layout.spec.ts:121` and `:138` — they measure the resting box, so they must still pass.
- **Feel check** (run `npm run dev`, or `npm run build && npm run serve` on a fresh `out/`):
  - At 1440px wide, press and hold the theme button in the island (the moon/sun at the right of the
    bar). It should compress slightly and come back smoothly on release, with no overshoot.
  - At 390px wide, press and hold the hamburger. Same compression, same return. Release without
    clicking: it must unwind from wherever it got to, not restart.
  - Hover and press the desktop nav labels (About / Stack / Work) at 1440px. They must NOT scale; only
    the background/text hover changes.
  - Press and release quickly several times. The motion must retarget from the current scale and must
    not visibly bounce or lag.
  - Confirm no layout shift: the island does not resize, its border does not move, and the button's
    layout box stays 44 by 44 (`size-11`). Only the painted box shrinks to 42.24px while held.
  - In DevTools, select the menu button, open the Elements panel's `:hov` menu, tick `:active`, then read
    Computed → `scale`. It must read `0.96`. Read `scale`, not `transform`: Tailwind emits the standalone
    `scale` property here, so `transform` stays `none` and `getComputedStyle(el).transform` is not the
    check to use.
  - With `:active` still forced on a desktop nav label, Computed → `scale` must read `none`.
  - In the Rendering panel, emulate `prefers-reduced-motion: reduce`, then press both buttons: the
    compression still appears (it is feedback, not decoration) but happens instantly with no animation,
    and the computed `transition-duration` collapses to `0.01ms` via `app/globals.css:270-279`.
- **Done when**: at 390px, holding the menu button through DevTools `:active` shows computed
  `scale: 0.96` and the theme button shows the same, while a desktop nav label at 1440px shows
  `scale: none`; `npm run check` prints `check: passed`.
