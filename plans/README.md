# Animation plans

Four implementation plans for the `develop` checkout of the portfolio, written from the
opportunities found by `find-animation-opportunities` and specified with `improve-animations`.
Each plan is self-contained: exact files, verbatim current code, exact values, ordered steps,
boundaries, and a feel check. An executor needs no context from the conversation that produced
them.

Base commit: `f965418` (`develop`). Dependencies are **not** installed in this checkout, so run
`npm ci` from the repo root before executing any plan. The plans list verification commands but
were not run themselves.

## Plans

| # | Title | Severity | Status | Files |
| --- | --- | --- | --- | --- |
| 001 | Make the phone menu enter from the island bar | MEDIUM | SUPERSEDED | `components/ui/popover.tsx`, `app/globals.css` |
| 002 | Crossfade the theme and menu glyph swaps | MEDIUM | TODO | new `components/icons/icon-swap.tsx`, `components/theme-toggle.tsx`, `components/site-header.tsx`, `app/globals.css`, `tests/e2e/theme.spec.ts` |
| 003 | Give the island's icon buttons press feedback | LOW | TODO | `components/ui/button.tsx`, `components/site-header.tsx` |
| 004 | Give the hero one quiet first-load entrance | LOW | TODO | `components/hero.tsx`, `app/globals.css` |

Severity is the audit scale: HIGH is feel-breaking, MEDIUM is noticeably off, LOW is polish.
004 is additive rather than corrective and carries its own abandon condition.

001 is superseded: the popover it animates was replaced by the bottom drawer in
`docs/superpowers/specs/2026-11-29-mobile-dock-drawer.md`, which also owns the docked island. 002 and
003 still apply, and 004 remains optional.

## Execution order

1. **001** — superseded by the drawer; 002 now creates the shared `--ease-strong` token instead.
2. **003** — three class edits, and it repairs the existing `line` press that currently snaps
   because Tailwind v4 compiles `scale-*` to the standalone `scale` property.
3. **002** — the largest plan: one new component, three call sites, and the only plan that
   rewrites tests.
4. **004** — optional. Run it last, measure LCP before and after, and revert if the median
   regresses by more than 100ms.

## Dependencies and collisions

- **Shared token.** 001 adds `--ease-strong: cubic-bezier(0.23, 1, 0.32, 1)` to `@theme inline`.
  002 and 004 depend on it and each carry an idempotent "add if absent, skip if present" step, so
  they are safe in isolation but must not add a second copy.
- **`components/site-header.tsx` is touched by 002 and 003.** 003 edits the menu button's
  `className` at line 203; 002 replaces the icon conditional at lines 211-215 and adds an import
  near the top. Both are small and in different regions, but do not run them in parallel in the
  same working tree. Run 003 first, then 002.
- **`app/globals.css` is touched by 001, 002, and 004** in three different regions: the
  `@theme inline` block (001, idempotently 002 and 004) and the reduced-motion media query (004
  only). No region overlaps.
- **No other plan edits tests.** 002 rewrites four assertion blocks in `tests/e2e/theme.spec.ts`
  because both glyphs stay mounted; the `span[data-slot="icon"]` count assertions survive
  unchanged because the new container uses `data-slot="icon-swap"`.

## Notes from the review of these plans

- `PORTING.md:153` says motion is limited to colour, border, shadow, and a 160ms ease-out. Each
  plan states its relationship to that line rather than overriding it silently. If that contract
  is still binding, 001, 002, and 004 need that line amended first; 003 fits inside it.
- Two plans originally cited `node_modules/` and `.next/` paths that do not exist on this branch.
  Those references now name the pinned package versions instead and tell the executor to confirm
  after `npm ci`.
- 004 deviates from the original finding on purpose: it does not animate the `h1`, because the
  wordmark is the likely LCP element.
- 003 also fixes a latent bug: the `line` variant's `active:scale-[0.985]` never interpolated,
  because the base transition list names `transform` while Tailwind emits `scale`.

## Status

001 is `SUPERSEDED`. 002, 003, and 004 remain `TODO`. Mark a plan `DONE` here when its verification
passes, and record any deviation from the plan in that plan's file rather than silently changing it.
