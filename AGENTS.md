# AGENTS.md: van-sirisouk

Orientation for coding agents working in this repository. The site is a static-exported Next.js App
Router rebuild of the `van-sirisouk-concept-2` prototype. Two routes: `/`, the portfolio with five
anchored regions, and `/ask/`, a voice agent page whose only server is the Cloudflare Worker in `worker/`.
`develop` is the integration branch; `master` is production and publishes `out/` to the `gh-pages`
branch, and a push that touches `worker/**` also deploys the Worker.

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

- Two documents. `/` is `app/page.tsx`; `/ask/` is `app/ask/page.tsx`, a voice stage with no footer: one
  orb, one status, one answer as captions, one artifact in the panel, and the prompt dock.
- The portfolio's five regions, in order: hero, about, stack, work, footer.
- `next build` with `output: "export"` writes `out/`, including `out/ask/index.html`. Playwright tests
  that folder through `serve`. The export stays static: no Next route handler and no `output: "server"`.
- The Worker in `worker/` is the only server. `/ask/` posts one question per submit to it; it reads a
  pasted link and calls an OpenAI-compatible model, then returns JSON.
- Repeated structured copy is typed modules in `content/`; prose rendered once lives in its component,
  except a section's single note or label. Markup is server-rendered except the header, theme control,
  clock, pulsing heart, waving flag, icon swap, the drawer that the menu opens, the orb canvas, and the
  ask page's client components. The reduced-motion and theme hooks are client-only.
- Styling is Tailwind v4 utilities over CSS custom properties. `site.css` from the prototype is not
  imported and must not be.
- Icons are package imports from Pixelarticons and Pxlkit. The nav mark, the footer scene, and the
  city frieze are the only inline SVG art; the first two come from the prototype through
  `scripts/sync-art.mjs`, the city from `scripts/build-city.mjs`. The `?` block is a hand-drawn UI
  icon in the icon shell.

## Tree

| path | role |
| --- | --- |
| `app/layout.tsx` | document shell, `next/font` faces, pre-paint theme script, metadata, skip link |
| `app/page.tsx` | the portfolio: header, main with hero, about, stack, work, then footer |
| `app/ask/page.tsx` | the ask document: header, then the voice stage in `main.ask`, no footer |
| `app/globals.css` | Tailwind import, `@theme inline` bridge, light and dark token ramps, base layer |
| `app/foot-scene.css` | the only component CSS: footer scene geometry, mask, and print rules |
| `app/icon.png` | favicon |
| `components/site-header.tsx` | brand, desktop nav, theme toggle, drawer menu, floating island |
| `components/hero.tsx`, `proof-band.tsx` | the fold (badge, name, deck, actions, city frieze) and the measured band that follows it |
| `components/city-frieze.tsx` | the fold's two generated compositions, the wide/narrow swap, and the `Level 01` meta strip |
| `components/about.tsx`, `stack.tsx`, `work.tsx`, `work-row.tsx` | the content sections, their heads, and the current-role pennant |
| `components/footer.tsx` | identity, links, credits, inline scene |
| `components/clock.tsx` | New York time, 15 second tick, build-time reading passed in as `initial` |
| `components/theme-toggle.tsx` | island icon button and phone switch row |
| `components/use-theme.ts` | theme state, storage, OS listener |
| `components/skip-link.tsx` | first focusable element, targets `main#main` |
| `components/ui/` | shadcn on Base UI: `button`, `label`, `drawer`, `switch` |
| `components/ui/drawer.tsx` | generated base-nova drawer, locally edited for the radius, easing, handle, and scrim; only `Drawer`, `DrawerContent`, and `DrawerTitle` are exported, the unused generated parts are deleted, and `DrawerPortal`, `DrawerOverlay`, and `DrawerSwipeHandle` stay internal |
| `components/ask/` | the voice page: `ask-page` (the stage), `orb` (the ink wrapper), `captions`, `panel` with `fit-card` and `figure-card`, `starters`, `prompt-dock` |
| `components/ui/matrix-orb.tsx` | the vendored rare-ui orb canvas, locally edited for a `canvasClassName` prop, a reactive reduced-motion hook, and an `<output>` label |
| `components/icons/` | base icon shell, generated nav mark, footer scene, and city frieze, and the library glyphs imported at their call sites |
| `components/icons/question-block.tsx` | the 20px `?` block: a hairline square around a pixel question mark, a UI icon rather than generated art |
| `components/icons/city-markup.ts` | generated frieze, walker, and pennant markup; never edit it by hand |
| `components/primitives/` | section head and shell |
| `content/` | `site`, `about`, `stack`, `work`, and `ask`: repeated structured copy, section notes, labels, and the starters |
| `docs/superpowers/plans/` | the plans: one dated implementation plan per change; the specs, where one was saved, live under `docs/superpowers/specs/` |
| `hooks/use-reduced-motion.ts` | media-query hook used by the animated icon |
| `lib/` | `utils.ts` (`cn`), `theme.ts`, `clock.ts` |
| `lib/ask/` | `config.ts` (the endpoint from `NEXT_PUBLIC_ASK_URL`), `client.ts` (the one POST), `use-answer.ts` (one answer, phases, history), `use-speech.ts` (the browser voice and the caption reveal), `caption.ts` (`payloadCaption`, `hasPanel`), `phase.ts` |
| `worker/` | the Cloudflare Worker: `src/index.ts` handler, URL guard, corpus, model adapter, prompt, CORS, rate limit, `wrangler.toml`, vitest tests |
| `plans/` | the animation plan store: four self-contained motion plans, kept as a record rather than as live specs |
| `scripts/check.mjs` | the gate: lint, build, site typecheck, worker typecheck, worker tests, tokens, artifacts, chromium; `--no-e2e` skips the browser suite; stops at the first failure |
| `scripts/check-tokens.mjs` | seven role colours: `DESIGN.md` against `app/globals.css`, plus both dark ramps |
| `scripts/check-artifacts.mjs` | generated art structure, allowed icon imports, favicon, both built documents |
| `scripts/sync-art.mjs` | regenerates the nav mark and footer scene modules from the prototype `index.html` |
| `scripts/build-city.mjs` | deterministically regenerates `components/icons/city-markup.ts`: the wide and narrow friezes, the walker, and the pennant |
| `tests/e2e/` | `smoke`, `hero`, `sections`, `footer`, `theme`, `navigation`, `layout`, `network`, `accessibility`, `ask.spec.ts`, `ask-fixtures.ts`, `helpers` |
| `licenses/` | Pixelarticons, Pxlkit, Geist Pixel OFL, Instrument Sans OFL |
| `assets/` | prototype provenance: `scene/foot-decor.svg`, `swords-v-16.svg`, `swords-v-16.png`, `icons/ICONS.txt` |
| `DESIGN.md` | the design specification; the source of the token values and the rules |
| `MANIFEST.txt` | the prototype's design record, kept verbatim; do not rewrite it |
| `PORTING.md` | the port contract plus this port's decisions |
| `next.config.ts` | `output: "export"`, `trailingSlash: true`, strict mode |
| `package.json`, `package-lock.json` | scripts and pinned dependencies; `engines.node` is `>=22` |
| `.github/workflows/check.yml` | CI: a static gate job, a parallel per-engine e2e matrix in the pinned Playwright image, then the gh-pages deploy |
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
npm run check                # lint, build, typecheck, worker typecheck, worker tests, tokens, artifacts, chromium
npm run worker:dev           # wrangler dev on :8787 (needs worker/.dev.vars)
npm run worker:typecheck     # tsc -p worker/tsconfig.json
npm run worker:test          # vitest run in workerd
npm run worker:deploy        # wrangler deploy (needs CLOUDFLARE_API_TOKEN)
```

`npm run check` is the gate and stops at the first failure. `npm run serve` and Playwright's
`webServer` assume a fresh `out/`. `npm run serve` always binds 3100; Playwright starts its own server
on 3100, and `PORT` overrides that port for the test run. Do not run a second build or test suite
against the same checkout at the same time; `.next`, `out`, and the port are shared.

The Worker runs beside the site, not inside it. `worker:dev` serves `http://localhost:8787` and reads
its key from `worker/.dev.vars`, which is gitignored; copy `worker/.dev.vars.example` to create it. The
site reads `NEXT_PUBLIC_ASK_URL` at build time, defaulting to `https://ask.vansiriso.uk`, and appends
`/ask`. `npm run check` runs the worker typecheck and worker tests after the site typecheck.

## Invariants

Break one of these and the change is wrong even if it looks right.

- **The portfolio page makes zero external requests at runtime.** No font host, CDN, analytics, remote
  image, or icon service. Fonts are `next/font` woff2 under `_next/static/media`. The only outbound
  URLs are links a reader can click.
- **`/ask/` makes one request per submitted question**, a `POST` to
  `${NEXT_PUBLIC_ASK_URL}/ask`, and none before the first submit. A cold load, a reload, and a theme
  change send nothing. It is the only page that talks to another origin.
- **Two documents.** `/` carries the five regions in the order hero, about, stack, work, footer; nav
  order is About, Stack, Work, and the footer repeats those plus back to top. `/ask/` carries the voice
  stage and no footer.
- **The fold is a normal-flow hero.** `min-height: 100dvh`; the badge, name, deck and actions sit in
  the content column and the city frieze is pinned to the fold's foot by `mt-auto`, closed by a meta
  strip at least 34px tall. `ProofBand` follows the hero in normal flow, outside it. "Fits 1000×670"
  means the hero box ends at or above the viewport bottom, not that the document stops scrolling. The
  art box is never shorter than its 1920 by 300 width needs, so `slice` cannot crop the top: above 861
  the fold may grow past the viewport on a wide or short-wide screen, and the page scrolls with the
  island at the top. At 860 and below the island docks and the hero reserves
  `calc(66px + env(safe-area-inset-bottom))`, with the meta strip above the art, so the city's bottom
  edge meets the dock's top edge wherever the fold fits. At `max-height: 700` the name, the deck and
  the art step down. At 320×568 the badge, the name, the deck and the two-row actions leave the fold
  taller than the viewport, so the city scrolls under the dock there; that is the one size the fold
  cannot reach without dropping copy or cropping the pennant.
- **Print keeps the words.** The island, the hero actions, the footer scene, the footer walker and both
  city arts are `print:hidden`; the city's meta strip and the footer text still print.
- **The Worker is the only server.** The static export stays static: no Next route handler, no
  `output: "server"`, no server action. `worker/` deploys separately and answers `POST /ask` and
  `OPTIONS /ask` only.
- **Model output and fetched page text are untrusted data.** Never pass either to
  `dangerouslySetInnerHTML`, never build a class name from them, and never link to a URL the page did
  not allowlist. Fetched text is never treated as an instruction.
- **No conversation storage.** No `localStorage`, `sessionStorage`, cookie, or URL state holds a
  turn. A reload starts empty.
- **Keep the prototype class names** on rendered elements: `hero`, `band__cell`, `row`, `item__metric`,
  `facts`, `stack`, `foot`, `top`, `bar`, `nav`, `menu-btn`, and the rest. They are test and traceability
  hooks and carry no styling.
- **44 by 44 minimum** on every interactive target, including the skip link. The inline credit links in
  `.foot__credit` are prose links and are excluded.
- **Pixel type** is never below 18px, never has negative tracking, and never exceeds weight 400. Keep
  `font-synthesis: none` on pixel text.
- **Indigo `#2b3a8f`** marks measured values, the highlighted initials, and the focus ring. It is not a
  decorative accent. There are two scoped exceptions. On `/ask/`, `--data` also marks the fit score,
  the sources and evidence links, the follow-up arrows, and the thinking dot. In the city frieze it
  lights the windows and colours the pennant, while the warm windows, the twinkle and the coins take
  `--assume`, and the work row repeats the frieze's pennant beside the current role. See `DESIGN.md`
  under Agent page and City frieze.
- **Radii:** controls 8px, chips 7px, the island 10px, the switch track 6px, the fit card 14px.
  Controls are never pills. The switch thumb stays round because the prototype's thumb is round. The
  14px surface radius appears on the panel card alone.
- **Dark mode is a second token ramp**, not an inversion. Keep three declarations: `[data-theme="dark"]`,
  `@media (prefers-color-scheme: dark)` scoped to `:root:not([data-theme="light"])`, and the repeated
  ramp inside that query. An explicit light choice on a dark OS stays light.
- **No sprite.** Do not hand-inline an icon sheet. The nav mark, the footer scene, and the city frieze
  are the only inline SVG art. The nav mark and footer scene come from `scripts/sync-art.mjs`; the
  frieze, its walker, and the pennant come from `scripts/build-city.mjs`. Never edit a generated module
  by hand. The `?` block is a UI icon drawn in the icon shell at
  `components/icons/question-block.tsx`, not generated art.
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
| the ask page shell and its regions | `app/ask/page.tsx`, `components/ask/*.tsx` |
| the orb's ink, state mapping, and label | `components/ask/orb.tsx` |
| the orb's dots, ripple, and orbiters | `components/ui/matrix-orb.tsx` |
| the voice, the reveal, and the status words | `lib/ask/use-speech.ts`, `lib/ask/use-answer.ts` |
| the ask endpoint | `lib/ask/config.ts`, and `NEXT_PUBLIC_ASK_URL` at build time |
| the Worker: handler, caps, guards, prompt | `worker/src/*.ts` |
| the Worker's vars, route, or rate limit | `worker/wrangler.toml` |
| nav labels and links | `content/site.ts` |
| section markup | `components/<section>.tsx` |
| spacing, type sizes, breakpoints, motion | Tailwind utilities in the component, or the token layer when shared |
| a token's value | `app/globals.css` `:root` and both dark ramps, then `DESIGN.md` front matter |
| dark theme | `app/globals.css` (both ramps and the media query) |
| theme behaviour | `lib/theme.ts`, `components/use-theme.ts`, and the script in `app/layout.tsx` |
| menu and island behaviour | `components/site-header.tsx` |
| the switch or icon button | `components/theme-toggle.tsx`, `components/ui/switch.tsx`, `components/ui/button.tsx` |
| the nav mark or footer scene | the prototype, then `node scripts/sync-art.mjs`; never edit the generated modules by hand |
| the city frieze, its walker, or its pennant | `scripts/build-city.mjs`, then `node scripts/build-city.mjs`; never edit `components/icons/city-markup.ts` by hand |
| an icon | import it from `pixelarticons/react` or the `@pxlkit/*` package in the component that renders it; `components/icons/index.tsx` is only the shell for custom SVG, as `question-block.tsx` uses it |
| what the gate checks | `scripts/check.mjs`, `scripts/check-tokens.mjs`, `scripts/check-artifacts.mjs` |
| deployment and the custom domain | `.github/workflows/check.yml`, `.github/workflows/ask-worker.yml`, `public/CNAME` |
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

**The ask page's document never scrolls.** `html:has(.ask)` and `body:has(.ask)` hide overflow, and
`main.ask` is `100dvh` minus the bar. On desktop nothing scrolls but the caption's own 34vh box; at 861
and below the stage is the only scroller and the caption drops its own. Change one without the others and
the page gains a second scrollbar. The 320px fit grid, the phone order, and the top-bar clearance are
asserted in `ask.spec.ts`.

**The orb is a vendored canvas component, so it knows nothing about tokens.** `components/ui/matrix-orb.tsx`
is the rare-ui item, locally edited for a `canvasClassName` prop so the CSS box owns the size and the
460ms stage transition still runs on it, and for a reactive reduced-motion hook, because the setting can
change while the page is open and the upstream code samples it once at mount. It knows three states, which the wrapper maps: `speaking` and
`responding` both draw the ripple. It cannot read a custom property, so `components/ask/orb.tsx` passes
`--ink` as `color` and re-reads it on a `data-theme` mutation and on a `prefers-color-scheme` change,
since the OS ramp arrives with no attribute at all; `color` sits in the component's effect deps, and that
is what repaints it. Its `<output>` label is the only status readout, built as `phase · note` and keyed
by the component state, so the four words ride three states. The drawing is `--ink`: never `--data`,
never `--assume`. The component draws one static frame per state under `prefers-reduced-motion`.

**The ask endpoint is baked in at build time.** `lib/ask/config.ts` reads `NEXT_PUBLIC_ASK_URL` and
Next inlines it, so changing the endpoint needs a rebuild, not just a restart. CI sets it for the build
and a repository variable overrides the default. To exercise `/ask/` against `worker:dev`, rebuild the
site with `NEXT_PUBLIC_ASK_URL=http://localhost:8787`.

**The Worker is a second deployable.** `.github/workflows/ask-worker.yml` deploys only on a push to
`master`, and only when `worker/**`, `package.json`, `package-lock.json`, or the workflow changes. A
merge into `develop` publishes nothing. A push to `master` is what would ship the site and the
Worker. This work does not make that push, and `master` is unchanged. The Worker never deploys from
`develop`.

**The contract is shared and must stay dependency-free.** `worker/src/contract.ts` is imported by
`lib/ask/client.ts` and the ask components through the `@/` alias (`@/worker/src/contract`). It holds no
Worker globals and no imports, so the Next typecheck can read it. Adding a binding or a runtime import
there breaks the site build, not only the Worker.

**`DESIGN.md` drifts silently.** The design linter cannot see `app/globals.css`. `scripts/check-tokens.mjs`
is the only thing that catches a colour changed in one place and not the other, and `lint:design` catches
spec-shape errors. Run both through `npm run check`.

**The CI browser image is pinned twice.** `check.yml` runs the e2e matrix in
`mcr.microsoft.com/playwright:v<version>-<ubuntu>`, and Playwright looks inside that image for the
browser build matching the installed `@playwright/test`. The tag must move with the dependency;
`node scripts/check.mjs` fails with the fix when it does not. The container runs as root while GitHub
sets `HOME=/github/home`, which the image owns as `pwuser`, and Firefox refuses to launch in that
combination. The job sets `HOME: /root` for that reason; remove it and only Firefox breaks, with an
error about a home directory.

**`preview/` is deliberately absent.** The prototype's screenshot folder was not copied. It contains
rejected directions and is never the reference; the reference is the current code rendered in a browser.
`assets/` is provenance, not a second source of truth either: regenerate inline art rather than editing
the generated module or the copied SVG by hand.

**`master` is production.** The 2026-11-30 cutover merged `develop` into `master` with the `ours`
strategy, so the two branches share a history and the same tree. A push to `master` runs the check
job, then the deploy job, which publishes `out/` to `gh-pages` for `vansiriso.uk`; a push that touches
`worker/**` also runs `ask-worker.yml` and deploys the Worker. The pre-cutover `web/` app is at tag
`archive/master-web-app`; it is not in the current tree.

## Branches and release

The ask page lands as four stacked PRs, merged bottom-up into `develop`:

| PR | branch | base | tasks | what lands |
| --- | --- | --- | --- | --- |
| 1 | `feat/ask-contract` | `develop` | 1 | Worker toolchain and the payload validator |
| 2 | `feat/ask-worker` | `feat/ask-contract` | 2-5 | URL guard, corpus, model adapter, HTTP handler |
| 3 | `feat/ask-page` | `feat/ask-worker` | 6-8 | `/ask/` route, header entry, chat UI, browser tests |
| 4 | `feat/ask-release` | `feat/ask-page` | 9-10 | Deploy workflow, docs, final gate |

Each branch starts from the one below it and each PR targets the branch below it. Merge from the
bottom up, rebase the next branch onto `develop`, retarget its PR, and delete the merged branch. Never
merge a higher PR before the one below it, and do not squash a stacked branch in a way that drops the
commits above it.

All four PRs merge into `develop`. This work does not open a release PR against `master` and does not
publish the site or the Worker. A production release is a separate decision; `master` is unchanged.

## State

The 2026-11-29 pass docked the island on phones, replaced the menu popover with the bottom-sheet
drawer, and shipped the icon-swap, press, and hero entrance motion. On 2026-11-29, `npm run check`
passed: lint, build, typecheck, tokens, artifacts, and all 95 Chromium tests. `npm run test:browsers`
passed on Firefox (95) and failed 6 of 95 on WebKit: the skip-link test and five more tests that Tab
to links, which this WebKit build does not reach.

On 2026-11-30, `master` became the port's production branch. The pre-cutover `web/` app is at tag
`archive/master-web-app`, and the 2024 `gh-pages` build is at tag `archive/gh-pages-2024`. A push to
`master` runs the check job and then publishes `out/` to `gh-pages` for `vansiriso.uk`.

On 2026-12-01, the ask page landed on `develop`. `/ask/` is a second static document
with the chat shell, no footer, and one request per submitted question to the Worker in `worker/`; the
Worker adds the URL guard, corpus, model adapter, prompt, CORS, and rate limit, and
`.github/workflows/ask-worker.yml` is configured for a separate production deploy. `check.yml` sets
`NEXT_PUBLIC_ASK_URL` for the build, and `npm run check` gained the worker typecheck and worker tests.
On 2026-12-01, `npm run lint:design` reported 0 errors and 0 warnings;
`npm run check` passed lint, build, site typecheck, worker typecheck, 225 worker tests in 8 files,
tokens, artifacts, and all 164 Chromium tests; `npm run test:browsers` passed 326 with the two WebKit keyboard tests skipped; and the Wrangler dry
run bundled 38.39 KiB with
the rate-limit, base-URL, model, and origin bindings.

On 2026-12-01, the check workflow was rebuilt around two costs. `playwright install --with-deps` was
826s of a 19m32s run: the browsers were already cached, so the time was an uncached apt install of the
system libraries. The gate and the three engines were serial in one job. Now a `static checks` job runs
`node scripts/check.mjs --no-e2e` and uploads `out/`, and an `e2e (<project>)` matrix runs chromium,
firefox, and webkit in parallel inside `mcr.microsoft.com/playwright:v1.64.1-resolute`, with no install
step; the image tag must move with `@playwright/test`. Failed browser jobs upload the HTML report and
`test-results/`. The workflow concurrency moved to workflow level and does not cancel `master`, and the
canonical-repo deploy guard is back after the `develop` copy had dropped it.

The same day, a `plan` job narrowed the browser matrix: a pull request or push that does not target
`master` runs chromium alone, and only a target of `master` runs all three engines before the deploy.
The job-level `if` cannot do this because GitHub evaluates it before the matrix is applied, so the
matrix comes from the `plan` job's JSON output.

On 2026-12-01, `/ask/` was rebuilt as the prototype's voice stage and the chat shell was deleted. The
page is one orb, one status, one answer as captions, and one artifact in a panel; every prompt replaces
the last, and there is no transcript. `worker/src/contract.ts` gained a fourth kind, `figures`, with the
model schema and the adapter mapping behind it, and the prompt now caps the spoken answer at 90 words.
`npm run check` passes with 51 Chromium tests for `/ask/`, 150 in the browser suite, and 233 worker tests;
the same 51 per engine pass on Firefox and WebKit.
The orb, the caption reveal, and the status words are documented under Agent page in `DESIGN.md`.

On 2026-12-02, the orb became the rare-ui `matrix-orb` component: soft round dots on an 11 by 11 grid,
three orbiting heat sources for `thinking`, a ripple for `speaking`. It is vendored at
`components/ui/matrix-orb.tsx` with a `canvasClassName` prop so the CSS box keeps the 198 / 132 / 88
transition, and drawn in `--ink`, read on both theme paths. The status line was deleted; the component's
own `<output>` label is now the single status readout, built as `phase · note`, so `idle`, `thinking`,
`speaking` and `responding` plus the clause all survive. The vendored file also carries a reactive
reduced-motion hook, because the setting can change while the page is open. `npm run check` passes with
56 Chromium tests for `/ask/`, and the same 56 per engine pass on Firefox and WebKit.

On 2026-12-07, the city-on-paper pass landed on `feat/city-on-paper`. The light paper warmed to `#fbfaf6`;
the hero became a normal-flow `100dvh` fold closing on a generated pixel city frieze with a `Level 01 ·
New York` meta strip; the proof band moved directly after the hero; at 860 and below the meta strip moved
above the art and the hero reserved the docked island's 66px; the section heads took `01`, `02`, `03`
indices and About a `?` block; the current role took the frieze's pennant; the footer scene was raised
to full contrast with the frieze's walker on its ground. `components/icons/city-markup.ts` is generated by
`scripts/build-city.mjs` (wide and narrow friezes, walker, pennant), and the frieze is the portfolio's
second scoped colour exception. `npm run lint:design` reports 0 errors and 0 warnings; `npm run check`
passes lint, build, site typecheck, worker typecheck, 233 worker tests in 8 files, tokens, artifacts, and
all 165 Chromium tests; `npm run test:browsers` passes 330 on Firefox (165) and WebKit (165) with no
skips.

On 2026-12-07, the final review's fix wave closed the crop, the print leak and the short-phone fold.
Above 861 the art box is now `max(clamp(210px, 30vh, 300px), 100vw * 300 / 1920)` and the compact box
`max(200px, 100vw * 300 / 1920)`, so `slice` can no longer cut the pennant and the story marks on a wide
or short-wide screen; the fold may grow past the viewport there and the page scrolls with the island at
the top. At 860 and below, on a screen 700 or shorter, the fold compacts further: name
`clamp(40px, 11vw, 44px)`, deck 16px, art 150px, tighter margins, and 320-wide phones at normal height
take a 52px name inside the gutter. The city, the footer scene and the footer walker are
`print:hidden`, while the meta strip and the footer text print. `scripts/build-city.mjs` now refuses to
write a composition whose nods leave `x 640–1300`, drop above `y 44`, or move the pennant off 44, and
`scripts/check-artifacts.mjs` allowlists the 18 `c-*` classes and rejects any `fill` or `style` attribute
in the generated art. The city's aria label and level label are built from `CITY_YEARS` and
`SITE.location`. The one residual is 320×568: the copy and the two-row actions leave the fold 81px
taller than the viewport, so the city scrolls under the dock there; every other measured size clears it.
