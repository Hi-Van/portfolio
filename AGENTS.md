# AGENTS.md: van-sirisouk

Orientation for coding agents working in this repository. The site is a static-exported Next.js App
Router rebuild of the `van-sirisouk-concept-2` prototype. One route, five anchored regions, no server
runtime. `develop` is the integration branch; `master` is production and, after a passing check,
publishes `out/` to the `gh-pages` branch on every push.

## Workflow cost tiers

Every change here is sized T1/T2/T3 before work starts. Read
`~/Projects/docs/workflow-cost-tiers.md` before sizing one. When a process skill and that file
disagree about how much process a change gets, that file wins.

## Read order

1. `AGENTS.md` (this file): the layout, the commands, and the rules that must not break.
2. `README.md`: install, build, serve, the static export, and the checks.
3. `DESIGN.md`: the design specification. Colours, type, radii, spacing, components, do's and don'ts.
   Treat it as a hard contract, not a description.
4. `PORTING.md`: the prototype's port contract, then the "Port decisions" section for what this build
   chose. Read it before changing structure, behaviour, or content shapes.
5. `MANIFEST.txt`: the prototype's long-form design record, kept verbatim. It is historical; read the
   paragraph that covers the thing you are changing before assuming a value is arbitrary.
6. The file you are about to edit.

## What this is

- One static route, `app/page.tsx`, rendered inside `app/layout.tsx`.
- Five regions in this order: hero, about, stack, work, footer.
- `next build` with `output: "export"` writes `out/`. Playwright tests that folder through `serve`.
- Repeated structured copy is typed modules in `content/`; prose rendered once lives in its component,
  except a section's single note or label. Markup is server-rendered except the header, theme control,
  clock, pulsing heart, waving flag, icon swap, and the drawer that the menu opens. The reduced-motion
  and theme hooks are client-only.
- Styling is Tailwind v4 utilities over CSS custom properties. `site.css` from the prototype is not
  imported and must not be.
- Icons are package imports from Pixelarticons and Pxlkit. Only the nav mark and the footer scene are
  inline SVG, generated from the prototype by `scripts/sync-art.mjs`.

## Tree

| path | role |
| --- | --- |
| `app/layout.tsx` | document shell, `next/font` faces, pre-paint theme script, metadata, skip link |
| `app/page.tsx` | the page: header, main with hero, about, stack, work, then footer |
| `app/globals.css` | Tailwind import, `@theme inline` bridge, light and dark token ramps, base layer |
| `app/foot-scene.css` | the only component CSS: footer scene geometry, mask, and print rules |
| `app/icon.png` | favicon |
| `components/site-header.tsx` | brand, desktop nav, theme toggle, drawer menu, floating island |
| `components/hero.tsx`, `proof-band.tsx` | hero and the measured band |
| `components/about.tsx`, `stack.tsx`, `work.tsx`, `work-row.tsx` | the content sections |
| `components/footer.tsx` | identity, links, credits, inline scene |
| `components/clock.tsx` | New York time, 15 second tick, build-time reading passed in as `initial` |
| `components/theme-toggle.tsx` | island icon button and phone switch row |
| `components/use-theme.ts` | theme state, storage, OS listener |
| `components/skip-link.tsx` | first focusable element, targets `main#main` |
| `components/ui/` | shadcn on Base UI: `button`, `label`, `drawer`, `switch` |
| `components/ui/drawer.tsx` | generated base-nova drawer, locally edited for the radius, easing, handle, and scrim; only `Drawer`, `DrawerContent`, and `DrawerTitle` are exported, the unused generated parts are deleted, and `DrawerPortal`, `DrawerOverlay`, and `DrawerSwipeHandle` stay internal |
| `components/icons/` | base icon shell, generated nav mark and footer scene, and the library glyphs imported at their call sites |
| `components/primitives/` | section head and shell |
| `content/` | `site`, `about`, `stack`, and `work`: repeated structured copy, section notes, and labels |
| `docs/superpowers/plans/` | the plans: one dated implementation plan per change; the specs, where one was saved, live under `docs/superpowers/specs/` |
| `hooks/use-reduced-motion.ts` | media-query hook used by the animated icon |
| `lib/` | `utils.ts` (`cn`), `theme.ts`, `clock.ts` |
| `plans/` | the animation plan store: four self-contained motion plans, kept as a record rather than as live specs |
| `scripts/check.mjs` | the gate: lint, build, typecheck, tokens, artifacts, chromium; stops at the first failure |
| `scripts/check-tokens.mjs` | six role colours: `DESIGN.md` against `app/globals.css`, plus both dark ramps |
| `scripts/check-artifacts.mjs` | generated art structure, allowed icon imports, favicon, built document |
| `scripts/sync-art.mjs` | regenerates the two inline art modules from the prototype `index.html` |
| `tests/e2e/` | `smoke`, `hero`, `sections`, `footer`, `theme`, `navigation`, `layout`, `network`, `accessibility`, `helpers` |
| `licenses/` | Pixelarticons, Pxlkit, Geist Pixel OFL, Instrument Sans OFL |
| `assets/` | prototype provenance: `scene/foot-decor.svg`, `swords-v-16.svg`, `swords-v-16.png`, `icons/ICONS.txt` |
| `DESIGN.md` | the design specification; the source of the token values and the rules |
| `MANIFEST.txt` | the prototype's design record, kept verbatim; do not rewrite it |
| `PORTING.md` | the port contract plus this port's decisions |
| `next.config.ts` | `output: "export"`, `trailingSlash: true`, strict mode |
| `package.json`, `package-lock.json` | scripts and pinned dependencies; `engines.node` is `>=22` |
| `.github/workflows/check.yml` | CI: Node 22, `npm ci`, Chromium, Firefox, WebKit, design lint, the gate, and the `gh-pages` deploy |
| `components.json`, `biome.json`, `tsconfig.json`, `postcss.config.mjs`, `playwright.config.ts` | tooling |

## Commands

```sh
npm ci                       # install
npm run dev                  # Next dev server
npm run build                # static export to out/ (needs network for fonts once)
npm run serve                # serve out/ on http://localhost:3100
npm run lint                 # biome check
npm run format               # biome format --write
npm run typecheck            # tsc --noEmit
npm run test:e2e             # build, then Playwright chromium
npm run test:browsers        # build, then Playwright Firefox and WebKit
npm run lint:design          # designmd lint DESIGN.md (pinned 0.4.0)
npm run check                # lint, build, typecheck, tokens, artifacts, chromium
```

`npm run check` is the gate and stops at the first failure. `npm run serve` and Playwright's
`webServer` assume a fresh `out/`. `npm run serve` always binds 3100; Playwright starts its own server
on 3100, and `PORT` overrides that port for the test run. Do not run a second build or test suite
against the same checkout at the same time; `.next`, `out`, and the port are shared.

## Invariants

Break one of these and the change is wrong even if it looks right.

- **Zero external requests at runtime.** No font host, CDN, analytics, remote image, or icon service.
  Fonts are `next/font` woff2 under `_next/static/media`. The only outbound URLs are links a reader
  can click.
- **One route, one document, five regions** in the order hero, about, stack, work, footer. Nav order is
  About, Stack, Work; the footer repeats those plus back to top.
- **Keep the prototype class names** on rendered elements: `hero`, `band__cell`, `row`, `item__metric`,
  `facts`, `stack`, `foot`, `top`, `bar`, `nav`, `menu-btn`, and the rest. They are test and traceability
  hooks and carry no styling.
- **44 by 44 minimum** on every interactive target, including the skip link. The inline credit links in
  `.foot__credit` are prose links and are excluded.
- **Pixel type** is never below 18px, never has negative tracking, and never exceeds weight 400. Keep
  `font-synthesis: none` on pixel text.
- **Indigo `#2b3a8f`** marks measured values, the highlighted initials, and the focus ring. It is not a
  decorative accent.
- **Radii:** controls 8px, chips 7px, the island 10px, the switch track 6px. Controls are never pills.
  The switch thumb stays round because the prototype's thumb is round.
- **Dark mode is a second token ramp**, not an inversion. Keep three declarations: `[data-theme="dark"]`,
  `@media (prefers-color-scheme: dark)` scoped to `:root:not([data-theme="light"])`, and the repeated
  ramp inside that query. An explicit light choice on a dark OS stays light.
- **No sprite.** Do not hand-inline an icon sheet. The nav mark and footer scene are the only inline
  SVG art, and they come from `scripts/sync-art.mjs`.
- **Copy has one home.** Repeated structured copy lives in `content/` as typed modules. Prose rendered
  once lives in its component, except a section's single note or label, which stays in `content/`
  beside the data it heads. Do not move a one-off paragraph into `content/`, or a repeated list into a
  component.
- **The design values are the product.** Do not tune spacing, type sizes, radii, colours, or copy while
  porting. Change `DESIGN.md` and `app/globals.css` together, then run the checks.

## Where to change what

| task | file |
| --- | --- |
| repeated copy: labels, lists, figures | `content/*.ts` |
| prose rendered once, other than a section note or label | the component that renders it |
| section order and page shape | `app/page.tsx` |
| nav labels and links | `content/site.ts` |
| section markup | `components/<section>.tsx` |
| spacing, type sizes, breakpoints, motion | Tailwind utilities in the component, or the token layer when shared |
| a token's value | `app/globals.css` `:root` and both dark ramps, then `DESIGN.md` front matter |
| dark theme | `app/globals.css` (both ramps and the media query) |
| theme behaviour | `lib/theme.ts`, `components/use-theme.ts`, and the script in `app/layout.tsx` |
| menu and island behaviour | `components/site-header.tsx` |
| the switch or icon button | `components/theme-toggle.tsx`, `components/ui/switch.tsx`, `components/ui/button.tsx` |
| the nav mark or footer scene | the prototype, then `node scripts/sync-art.mjs`; never edit the generated modules by hand |
| an icon | import it from `pixelarticons/react` or the `@pxlkit/*` package in the component that renders it; `components/icons/index.tsx` is only the shell for custom SVG |
| what the gate checks | `scripts/check.mjs`, `scripts/check-tokens.mjs`, `scripts/check-artifacts.mjs` |
| deployment and the custom domain | `.github/workflows/check.yml`, `public/CNAME` |
| why something is the way it is | append to `MANIFEST.txt`; do not rewrite the existing record |

## Traps

**Three copies of the theme.** The initial theme is applied before paint by the inline script in
`app/layout.tsx`; the token ramps live in `app/globals.css` in three declarations; the state logic
lives in `lib/theme.ts` plus `components/use-theme.ts`. A new theme-aware value needs the ramps and the
state path considered together, and the pre-paint script must stay blocking and inline.

**`next/font` hashes the family name.** Do not assert a literal `Geist Pixel` family or a fixed woff2
URL. Tests read the `--font-geist-pixel` / `--font-instrument-sans` variables and request paths under
`_next/static/media`. The `@theme inline` mapping is what turns those variables into `font-pixel` and
`font-sans`.

**Tailwind sees static class strings only.** It scans source text, so `text-${size}` or a class built
from a prop produces no CSS. Write full class names, keep the custom `text-*` tokens registered in
`lib/utils.ts` through `createCn` from `cn/config` (they must stay in the `font-size` class group, or
`cn` merges them away as colours), and use `cn()` only to merge, never to compose sizes dynamically.

**Dark mode is token-driven.** Do not add `dark:` utilities for design-critical styling; shadcn
occasionally generates them, and they should be removed when a component is customized. The custom
`dark` variant exists for incidental cases, but the token ramp is the source of truth.

**The two theme controls report state differently on purpose.** The desktop island button keeps
`aria-pressed` once the theme is known. The phone row is a Base UI `Switch`, which reports
`role="switch"` and `aria-checked` and is labelled by the adjacent `Label`. Do not "unify" them: each is
the correct primitive for its shape, and the specs assert both.

**The theme control is neutral before the theme resolves.** `useTheme` reports `theme: null` until the
layout effect reads the applied attribute, and readers without JavaScript never get past that state.
Until then the island button has no `aria-pressed`, its accessible name is "Toggle color theme", and
it shows the static moon; the phone switch renders unchecked. Do not default either control to light
or dark before resolution: the neutral state keeps hydration honest and stops the controls claiming a
theme that was never applied.

**Build-time values freeze in the export.** The hero clock's first reading and the footer year are
computed during the build render. The clock updates every 15 seconds after hydration, but a no-JS
reader and the deployed year stay at the build value until the next export. Both places carry a
`ponytail:` comment naming the upgrade path.

**The `shadcn` dependency is build input only.** It is a devDependency so the build can read
`shadcn/tailwind.css`; the four primitives are vendored under `components/ui`. `components.json` has no
`iconLibrary`, so a future `shadcn add` defaults to Lucide. Replace any Lucide import with a glyph
from `pixelarticons/react` or `@pxlkit/*` and keep `lucide-react` out of the dependency set.

**The drawer is portaled.** Base UI renders the sheet outside the header, so a query scoped to `header`
will not find it. Escape closes it and returns focus to the hamburger, a row click closes it, and the
page scroll is locked while it is open. The header is `aria-hidden` and inert under the modal, and the
island must not hide while it is open, for one second after a nav click, or while focus is inside the
header.

**The hash-load hide is an open product issue.** A page opened with a fragment can evaluate the header
chunk while the scroll is still 0, and the fragment scroll then reads as a downward scroll. The anchor
test and the load re-baseline that would have covered it were removed because neither could be verified,
so nothing guards it today. That is an open product issue, not a test gap.

**`DESIGN.md` drifts silently.** The design linter cannot see `app/globals.css`. `scripts/check-tokens.mjs`
is the only thing that catches a colour changed in one place and not the other, and `lint:design` catches
spec-shape errors. Run both through `npm run check`.

**`preview/` is deliberately absent.** The prototype's screenshot folder was not copied. It contains
rejected directions and is never the reference; the reference is the current code rendered in a browser.
`assets/` is provenance, not a second source of truth either: regenerate inline art rather than editing
the generated module or the copied SVG by hand.

**`master` is production.** The 2026-11-30 cutover merged `develop` into `master` with the `ours`
strategy, so the two branches share a history and the same tree. A push to `master` runs the check
job and then, if it passes, the deploy job, which publishes `out/` to `gh-pages` for `vansiriso.uk`.
The pre-cutover `web/` app is at tag `archive/master-web-app`; it is not in the current tree.

## State

The 2026-11-29 pass docked the island on phones, replaced the menu popover with the bottom-sheet
drawer, and shipped the icon-swap, press, and hero entrance motion. On 2026-11-29, `npm run check`
passed: lint, build, typecheck, tokens, artifacts, and all 95 Chromium tests. `npm run test:browsers`
passed on Firefox (95) and failed 6 of 95 on WebKit: the skip-link test and five more tests that Tab
to links, which this WebKit build does not reach.

On 2026-11-30, `master` became the port's production branch. The pre-cutover `web/` app is at tag
`archive/master-web-app`, and the 2024 `gh-pages` build is at tag `archive/gh-pages-2024`. A push to
`master` runs the check job and then, if it passes, publishes `out/` to `gh-pages` for `vansiriso.uk`.
