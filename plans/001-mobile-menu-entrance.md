# 001 — Make the phone menu enter from the island bar

> **SUPERSEDED.** The popover this plan animates no longer exists; the phone menu is now the bottom
> drawer specified in `docs/superpowers/specs/2026-11-29-mobile-dock-drawer.md`.

- **Status**: SUPERSEDED
- **Commit**: f965418
- **Severity**: MEDIUM
- **Category**: Physicality & origin
- **Estimated scope**: 2 files, 1 added declaration + 1 className string, ~10 lines total

## Problem

The phone menu is a Base UI `Popover` portaled out of the header, anchored to the island
bar. It has no entrance and no exit: it paints fully opaque and fully scaled in one frame,
and vanishes in one frame when dismissed. Nothing in its styling tells the reader that the
panel came from the bar it is attached to, so opening the menu reads as a jump cut rather
than a surface appearing from its trigger.

Frequency: **occasional** (the phone menu, opened a few times per visit), so a standard
entrance is allowed. Purpose: **spatial consistency** and **preventing a jarring change** —
the panel is spatially connected to the island bar, and motion is the thing that says so.

Current popup styling — no transition, no origin, no starting or ending state
(`components/ui/popover.tsx:35-42`):

```tsx
				<PopoverPrimitive.Popup
					data-slot="popover-content"
					className={cn(
						'z-50 flex w-[calc(100vw-24px)] flex-col gap-0 rounded-island border border-line-strong bg-paper p-1.5 text-nav text-ink shadow-[var(--menu-shadow)]',
						className
					)}
					{...props}
				/>
```

The anchor is the island bar itself, not the menu button, and it sits 8px below it
(`components/site-header.tsx:219-229`). This is what makes an origin other than center
correct here:

```tsx
						<PopoverContent
							id="site-nav"
							anchor={barRef}
							side="bottom"
							align="center"
							sideOffset={8}
							role="navigation"
							aria-label="Site"
							render={<nav />}
							className="nav"
						>
```

Base UI already provides everything this plan needs, and the repo already depends on it:
`@base-ui/react` **1.9.0** (`package.json:21`) emits `data-starting-style` and
`data-ending-style` on the popup, and sets a `--transform-origin` custom property on the
positioner. Dependencies are not installed in this checkout — `node_modules/` is absent — so
confirm the two hooks after `npm ci` by opening
`node_modules/@base-ui/react/popover/popup/PopoverPopupDataAttributes.d.ts` and
`node_modules/@base-ui/react/popover/positioner/PopoverPositionerCssVars.d.ts`. Because custom
properties inherit, the popup — a DOM child of the positioner — can read that value directly.
Nothing is being wired up that the library does not already emit.

## Target

Exact end state. Nothing here is negotiable or approximate.

**Token** — last declaration inside the `@theme inline` block of `app/globals.css`, which
currently ends at `app/globals.css:75-77`:

```css
	--spacing-pad: var(--pad);
	--spacing-section: var(--section);
	--ease-strong: cubic-bezier(0.23, 1, 0.32, 1);
}
```

Tailwind v4's `--ease-*` theme namespace is what turns that declaration into the
`ease-strong` utility. Nothing else registers it.

**Popup className** — the base string in `components/ui/popover.tsx`, motion classes appended
after the existing ones and before the caller's `className` slot:

```tsx
						'z-50 flex w-[calc(100vw-24px)] flex-col gap-0 rounded-island border border-line-strong bg-paper p-1.5 text-nav text-ink shadow-[var(--menu-shadow)] origin-[var(--transform-origin)] transition-[opacity,scale] duration-200 ease-strong data-[starting-style]:scale-[0.96] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.96] data-[ending-style]:opacity-0 data-[ending-style]:duration-150',
```

Which resolves to:

```css
/* target */
.popover {
	transform-origin: var(--transform-origin);
	transition-property: opacity, scale;
	transition-duration: 200ms;
	transition-timing-function: cubic-bezier(0.23, 1, 0.32, 1); /* ease-strong */
}
.popover[data-starting-style],
.popover[data-ending-style] {
	scale: 0.96;
	opacity: 0;
}
.popover[data-ending-style] {
	transition-duration: 150ms;
}
```

Fixed decisions, for the executor:

- **200ms in, 150ms out.** A small popover (dropdown budget 150–250ms); the exit is shorter
  because the reader has already decided to dismiss.
- **0.96 floor, never `scale(0)`.** Nothing appears from nothing. 0.96 is inside the
  0.9–0.97 range and is the maximum scale change this plan allows.
- **Transitions, not keyframes.** A CSS transition retargets from its current value if the
  menu is reopened mid-exit; a `@keyframes` animation would snap back to `scale(0.96)` and
  restart. Do not add `@starting-style` in CSS either — Base UI's `data-starting-style`
  attribute is the equivalent hook and is already emitted.
- **`transition-[opacity,scale]`, not `transition-all`.** Only two properties animate, both
  composite-only. Do not add `will-change`; the surface is small and short-lived.
- **No `translate`.** The panel must not slide away from the bar; it scales up from the
  anchor edge it is already touching.

## Repo conventions to follow

- **Easing lives in the Tailwind theme**, so the utility name is the token name. `app/globals.css`
  `@theme inline` already maps every design value this way (`--text-nav`, `--radius-island`,
  `--spacing-section`); `--ease-strong` follows the same pattern and generates `ease-strong`.
- **The curve is not new.** `components/site-header.tsx:154` already hard-codes it for the
  island hide:

  ```
  [transition:transform_280ms_cubic-bezier(0.23,1,0.32,1),opacity_200ms_ease-out]
  ```

  `--ease-strong: cubic-bezier(0.23, 1, 0.32, 1)` is the shared, named form of that exact
  curve. Do **not** change line 154 in this plan; it is out of scope and stays hard-coded.
- **Duration idiom**: `components/ui/switch.tsx:27` is the exemplar for a short, property-
  scoped transition written as utilities rather than raw CSS:

  ```tsx
  				className="pointer-events-none absolute top-[15px] left-[10px] block size-[14px] rounded-full bg-subtle transition-[transform,background-color] duration-[160ms] ease-out data-checked:[transform:translateX(14px)] data-checked:bg-data"
  ```

  Copy that shape: explicit property list, explicit duration, explicit easing, state via a
  `data-*` variant. Do not use `transition-all`.
- **Reduced motion already collapses this.** `app/globals.css:266-280`:

  ```css
  @media (prefers-reduced-motion: reduce) {
  	*,
  	*::before,
  	*::after {
  		animation-duration: 0.01ms !important;
  		animation-iteration-count: 1 !important;
  		transition-duration: 0.01ms !important;
  		scroll-behavior: auto !important;
  	}
  }
  ```

  A 0.01ms duration means the popup crosses from `scale(0.96)` / `opacity: 0` to its open
  state inside a single frame, which is the required behaviour. **Do not modify this block**
  and do not add a per-component reduced-motion override.
- **`PORTING.md:153` reads "Motion is limited to colour, border, shadow and a 160ms ease-out."**
  The island already animates transform and opacity (`components/site-header.tsx:154`), so this
  plan extends that adopted motion language to a trigger-anchored surface rather than inventing
  a new one.
- **Class strings must be static.** Tailwind v4 scans source text, so every class above must
  be written out in full — no template interpolation, no class built from a variable. `cn()`
  is only there to merge the caller's `className` (`"nav"`, which sets no motion property),
  never to compose sizing or motion.

## Steps

### 1. Add the shared curve token

In `app/globals.css`, inside the `@theme inline` block that opens at line 7, insert one
declaration as the final entry, immediately after `--spacing-section: var(--section);`:

```diff
 	--spacing-pad: var(--pad);
 	--spacing-section: var(--section);
+	--ease-strong: cubic-bezier(0.23, 1, 0.32, 1);
 }
```

Leave the `:root` block and both dark ramps untouched — this token is not colour, so it has
no dark counterpart.

### 2. Give the popup an origin, an entrance, and an exit

In `components/ui/popover.tsx`, replace the single class string inside the `cn(...)` call on
line 38. Resulting component body, unchanged apart from that string:

```tsx
function PopoverContent({
	className,
	align = 'center',
	side = 'bottom',
	sideOffset = 4,
	anchor,
	...props
}: PopoverPrimitive.Popup.Props &
	Pick<
		PopoverPrimitive.Positioner.Props,
		'align' | 'side' | 'sideOffset' | 'anchor'
	>) {
	return (
		<PopoverPrimitive.Portal>
			<PopoverPrimitive.Positioner
				anchor={anchor}
				align={align}
				side={side}
				sideOffset={sideOffset}
				className="isolate z-50"
			>
				<PopoverPrimitive.Popup
					data-slot="popover-content"
					className={cn(
						'z-50 flex w-[calc(100vw-24px)] flex-col gap-0 rounded-island border border-line-strong bg-paper p-1.5 text-nav text-ink shadow-[var(--menu-shadow)] origin-[var(--transform-origin)] transition-[opacity,scale] duration-200 ease-strong data-[starting-style]:scale-[0.96] data-[starting-style]:opacity-0 data-[ending-style]:scale-[0.96] data-[ending-style]:opacity-0 data-[ending-style]:duration-150',
						className
					)}
					{...props}
				/>
			</PopoverPrimitive.Positioner>
		</PopoverPrimitive.Portal>
	);
}
```

That is the whole change: nine utilities added to one string, one declaration added to the
theme block. Nothing else in the file moves — not the `Positioner` props, not the `Portal`,
not the `data-slot`.

### 3. Confirm the single call site still needs no change

`PopoverContent` has exactly one consumer, `components/site-header.tsx:219`, which passes
`className="nav"`. `"nav"` sets no opacity, scale, transform-origin, transition or duration
class, so `cn()` keeps every added utility. **No edit to `site-header.tsx` is part of this
plan.** If you find a second consumer at execution time, stop and report rather than
styling around it.

## Boundaries

- **Do NOT modify any source file other than** `app/globals.css` (one declaration) and
  `components/ui/popover.tsx` (one className string).
- **Do NOT change markup, ARIA, roles, focus behaviour, or the anchor/side/align/sideOffset
  props.** `anchor={barRef}`, `side="bottom"`, `align="center"`, `sideOffset={8}` stay exactly
  as they are. Motion properties only.
- **Do NOT touch `components/site-header.tsx:154`.** The hard-coded
  `cubic-bezier(0.23,1,0.32,1)` there stays; this plan only names the curve for new use.
- **Do NOT add a keyframes animation or a CSS `@starting-style` block.** Base UI's
  `data-starting-style` / `data-ending-style` are the hooks; transitions are what make
  reopening mid-exit retarget.
- **Do NOT modify the reduced-motion block at `app/globals.css:266-280`**, and do not add a
  component-level reduced-motion override. The global collapse is the mechanism.
- **Do NOT use `scale(0)`, scale below 0.96, `transition-all`, `will-change`, or a duration
  above 250ms.** 200ms in / 150ms out / 0.96 is the whole spec.
- **Do NOT add `dark:` utilities.** The popup is token-driven; no design-critical dark
  variant is needed for motion.
- **Do NOT edit `DESIGN.md`.** It has no motion section and the change touches no role
  colour, so `npm run lint:design` and `scripts/check-tokens.mjs` are unaffected.
- **Do NOT add dependencies**, run `npm install`, or edit `web/` — that directory is an
  unrelated old checkout and out of scope entirely.
- **If a step doesn't match the code you find** (drift since commit `f965418`), STOP and
  report instead of improvising.

## Verification

- **Mechanical**, from the repo root, in this order:
  - `npm run lint` — biome check passes with no formatting or lint error. Expect the long
    class string to be accepted as-is; if biome reformats it, accept formatting only, never a
    semantic change.
  - `npm run typecheck` — `tsc --noEmit` passes.
  - `npm run check` — runs lint, build, typecheck, `check-tokens`, `check-artifacts` and the
    chromium e2e suite; it stops at the first failure. Expect a full pass. The suite already
    opens `#site-nav` (`tests/e2e/navigation.spec.ts`, `layout.spec.ts`,
    `accessibility.spec.ts`) and asserts the reduced-motion collapse
    (`tests/e2e/accessibility.spec.ts:243-266`); Playwright's `toBeVisible()` treats
    `opacity: 0` as visible, so the entrance must not turn any existing assertion red.
- **Feel check** — `npm run build && npm run serve`, open `http://localhost:3100` in Chromium,
  set the viewport to **390px wide** (phone layout, where `button.menu-btn` is visible), then:
  - Open the menu with the menu button. It should grow from the edge nearest the island bar
    — the top edge of the panel, horizontally at the bar's centre — not from the panel's
    centre. It must never appear from a point.
  - Open DevTools → Animations panel, set playback to **10%**, reopen. Confirm the scale runs
    smoothly from 0.96 to 1 while opacity goes 0 to 1, both over ~200ms, with no snap at the
    end and no slide in from below.
  - Open, then close and immediately reopen before the 150ms exit finishes. Confirm the
    panel **retargets from its current scale/opacity** and grows back to 1 — it must not jump
    to 0.96 and restart, and it must not flash fully opaque first.
  - Close the menu and watch the exit at 10%: it shrinks slightly and fades over ~150ms
    rather than disappearing in one frame, and the panel unmounts only after that.
  - Rendering panel → emulate `prefers-reduced-motion: reduce`. Open and close: the panel
    must appear and disappear in **one frame**, with no visible scaling or fade.
  - At 390px, resize slowly up past 861px with the menu open: it closes as before (the
    `matchMedia` handler in `site-header.tsx`), with no leftover panel or stuck opacity.
- **Done when**: with the menu open under the bar, devtools shows the popup's computed
  `transform-origin` is **not** `50% 50%` (it should be a top-anchored value derived from
  `--transform-origin`), its `transition-property` is `opacity, scale`, its
  `transition-timing-function` resolves through `ease-strong`, and
  `transition-duration` is `0.2s`. In dark mode and light mode alike, nothing else about the
  panel changed.
