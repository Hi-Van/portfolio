# Van Sirisouk, portfolio

A single-page portfolio for a software engineer, rebuilt from the `van-sirisouk-concept-2` static
prototype. One route, five anchored regions (hero, about, stack, work, footer), and a fully static
export. The prototype, not this README, is the design source: `DESIGN.md` is its hard specification
and `PORTING.md` is its port contract.

## Stack

| layer | choice |
| --- | --- |
| runtime | Node 22 or newer; `package.json` sets `engines.node` to `>=22` |
| framework | Next.js 16.4.6 (App Router, `output: "export"`) |
| UI | React 19.3.0, TypeScript 5 |
| styling | Tailwind CSS 4.3.3 via `@tailwindcss/postcss` |
| components | shadcn/ui on Base UI (`@base-ui/react` 1.9.0): `button`, `label`, `drawer`, `switch` |
| icons | `pixelarticons` 2.4.2 and `@pxlkit/*` (core 1.4.0, ui 1.2.6, weather/social/gamification 1.2.5) |
| class names | `cn` 0.5.2 with a custom type scale via `cn/config` in `lib/utils.ts` |
| fonts | `next/font/google`: Geist Pixel and Instrument Sans, self-hosted at build time |
| lint / format | Biome 2.4.2 |
| design lint | `@google/design.md` 0.4.0, run as the local `designmd` binary |
| tests | Playwright 1.64.1 (Chromium, Firefox, and WebKit) |
| tooling | `shadcn` 4.23.1 as a devDependency, for the `@import "shadcn/tailwind.css"` build input |
| static server | `serve` 14.2.8 |

`cn` is shadcn's `cn` package, configured in `lib/utils.ts` with `createCn` from `cn/config` so
the custom `text-*` size tokens are registered as font sizes instead of being merged away as colours.

`shadcn` is not a component source here. The app imports only `shadcn/tailwind.css` at build time, and
the four primitives are vendored under `components/ui`. A future `shadcn add` defaults to Lucide icons,
so replace its imports with glyphs from `pixelarticons/react` or `@pxlkit/*` and keep `lucide-react`
out of the dependency set.

## Install

Node 22 or newer (the `engines.node` floor and the CI baseline), and npm.

```sh
npm ci
```

`npm ci` installs Playwright's test runner but not a browser. Install chromium before the end-to-end
suite:

```sh
npx playwright install chromium
```

The Firefox and WebKit projects (`npm run test:browsers`, and CI after the gate) need those engines
too. One command installs all three:

```sh
npx playwright install --with-deps chromium firefox webkit
```

The first `npm run build` downloads the Google Fonts files (`next/font/google`). **The build needs
network access.** Runtime does not: the fonts are emitted as self-hosted woff2 under
`_next/static/media`.

## Development

```sh
npm run dev
```

Then open the URL Next.js prints, usually <http://localhost:3000>. The dev server renders the same
route as the export; it is not the thing that ships.

## Build and serve

```sh
npm run build
npm run serve
```

`next build` writes `out/`. `devDependencies` are required to build: `shadcn` is a devDependency that
supplies the `@tailwindcss` CSS the build compiles. `npm run serve` serves that folder on
<http://localhost:3100>, the origin the Playwright config expects. Playwright does not use
`npm run serve`; it starts `serve out -l $PORT` itself, with `PORT` defaulting to 3100, so
`PORT=3200 npx playwright test` runs the suite on port 3200. There is no Node server, no API route,
and no dynamic rendering in production.

Two values are fixed when the export is built. The hero clock's first reading is computed in the build
render and passed to the client component as `initial`; after hydration it updates every 15 seconds,
and a reader without JavaScript sees the build reading. The footer year is `new Date().getFullYear()`
at build time. Both sites carry a `ponytail:` comment. A clock or year that looks stale means the
export is stale: rebuild and redeploy.

## Static deployment

`out/` is the artifact. `trailingSlash: true` is set in `next.config.ts`, so the entry document is
`out/index.html` and the page is served at `/`. `out/`, `.next/`, `node_modules/`, and the test
reports are gitignored; commit source, not the export.

`master` is production. A push to `master` runs the check job and, if it passes, the deploy job in
`.github/workflows/check.yml`. The deploy job downloads the `out/` artifact from the check job, adds
`.nojekyll`, and force-pushes it to the root of the `gh-pages` branch. `public/CNAME` carries
`vansiriso.uk`, so the custom domain survives each deploy. Pages serves the branch at
`https://vansiriso.uk/`.

Because the clock reading and the year are baked in, the deployed copy does not roll over on its own.
Re-run the check workflow on `master` to rebuild and publish a fresh reading. The pre-cutover
`gh-pages` build is at tag `archive/gh-pages-2024`.

The build assumes the origin root. A deployment under a subpath (for example
`https://example.com/portfolio/`) is not configured by default: set `basePath` and `assetPrefix` in
`next.config.ts`, rebuild, and confirm the emitted font URLs follow the prefix. `next/font` emits its
files under `_next/static/media`, so those URLs must resolve beneath the same prefix. The Playwright
suite and the request assertions assume the root deployment.

## Checks

| command | what it does |
| --- | --- |
| `npm run lint` | Biome check over the repo |
| `npm run format` | Biome format, writing changes |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test:e2e` | build, then Playwright Chromium |
| `npm run test:browsers` | build, then Playwright Firefox and WebKit |
| `npm run lint:design` | lint `DESIGN.md` with the pinned local `designmd` binary from `@google/design.md` 0.4.0 |
| `npm run check` | lint, build, typecheck, token check, artifact check, Chromium suite; stops at the first failure |

`npm run check` is the gate and stops at the first failure. It runs, in order:

1. `biome check`
2. `next build`
3. `tsc --noEmit`
4. `node scripts/check-tokens.mjs`: the six light role colours in `DESIGN.md` and `app/globals.css`
   match, and the two dark ramps agree
5. `node scripts/check-artifacts.mjs`: the generated art has no symbol sprite, remote reference, or
   executable markup, only package icons are imported, the favicon exists, and the built document has
   the expected metadata and inline theme script
6. `playwright test --project=chromium`

`lint:design` runs the `designmd` binary installed from `@google/design.md` 0.4.0, so it needs no
network access.

The suite is `tests/e2e/`: `smoke`, `hero`, `sections`, `footer`, `theme`, `navigation`, `layout`,
`network`, and `accessibility`, with shared setup in `helpers`. Run one file against a fresh export with
`npm run build && npx playwright test tests/e2e/<name>.spec.ts --project=chromium`. A bare
`npx playwright test` serves the existing `out/`, so rebuild first when the source changed. The Firefox
and WebKit pass needs those engines too: `npx playwright install firefox webkit`.

`PORT` sets the port for both the Playwright static server and the base URL, defaulting to 3100:
`PORT=3200 npx playwright test tests/e2e/smoke.spec.ts --project=chromium`. The port and `out/` are
shared by every run in a checkout, so do not start a second build or test suite at the same time.

### Accepted viewports

The page must not overflow horizontally at:

`1440, 1280, 1080, 900, 861, 860, 700, 600, 520, 430, 390, 375, 360, 320`

The layout spec sweeps that list in the default theme and asserts
`document.documentElement.scrollWidth > document.documentElement.clientWidth` is false at each width.
The dark ramp changes colour only.

## Rules the build holds

**Zero external requests at runtime.** Fonts are served from this origin out of `_next/static/media`,
icons are bundled package imports, and the favicon is local. There is no analytics, CDN, remote image,
or font host. The only outbound URLs in the document are links a reader can click. The network spec
fails on any request to another origin.

**The design spec is hard.** `DESIGN.md` is not a description. Token values, radii, type sizes,
breakpoints, copy, and motion are the product; do not improve them while changing code. If a token
changes, `DESIGN.md` and `app/globals.css` change in the same pass and `npm run check` proves the six
role colours. Radii, type sizes, spacing, copy and motion are not compared against `DESIGN.md`. The e2e
specs pin a few of each on their own.

**One document, five regions.** Hero, about, stack, work, footer, in that order, with the prototype's
class names kept on rendered elements as test and traceability hooks.

**Accessibility is part of the contract.** A 44 by 44 minimum on every interactive target, one `h1`,
`aria-labelledby` sections, decorative icons `aria-hidden`, and a visible indigo focus ring.

## Layout

| path | what it is |
| --- | --- |
| `app/` | the route: `layout.tsx` (fonts, theme script, metadata), `page.tsx`, `globals.css`, `foot-scene.css`, `icon.png` |
| `components/` | sections plus `ui/` primitives, the `icons/` base shell and inline art, and `primitives/` |
| `content/` | repeated structured copy as typed modules, one per repeated region, plus `site.ts`; prose rendered once lives in its component, apart from each section's single note or label |
| `hooks/`, `lib/` | reduced motion, theme, clock, and `cn` |
| `scripts/` | the gate and the two checks, plus `sync-art.mjs` |
| `tests/e2e/` | the acceptance specs |
| `licenses/` | Pixelarticons, Pxlkit, and the two OFL font licences |
| `assets/` | prototype art provenance: footer scene, nav mark SVG and PNG, icon notes |
| `DESIGN.md` | the design specification |
| `MANIFEST.txt` | the prototype's long-form design record, kept verbatim as provenance |
| `PORTING.md` | the prototype's port contract, plus the decisions this port made |
| `.github/workflows/check.yml` | the CI gate, and the `gh-pages` deploy on `master` |

## Provenance

`MANIFEST.txt` is historical: it describes the prototype build (`index.html`, `site.css`, `app.js`) and
is not edited to match the port. `PORTING.md` keeps the prototype contract and appends a "Port
decisions" section covering the framework, styling, icons, fonts, content split, control semantics,
build-time values, and font tests.
`assets/` holds the source shapes and the icon notes; the rendered mark and scene are generated from
the prototype by `scripts/sync-art.mjs`. `assets/icons/ICONS.txt` describes the prototype's sprite and
icon choices and is likewise a record, not the port's implementation.

Work lands on `develop`. `master` is production: a push to it runs the gate and publishes the site.
The pre-cutover `web/` application is at tag `archive/master-web-app`.

## CI

`.github/workflows/check.yml` runs on pushes to `develop` and `master`, and on pull requests: Node 22,
`npm ci`, Playwright Chromium, Firefox, and WebKit with system dependencies, `npm run lint:design`
with the local pinned binary, `npm run check` (which runs the Chromium suite), then
`npx playwright test --project=firefox --project=webkit`. The job needs network access for `npm ci`,
`npx playwright install`, and the build-time font download.

On a push to `master`, the check job uploads `out/` as the `site` artifact, and the deploy job
publishes it to `gh-pages`. The deploy job requests `contents: write`, uses the job's
`GITHUB_TOKEN`, and runs in a `pages` concurrency group that queues rather than cancels. The check
job cancels an older in-progress run on the same ref, so on `master` the newest push wins: its run
checks and deploys, and an older run that never reached the deploy job leaves `gh-pages` as it was.
A failed check leaves `gh-pages` untouched.
