# Mobile dock and menu drawer spec, 2026-11-29

Branch `develop`, commit `f965418`.

## Purpose

On phones, the nav island docks to the bottom edge, and the hamburger opens a drawer that
rises from that same edge. The menu stops being a panel hanging under a top bar and becomes a
thumb-reachable sheet. Desktop navigation is unchanged.

Why: the bar and the menu are the two things a phone reader reaches for most, and both should
be inside the thumb arc. A sheet from the bottom edge also tells the reader where the menu came
from, which the anchored popover never did.

## Current state

- `components/site-header.tsx` renders the island `fixed top-4`, hiding on scroll by
  translating up (`data-[hidden]:[transform:translateY(-120%)]`). It closes the menu when
  scrolling down past 180px, when the viewport reaches 861px, and on a nav click; it never
  hides while the menu is open or keyboard focus is inside.
- The phone menu is a Base UI `Popover` anchored to the bar (`PopoverContent` in
  `components/ui/popover.tsx`), containing three nav rows and the phone theme switch.
- `tests/e2e/navigation.spec.ts` asserts the popover contract: `#site-nav`, `data-open`,
  Escape returning focus to the trigger, `aria-controls`, close at 861px, the panel's paper
  background, and the 50 by 44 switch.
- `DESIGN.md` fixes the island at 60px (56px on phones) as the only elevated surface, puts the
  phone menu panel at the 10px island radius, and requires 44px targets.
- `PORTING.md` §"Mobile menu" describes the prototype's panel under the island. This change is
  a deliberate departure from the port, not a port of it.

## Decisions

1. **One header, responsive position.** Keep the single `SiteHeader`. Add phone-only utilities
   that clear `top` and pin the bar to `bottom` with the safe-area inset, and add
   `viewportFit: "cover"` to the `viewport` export in `app/layout.tsx` so `env()` resolves on
   iOS. Desktop keeps `top-4`.
2. **The hide direction follows the dock.** Replace the hard-coded `-120%` with a custom
   property, `-120%` at desktop and `120%` under 861px, consumed by the existing
   `data-[hidden]` transform. Thresholds, the pin after a nav click, the focus guard, and the
   "never hide while open" rule stay as they are.
3. **The drawer is Base UI, not Vaul.** `npx --yes shadcn@4.23.1 add drawer` (pinned, not
   `@latest`) writes `components/ui/drawer.tsx` from the `base-nova` registry, which imports
   `@base-ui/react/drawer`. `@base-ui/react` and `cn` are already dependencies, so this adds
   no package. Three local edits to the generated file are recorded in a comment at its top:
   the `cn` import points at `@/lib/utils`, the popup's top radius becomes `rounded-t-island`,
   and the overlay's fill becomes the scrim. Everything else is applied at the call site.
4. **It replaces the Popover only on phones.** The trigger is the existing hamburger
   (`menu-btn`), hidden at 861px and up, so the desktop nav is untouched. The header's `open`
   state drives the drawer through `open` / `onOpenChange`; the matchMedia close, the
   nav-click close, and the `onNavLinkClick` pin stay.
5. **Sheet geometry.** Content-height (no snap points, no nested drawers), top corners at the
   10px island radius, `paper` fill, a `line-strong` hairline on the top edge, a 36 by 4px
   grab handle in `line-strong`, no drop shadow, and a fixed `rgba(0, 0, 0, 0.28)` scrim. The
   scrim is the one raw black on the site because it is neither paper nor ink; it is recorded
   in `DESIGN.md` as part of the new `menu-sheet` entry. The drawer keeps the registry's
   `z-50`, and the docked bar drops to `z-40` under 861px so the sheet and scrim cover it. The
   skip link stays at `z-70` and remains reachable.
6. **Modal semantics are accepted.** The drawer traps focus, locks body scroll, closes on
   Escape, on the scrim, on a downward swipe, and returns focus to the trigger. This differs
   from the non-modal popover and is the point of the change.
7. **Content parity.** Three nav rows at 44px with the 6px secondary radius, plus the existing
   `ThemeSwitch` row. The nav keeps `id="site-nav"`, `aria-label="Site"`, and is wrapped in a
   visually hidden `Drawer.Title` so the sheet has an accessible name. No new copy.
8. **Motion is the drawer's own.** 450ms on `cubic-bezier(0.32, 0.72, 0, 1)` for the sheet and
   the scrim, with swipe tracking and velocity-based dismissal from Base UI. The generated
   transition list is kept as generated; the sheet never uses snap points, so the `height`
   entry is inert. The global reduced-motion reset still collapses the durations; direct
   manipulation during a swipe is not decoration and stays.
9. **Docs move with the code.** Add a `menu-sheet` component entry and the docked-phone
   position to `DESIGN.md`; add a port decision to `PORTING.md` that the phone menu is a
   bottom sheet, not the prototype's under-island panel; update the `AGENTS.md` tree and the
   navigation trap. `MANIFEST.txt` stays verbatim.
10. **Tests describe the sheet.** Rewrite the popover assertions in `navigation.spec.ts` around
    the drawer: trigger opens it, Escape and a nav row close it, focus returns to the trigger,
    the scrim covers the bar, the sheet's fill is paper, the switch is still 50 by 44, it
    closes at the desktop breakpoint, and at 1440px the bar is still at the top with no
    hamburger.
11. **The earlier animation plan is retired.** `plans/001-mobile-menu-entrance.md` describes a
    popover that will no longer exist; mark it superseded. Plans 002 and 003 still apply.

## Non-goals

- Any change at 861px and up: same island, same top position, same inline nav links.
- Snap points, nested drawers, or a persistent bottom nav bar.
- Changing nav labels, the theme switch, or any type, colour, radius, or spacing token.
- Keeping the popover as a fallback. One menu implementation, not two.
- Editing `MANIFEST.txt`.

## Calls I made that you can overturn

- **Content-height sheet** rather than a half-screen sheet with snap points. The menu is four
  rows; a tall sheet would be mostly empty.
- **10px top radius**, matching today's menu panel, rather than the 14px `surface` radius
  reserved for large panels.
- **Fixed black scrim** rather than a new colour role, so `DESIGN.md` colours stay at six.
- **Keep the generated drawer file unmodified** and override at the call site, trading a few
  duplicated utilities for painless regeneration.

## Verification

`npm run lint`, `npm run typecheck`, `npm run check`, `npm run test:browsers`. Then on a phone
viewport: the bar sits above the home indicator, hides downward on scroll and returns on
scroll up, the hamburger opens the sheet from the bottom edge over the scrim, a row closes it
and lands on the section, Escape returns focus to the hamburger, and the theme switch still
works inside the sheet. At 1440px nothing moved. With reduced motion the sheet appears in one
frame. `npx designmd lint DESIGN.md` stays clean.
