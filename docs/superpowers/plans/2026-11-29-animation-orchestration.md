# Animation Work Orchestration Plan

Completed 2026-11-29 at 5f8fd4c. Firefox clean; WebKit matches its seven-failure Windows baseline.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan phase by phase. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Land the mobile dock and drawer plus the three surviving animation plans in one ordered sequence, one executor, one working tree, with a gate after each phase.

**Architecture:** Four phases, each one existing plan executed end to end and committed before the next begins. The order is set by shared files: `components/site-header.tsx` and `tests/e2e/theme.spec.ts` are edited by more than one plan, so those phases cannot overlap. Each phase starts from a green tree and ends with a green gate.

**Tech Stack:** Next.js 16 static export, React 19, Tailwind 4.3.3, Base UI `@base-ui/react`, Playwright, Biome.

**Plans this orchestrates:**
- `docs/superpowers/plans/2026-11-29-mobile-dock-drawer.md` (the structural change; four internal tasks)
- `plans/003-icon-button-press-feedback.md`
- `plans/002-icon-swap-crossfade.md`
- `plans/004-hero-first-load-entrance.md` (optional, LCP-gated)
- `plans/001-mobile-menu-entrance.md` is retired by the drawer plan and must not be executed.

## Global Constraints

- One executor, one worktree, branch `develop`. No worktrees, no parallel implementers.
- Never leave two plans' edits in the tree at once. Finish the phase, run its gate, commit.
- Do not run two builds or test suites concurrently: `.next`, `out/`, and port 3100 are shared.
- `npm ci` once, before Phase 1. Dependencies are not installed on this checkout.
- Every phase's commit is the rollback point. If a phase fails its gate, revert that commit; do not patch forward.
- Two motion curves coexist on purpose: `cubic-bezier(0.32, 0.72, 0, 1)` for the drawer, `cubic-bezier(0.23, 1, 0.32, 1)` (`--ease-strong`) for everything else. Do not unify them.
- If an executing plan's code excerpt does not match the file, STOP and report. The plans are stamped at commit `f965418` and later phases will have moved line numbers.

## Browser-pass baseline (this Windows checkout)

`npm run test:browsers` is green on the CI runner (Ubuntu), not on this machine. At `f965418`, before any of this work, WebKit failed seven tests on Windows: the skip-link Tab test, both layout focus-ring tests, the controls Tab test, `the island hides scrolling down`, `keyboard focus inside the island brings it back`, and `the island stays visible when keyboard focus is inside`. Firefox passed 62.

Acceptance here is therefore: **Firefox 0 failures, WebKit no failures beyond that list.** A failure outside it is a regression and stops the phase. Do not delete or skip the pre-existing tests to force a green summary; record the list instead.

## File locks

| File | Phase(s) | Rule |
| --- | --- | --- |
| `components/site-header.tsx` | 1, 2, 3 | Serialize. Phase 3 changes the menu icon only; the drawer markup stays. |
| `tests/e2e/theme.spec.ts` | 2, 3 | Phase 3 rebases onto Phase 2's version; do not restore the popover selectors. |
| `tests/e2e/navigation.spec.ts` | 2 | Phase 2 owns it entirely after Task 1. |
| `app/globals.css` | 3, 4 | Phase 3 adds `--ease-strong`; Phase 4 adds `transition-delay` under reduced motion. |
| `components/ui/button.tsx` | 1 | No other phase touches it. |
| `components/hero.tsx` | 4 | No other phase touches it. |

## Review Focus

1. **The theme spec is the collision point.** Phase 2 rewrites its mobile test for the sheet; Phase 3 rewrites the same test for two mounted glyphs. If Phase 3's edit reintroduces a popover-only locator, the suite goes green against a menu that no longer exists.
2. **Two glyphs means two `img` elements.** Phase 3 mounts both icons always. Any assertion counting images inside the theme control, in the sheet or the island, is stale.
3. **The hidden sun must not animate.** Phase 3 must keep `playing={!reduced && light}`; in dark mode the sun is mounted at `opacity-0` and must run no frame loop.
4. **Reduced motion must stay one frame, three ways.** The sheet (global duration collapse), the icon swap (same), and the hero (the added `transition-delay: 0ms`). Each phase's tests cover its own; the final pass checks all three together.
5. **The drawer is the only 450ms surface.** If Phase 3 or 4 adds a 450ms duration anywhere else, the sheet stops reading as the exception.

---

## Phase 0: Baseline

- [ ] **Step 0.1: Install and prove the tree is green**

```bash
npm ci
npm run check
```

Expected: `check: passed`. This is the pre-change baseline; if it fails, stop and report instead of carrying a red baseline into four phases.

- [ ] **Step 0.2: Commit the planning artefacts**

The spec, the drawer plan, and this plan are untracked, as are the four files in `plans/`.

```bash
git add docs/superpowers/specs/2026-11-29-mobile-dock-drawer.md docs/superpowers/plans/2026-11-29-mobile-dock-drawer.md docs/superpowers/plans/2026-11-29-animation-orchestration.md plans/
git commit -m "docs: plan the mobile dock, drawer, and animation follow-ups"
```

If the user has decided against committing the animation plans, commit the `docs/` files only and leave `plans/` untracked. Do not commit `web/`; it is an unrelated leftover checkout.

---

## Phase 1: Press feedback (`plans/003`)

- [ ] **Step 1.1: Execute `plans/003-icon-button-press-feedback.md`**

Follow its three steps exactly: add `scale` to the base transition list, add `active:scale-[0.96]` to the `icon` variant, add the same utility to the menu button's className. It is independent of the drawer.

- [ ] **Step 1.2: Gate**

```bash
npm run check
```

Expected: `check: passed`, including the layout target tests.

- [ ] **Step 1.3: Commit**

Use the commit message in the plan. Note the line number it cites will already differ from `f965418` if any earlier change landed; that is expected drift, not a reason to stop.

---

## Phase 2: Dock and drawer (`docs/superpowers/plans/2026-11-29-mobile-dock-drawer.md`)

- [ ] **Step 2.1: Execute Task 1 (dock the bar)**

Its four tests must pass before moving on. Do not start Task 2 with a docked bar that has not been proven at 390, 320, and 1440.

- [ ] **Step 2.2: Execute Task 2 (drawer replaces popover)**

Use the pinned CLI `npx --yes shadcn@4.23.1 add drawer`, then the three local edits recorded in the generated file. Confirm `git status --short` has no unexpected dependency changes.

- [ ] **Step 2.3: Execute Task 3 (visual contract)**

This is where `DESIGN.md` changes with the code. Run `npx designmd lint DESIGN.md` as the plan says.

- [ ] **Step 2.4: Execute Task 4 (docs and retirement)**

This step retires `plans/001`, updates `PORTING.md` and `AGENTS.md`, and runs `npm run check` plus `npm run test:browsers`. Do not skip the browser pass here; this is the structural phase. Judge it against the browser-pass baseline above, not against a green summary.

- [ ] **Step 2.5: Confirm the retirement**

`plans/001-mobile-menu-entrance.md` says `SUPERSEDED`, and `plans/README.md` says the same. If the drawer plan's Task 4 was edited away, do it here.

---

## Phase 3: Icon crossfade (`plans/002`)

- [ ] **Step 3.1: Rebase the plan's test edits**

Open `tests/e2e/theme.spec.ts` and compare with the plan. Phase 2 rewrote lines 66-78 for the sheet; the plan's quoted lines 24-26, 34-36, 72-78, and 86-89 are now stale. Apply the *intent* (opacity assertions on `[data-glyph]`, no image counting, no `div > div > img`), not the literal line numbers. Do not restore `#site-nav` popover assumptions.

- [ ] **Step 3.2: Execute the rest of the plan**

The new `components/icons/icon-swap.tsx`, the two `theme-toggle.tsx` call sites, the menu button in `site-header.tsx`, and the idempotent `--ease-strong` step. The retired 001 no longer supplies the token, so this phase creates it; Phase 4 relies on it. Skip the token step only if `--ease-strong` is already present with `cubic-bezier(0.23, 1, 0.32, 1)`.

- [ ] **Step 3.3: Gate**

```bash
npm run check
```

Expected: `check: passed`. The theme spec now asserts `opacity` on both glyphs, in the island and inside the sheet.

---

## Phase 4: Hero entrance (`plans/004`, optional)

- [ ] **Step 4.1: Establish the LCP baseline before editing**

Follow the plan's regression protocol: build, serve, three Lighthouse runs, medians. Do this on the tree as it stands after Phase 3.

- [ ] **Step 4.2: Apply the plan, rebuild, measure again**

If the median LCP regresses by more than 100ms, revert the two files and mark the plan abandoned in `plans/README.md`. Do not shorten the delays to rescue it.

- [ ] **Step 4.3: Gate**

```bash
npm run check
npm run test:browsers
```

Expected: `check` passes; Firefox has no failures and WebKit has none beyond the baseline list in this plan. This is the final code phase, so the cross-browser pass is required here even if it also ran in Phase 2.

---

## Final pass

- [ ] **Step F.1: Full gate on the finished tree**

```bash
npm run check
npm run test:browsers
npx designmd lint DESIGN.md
```

Expected: `check: passed`; Firefox has no failures and WebKit has none beyond the baseline list; `0 errors, 0 warnings`.

- [ ] **Step F.2: Cohesion check by reading the diff**

Run `git log --oneline` and `git diff f965418 --stat`, then confirm by reading the changed files:

- The sheet uses `cubic-bezier(0.32, 0.72, 0, 1)`; icon swaps and the hero use `--ease-strong`; buttons and the switch keep 160ms `ease-out`.
- No control animates the same property twice. The icon crossfade animates `opacity` and `scale`; the press animates `scale`. They coexist on the menu button.
- Reduced motion: sheet one frame, icon swap instant, hero no delay, press instant.
- No `scale(0)` anywhere. The drawer's closed state is a translate.
- No new runtime dependency beyond what Phase 2 needed (none).
- `plans/README.md` reflects the final statuses: 001 superseded, 002 and 003 done, 004 done or abandoned.

- [ ] **Step F.3: Record the result**

Update `plans/README.md` and, if the user asks for it, the "State" section of `AGENTS.md`. Do not record a pass that was not run on this tree.

## Out of scope

- Merging `develop` into `master`. The two branches are unrelated by decision.
- Reworking `web/`, the old checkout left on disk.
- Any motion on services, snap points, or nested drawers.
- Further animation opportunities; this plan lands only what the four plans describe.
