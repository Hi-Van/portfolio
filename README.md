# Van Sirisouk, portfolio

A portfolio for a software engineer, rebuilt from the `van-sirisouk-concept-2` static prototype. Two
routes: `/` with five anchored regions (hero, about, stack, work, footer), and `/ask/`, a chat page
that answers from this site. The site is a fully static export. `/ask/` posts to a Cloudflare Worker in
`worker/`, the only server in the project. The prototype, not this README, is the design source:
`DESIGN.md` is its hard specification and `PORTING.md` is its port contract.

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
| Worker | Cloudflare Workers via `wrangler` 4.169.1, TypeScript on `workerd` |
| Worker tests | Vitest 4.1.12 with `@cloudflare/vitest-plugin` and MSW |
| model | OpenAI-compatible chat completions, configured by `OPENAI_BASE_URL` and `OPENAI_MODEL` |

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

The Firefox and WebKit projects (`npm run test:browsers`) need those engines too. CI does not install
them: its browser jobs run in the Playwright image, which already contains all three. Locally, one
command installs all three:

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
two routes as the export; it is not the thing that ships.

## The ask page and the Worker

`/ask/` is a second static document, `out/ask/index.html`. It starts empty by design: the intro, the
composer, and no seed exchange. Each submitted question is one `POST` to
`<NEXT_PUBLIC_ASK_URL>/ask`, and a cold load, a reload, or a theme change sends nothing. The page does
not store the conversation in storage, a cookie, or the URL, so a reload starts fresh.

The endpoint is fixed at build time because Next inlines `NEXT_PUBLIC_ASK_URL`. It defaults to
`https://ask.vansiriso.uk`. Set it before `npm run build` to point somewhere else, and rebuild when it
changes; restarting the dev server is not enough for a production build.

The Worker lives in `worker/` and deploys separately from the site. For local work:

```sh
cp worker/.dev.vars.example worker/.dev.vars   # fill in a real key
npm run worker:dev                             # http://localhost:8787
NEXT_PUBLIC_ASK_URL=http://localhost:8787 npm run build
npm run serve                                  # http://localhost:3100/ask/
```

`worker/.dev.vars` is gitignored. Never commit a model key; in Cloudflare `OPENAI_API_KEY` is a
secret. `worker/README.md` covers the endpoint, CORS, rate limit, caps, model provider, tests, and the
first deploy.

## Build and serve

```sh
npm run build
npm run serve
```

`next build` writes `out/`. `devDependencies` are required to build: `shadcn` is a devDependency that
supplies the `@tailwindcss` CSS the build compiles. `npm run serve` serves that folder on
<http://localhost:3100>, the origin the Playwright config expects. Playwright does not use
`npm run serve`; it starts `serve out -l $PORT` itself, with `PORT` defaulting to 3100, so
`PORT=3200 npx playwright test` runs the suite on port 3200. The export is static: no application
server, no Next route handler, and no dynamic rendering. The only server is the Worker behind
`NEXT_PUBLIC_ASK_URL`.

Two values are fixed when the export is built. The hero clock's first reading is computed in the build
render and passed to the client component as `initial`; after hydration it updates every 15 seconds,
and a reader without JavaScript sees the build reading. The footer year is `new Date().getFullYear()`
at build time. Both sites carry a `ponytail:` comment. A clock or year that looks stale means the
export is stale: rebuild and redeploy.

## Static deployment

`out/` is the artifact. `trailingSlash: true` is set in `next.config.ts`, so the entry documents are
`out/index.html` for `/` and `out/ask/index.html` for `/ask/`. `out/`, `.next/`, `node_modules/`, and
the test reports are gitignored; commit source, not the export.

`master` is production. A push to `master` runs the `static checks` job and the e2e matrix, then the
deploy job in `.github/workflows/check.yml`. The deploy job downloads the `site` artifact — the `out/`
folder from `static checks` — adds `.nojekyll`, and force-pushes it to the root of the `gh-pages`
branch. `public/CNAME` carries `vansiriso.uk`, so the custom domain survives each deploy. Pages
serves the branch at `https://vansiriso.uk/`.

The Worker has its own workflow, `.github/workflows/ask-worker.yml`. It runs on a push to `master`
that touches `worker/**`, `package.json`, `package-lock.json`, or the workflow, and by hand through
`workflow_dispatch`; a dispatch from another branch typechecks and tests but does not publish. It
needs two repository secrets, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. The model key is not
in GitHub: it is stored in Cloudflare as `OPENAI_API_KEY`, set once with

```sh
npx wrangler secret put OPENAI_API_KEY --config worker/wrangler.toml
```

The token needs **Workers Scripts: Edit**, plus **Workers Routes: Edit** and **DNS: Edit** scoped to
`vansiriso.uk`, so the first deploy can create `ask.vansiriso.uk`. `worker/README.md` covers the
custom-domain requirements and the retry path.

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
| `npm run worker:typecheck` | `tsc -p worker/tsconfig.json` |
| `npm run worker:test` | Vitest over `worker/src/*.test.ts` in workerd |
| `npm run worker:dev` | Wrangler dev server on `http://localhost:8787` |
| `npm run worker:deploy` | Wrangler deploy of the Worker |
| `npm run lint:design` | lint `DESIGN.md` with the pinned local `designmd` binary from `@google/design.md` 0.4.0 |
| `npm run check` | lint, build, typecheck, worker typecheck, worker tests, token check, artifact check, Chromium suite; stops at the first failure. `--no-e2e` skips the browser suite, which is what CI runs |

`npm run check` is the gate and stops at the first failure. It runs, in order:

1. `biome check`
2. `next build`
3. `tsc --noEmit`
4. `tsc -p worker/tsconfig.json`: the Worker, against the `workers-types` globals
5. `vitest run --config worker/vitest.config.ts`: the Worker's URL, corpus, model, prompt, CORS, rate
   limit, contract, and handler tests
6. `node scripts/check-tokens.mjs`: the seven light role colours in `DESIGN.md` and `app/globals.css`
   match, and the two dark ramps agree
7. `node scripts/check-artifacts.mjs`: the generated art has no symbol sprite, remote reference, or
   executable markup, the city frieze's classes and nodes are allowlisted, only package icons are
   imported, the favicon exists, the built portfolio has the expected metadata and inline theme
   script, both built documents name no Google Fonts host, and the ask document carries the voice
   stage's prompt and orb
8. `playwright test --project=chromium`

`lint:design` runs the `designmd` binary installed from `@google/design.md` 0.4.0, so it needs no
network access.

The suite is `tests/e2e/`: `smoke`, `hero`, `sections`, `footer`, `theme`, `navigation`, `layout`,
`network`, `accessibility`, and `ask`, with shared setup in `helpers` and the stubbed answers in
`ask-fixtures`. Run one file against a fresh export with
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

The ask page is swept separately in `ask.spec.ts` at 320, 390, 520, 860, 861, 900, 1024, and 1440,
cold and with a fit answer, in both themes. Its document must not scroll at any of them: the stage is
the only scroller, and the header and prompt dock stay pinned.

## Rules the build holds

**The portfolio page makes zero external requests at runtime.** Fonts are served from this origin out
of `_next/static/media`, icons are bundled package imports, and the favicon is local. There is no
analytics, CDN, remote image, or font host. The only outbound URLs in the document are links a reader
can click. The network spec fails on any request to another origin from `/`.

**`/ask/` makes one request per submitted question.** It is a `POST` to `<NEXT_PUBLIC_ASK_URL>/ask`,
and a cold load, a reload, and a theme change send none. Nothing about the conversation is stored in
`localStorage`, `sessionStorage`, a cookie, or the URL, so a reload starts empty. Model output and text
the Worker fetches from a pasted link are untrusted: they render as text, and only allowlisted links
become anchors.

**The design spec is hard.** `DESIGN.md` is not a description. Token values, radii, type sizes,
breakpoints, copy, and motion are the product; do not improve them while changing code. If a token
changes, `DESIGN.md` and `app/globals.css` change in the same pass and `npm run check` proves the seven
role colours. Radii, type sizes, spacing, copy and motion are not compared against `DESIGN.md`. The e2e
specs pin a few of each on their own.

**Two documents.** `/` carries hero, about, stack, work, footer, in that order, with the prototype's
class names kept on rendered elements as test and traceability hooks. `/ask/` carries the voice stage
and no footer.

**Accessibility is part of the contract.** A 44 by 44 minimum on every interactive target, one `h1`,
`aria-labelledby` sections, decorative icons `aria-hidden`, and a visible indigo focus ring.

## Layout

| path | what it is |
| --- | --- |
| `app/` | the routes: `layout.tsx` (fonts, theme script, metadata), `page.tsx`, `ask/page.tsx`, `globals.css`, `foot-scene.css`, `icon.png` |
| `components/` | sections, the fold's city frieze, the `ask/` chat page, `ui/` primitives, the `icons/` base shell and inline art, and `primitives/` |
| `content/` | repeated structured copy as typed modules, one per repeated region, plus `site.ts`; prose rendered once lives in its component, apart from each section's single note or label |
| `hooks/`, `lib/` | reduced motion, theme, clock, `cn`, and `ask/` (endpoint, client, state) |
| `worker/` | the Cloudflare Worker: handler, URL guard, corpus, model adapter, prompt, CORS, rate limit, tests, `wrangler.toml` |
| `scripts/` | the gate, the two checks, `sync-art.mjs`, and `build-city.mjs` |
| `tests/e2e/` | the acceptance specs, including `ask.spec.ts` and its fixtures |
| `licenses/` | Pixelarticons, Pxlkit, and the two OFL font licences |
| `assets/` | prototype art provenance: footer scene, nav mark SVG and PNG, icon notes |
| `DESIGN.md` | the design specification |
| `MANIFEST.txt` | the prototype's long-form design record, kept verbatim as provenance |
| `PORTING.md` | the prototype's port contract, plus the decisions this port made |
| `.github/workflows/` | the CI gate (`check.yml`) and the Worker deploy (`ask-worker.yml`) |

## Provenance

`MANIFEST.txt` is historical: it describes the prototype build (`index.html`, `site.css`, `app.js`) and
is not edited to match the port. `PORTING.md` keeps the prototype contract and appends a "Port
decisions" section covering the framework, styling, icons, fonts, content split, control semantics,
build-time values, and font tests.
`assets/` holds the source shapes and the icon notes; the rendered mark and scene are generated from
the prototype by `scripts/sync-art.mjs`, and the city frieze, its walker, and its pennant by
`scripts/build-city.mjs`. `assets/icons/ICONS.txt` describes the prototype's sprite and icon choices
and is likewise a record, not the port's implementation.

Work lands on `develop`. The ask page landed as four stacked PRs, merged bottom-up into `develop`.
`master` is production, but this work does not target it: a production release is a separate decision.
A push to `master` runs the gate and publishes the site, and a push that touches `worker/**` also
deploys the Worker. The pre-cutover `web/` application is at tag `archive/master-web-app`.

## CI

`.github/workflows/check.yml` runs on pushes to `develop` and `master`, and on pull requests. It has
two building jobs and a deploy that waits for both.

The `static checks` job runs on Node 22: `npm ci`, `npm run lint:design` with the local pinned
binary, then `node scripts/check.mjs --no-e2e`, which is the same gate as `npm run check` minus the
browser suite (lint, build, site typecheck, worker typecheck, worker tests, tokens, artifacts). It
uploads `out/` as the `site` artifact. It sets `NEXT_PUBLIC_ASK_URL` for the build, and a repository
variable of the same name overrides the default. It needs network access for `npm ci` and the
build-time font download.

A `plan` job picks the engines from the target branch: chromium alone for a pull request or push that
does not target `master`, and all three when it does. The `e2e (<project>)` job then runs once per
chosen engine, in parallel, with fail-fast on, so a failing engine cancels the rest. Each job runs in `mcr.microsoft.com/playwright:v1.64.1-resolute`,
which pins the same Playwright version as `package-lock.json` and ships the browsers and their system
dependencies. **There is no `playwright install` step**: `--with-deps` ran an apt install that cost 13
minutes per run, and the browser cache could not offset it. The image must be bumped with
`@playwright/test`. Each job runs `npm ci`, downloads `site` into `out/`, and runs
`npx playwright test --project=<project>`; a failure uploads the HTML report and `test-results/`
(the traces) for seven days.

On a push to `master`, the deploy job publishes the `site` artifact to `gh-pages`. It requests
`contents: write`, uses the job's `GITHUB_TOKEN`, and runs in a `pages` concurrency group that queues
rather than cancels. A failed check leaves `gh-pages` untouched. The workflow cancels a superseded run
on the same ref, except on `master`, where a started deploy finishes. The Worker is deployed by
`ask-worker.yml`, not by this workflow, and only from `master`.
