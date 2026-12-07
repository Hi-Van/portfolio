# City on Paper Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the portfolio's fold around a full-bleed pixel city drawn on warm paper, and carry the level vocabulary down the page as structure, not decoration.

**Architecture:** A deterministic generator emits two frieze compositions (wide and narrow) plus a reusable walker and pennant as inner SVG markup. A `CityFrieze` component renders the art and its meta strip at the foot of a `100dvh` hero; the rest of the page stays a document. Tokens, section heads, one work-row pennant, and the footer scene carry the same language.

**Tech Stack:** Next.js 16 static export, React 19, Tailwind v4 over CSS custom properties, Playwright, Biome, Node 22.

**Spec:** `docs/superpowers/specs/2026-12-03-city-on-paper-design.md`

**Mock (reference only):** `mockups/approach-c2.html`

## Global Constraints

- Light paper is `#fbfaf6`; panel `#f4f4f1`; card `#ffffff`. Dark paper stays `#101114` and its panel/card stay `#202329` / `#1f2126`.
- The city is drawn only with `color-mix()` against `var(--ink)` and `var(--paper)`. The only colour in it is the scoped exception: lit windows and the pennant `--data`, coins `--assume`.
- Pixel type never below 18px, weight 400, no negative tracking. The frieze meta strip is Instrument Sans.
- 44px minimum on every interactive target. The city and its nods are decorative and not links.
- Zero external requests at runtime. Fonts stay `next/font`. The SVG is same-origin inline or a same-origin file.
- The static export stays static: no route handler, no server output, no server action.
- Dark mode is a second token ramp in three declarations. No `dark:` utility for design-critical values.
- The frieze art is generated; never hand-edit `components/icons/city-markup.ts`. No `<use>`, `<img>`, sprite, symbol, or remote reference in generated art.
- The city reads as a city first. At most one nod per region; the inventory is the spec's five plus "Level 01".
- The page must pass `npm run check` and hold at 1440, 1000, 861, 520 and 320 with no horizontal overflow.

## Review Focus

1. **Warm paper leaks into the dark ramp or `/ask/`.** A reader on a dark OS, or a visitor to `/ask/`, must see the same dark stage and readable contrast; only the light paper warms.
2. **The frieze's story marks crop out.** At 1920×900 the top 30 units are cut; at 1440 and 861 the sides are cut; at 520 and 320 the narrow composition is cut. The figure, coins, pipe and pennant must stay visible at every width, or the whimsy becomes a rumour.
3. **The phone dock covers the new art.** The island is docked at the bottom on phones; the city and its meta strip must clear it, and the meta text must move above the art.
4. **Moving the proof band breaks the fold.** `ProofBand` leaves `Hero`, so the hero's `100dvh` must not swallow it, and the band must start immediately below the fold.
5. **The generated city trips the art guard or the weight budget.** No `<use>`, no hand-inlined rects in wrappers, and the batched paths must stay under ~550 nodes.

---

### Task 1: Warm paper token

**Files:**
- Modify: `app/globals.css:103-156`
- Modify: `DESIGN.md:1-20`, `DESIGN.md:171-198`
- Test: `tests/e2e/theme.spec.ts:130-145`
- Test: `tests/e2e/layout.spec.ts:355-370`

**Interfaces:**
- Consumes: nothing.
- Produces: `--paper: #fbfaf6` in the light ramp, `DESIGN.md` `colors.neutral: "#fbfaf6"`; every later task renders on it.

- [ ] **Step 1: Update the failing expectations**

In `tests/e2e/theme.spec.ts`, change the light paper expectation from `rgb(255, 255, 255)` to `rgb(251, 250, 246)`. In `tests/e2e/layout.spec.ts`, change the social cell text-colour expectation from `rgb(255, 255, 255)` to `rgb(251, 250, 246)`. Add one light-mode `/ask/` assertion: navigate to `/ask/`, read the body background, and expect `rgb(251, 250, 246)`; this is the check that the warm ramp did not stop at the portfolio.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm run build && npx playwright test tests/e2e/theme.spec.ts tests/e2e/layout.spec.ts --project=chromium`
Expected: FAIL on the light paper and social colour assertions with `rgb(255, 255, 255)`.

- [ ] **Step 3: Change the token and the spec**

In `app/globals.css` `:root`, set `--paper: #fbfaf6;`. Leave `--card: #ffffff` and every dark declaration untouched. In `DESIGN.md`, set `neutral: "#fbfaf6"` in the front matter and update the Colors prose that names paper white to `#fbfaf6`.

- [ ] **Step 4: Re-run the tests**

Run: `npm run build && npx playwright test tests/e2e/theme.spec.ts tests/e2e/layout.spec.ts --project=chromium`
Expected: PASS, including the dark theme checks unchanged.

- [ ] **Step 5: Commit**

```bash
git add app/globals.css DESIGN.md tests/e2e/theme.spec.ts tests/e2e/layout.spec.ts
git commit -m "feat: warm the paper token"
```

---

### Task 2: City generator, markup, and artifact gate

**Files:**
- Create: `scripts/build-city.mjs`
- Create: `components/icons/city-markup.ts` (generated)
- Modify: `scripts/check-artifacts.mjs:24-120`

**Interfaces:**
- Consumes: nothing.
- Produces: `CITY_FRIEZE_WIDE`, `CITY_FRIEZE_NARROW`, `CITY_WALKER`, `CITY_PENNANT` — strings of inner SVG markup, no `<svg>` wrapper. The walker is drawn in a `0 0 20 30` box; the pennant in a `0 0 24 40` box. Friezes use `0 0 1920 300` (wide) and `0 0 720 300` (narrow); the wide art keeps the approved 1440 composition in its central 1440 units and adds decorative skyline beyond. Nods carry `data-nod="pipe|coins|figure|pennant|cloud|bush"`.

- [ ] **Step 1: Write the failing artifact check**

In `scripts/check-artifacts.mjs`, add `const CITY_MARKUP = 'components/icons/city-markup.ts';`, read it beside the nav and footer markup, and assert: the file exists; it holds inner markup only (`!/<svg\b/i`); it passes `hasExecutableMarkup`; it makes no remote reference; its `data-nod` set contains `figure`, `pennant`, `pipe`, `coins`, `cloud` and `bush`; its rect + path count is at most 550. Add `components/city-frieze.tsx` to `ART_WRAPPERS`.

- [ ] **Step 2: Run the check to verify it fails**

Run: `npm run build && node scripts/check-artifacts.mjs`
Expected: FAIL with `components/icons/city-markup.ts exists`.

- [ ] **Step 3: Write `scripts/build-city.mjs`**

Generate with a fixed seed (`20261203`, mulberry32) and no runtime randomness. One `drawCity(width)` produces the skyline for the given width. The wide 1920 art keeps the approved 1440 composition in x 240–1680. The figure sits at x 650, the coins at x 690–726, the pipe at x 800, and the pennant at the tower centre x 782; every nod sits in `x 640–1300` and below `y 44`, so the 1440 and 861 side crops, the 1920 top crop, the 521 crop, and the 320 narrow crop cannot remove them. Cap the tallest tower at y 86 (height 200) and mount the pennant with its top at y 44. The narrow art recomposes the same nods into 720 units. Windows are collected per tone and emitted as one `<path>` per tone (`M{x} {y}h{w}v{h}h-{w}z` per window), not one rect each; two warm windows get their own `c-twinkle` path. Emit classes only, never fills: `c-far`, `c-mid`, `c-near`, `c-top`, `c-window`, `c-window-warm`, `c-twinkle`, `c-street`, `c-dash`, `c-pipe`, `c-pipe-dark`, `c-coin`, `c-flag`, `c-figure`, `c-shirt`, `c-cloud`, `c-bush`, `c-tree`. The walker and pennant are emitted as standalone inner markup and also embedded in the friezes with `<g transform="translate(...)">`. Write `components/icons/city-markup.ts` with the four exports, each a single quoted string and a `// biome-ignore format: generated art` header, matching `footer-markup.ts`.

- [ ] **Step 4: Generate and run the check**

Run: `node scripts/build-city.mjs && node scripts/check-artifacts.mjs`
Expected: PASS, including the node budget and the nod inventory.

- [ ] **Step 5: Commit**

```bash
git add scripts/build-city.mjs components/icons/city-markup.ts scripts/check-artifacts.mjs
git commit -m "feat: generate the city frieze art"
```

---

### Task 3: The frieze and the new fold

**Files:**
- Create: `components/city-frieze.tsx`
- Modify: `components/hero.tsx`
- Modify: `app/page.tsx`
- Modify: `app/globals.css` (city classes, hero layout, motion)
- Modify: `content/site.ts`
- Test: `tests/e2e/hero.spec.ts`

**Interfaces:**
- Consumes: `CITY_FRIEZE_WIDE`, `CITY_FRIEZE_NARROW` from Task 2; `--paper` from Task 1.
- Produces: `CityFrieze(): JSX.Element`; `CITY_LABEL = 'Level 01 · New York'` and `CITY_YEARS = ['2021', '2023', '2025', 'now']` in `content/site.ts`.

- [ ] **Step 1: Write the failing hero tests**

Append to `tests/e2e/hero.spec.ts`:

```ts
test('closes the fold with the city frieze and the level strip', async ({ page }) => {
  const city = page.locator('.city');
  await expect(city).toHaveCount(1);
  await expect(city).toHaveAttribute('aria-label', 'A pixel city timeline, 2021 to now');
  await expect(city.locator('svg[aria-hidden="true"]')).toHaveCount(2);
  await expect(page.locator('.city__meta')).toContainText('Level 01 · New York');
  await expect(page.locator('.city__meta')).toContainText('2021');
  await expect(page.locator('.city__meta')).toContainText('now');
});

test('fits the fold in a 1000 by 670 viewport', async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 670 });
  const box = await page.locator('.hero').boundingBox();
  expect(box).not.toBeNull();
  if (!box) return;
  expect(box.y + box.height).toBeLessThanOrEqual(671);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1000);
});

test('starts the proof band after the fold', async ({ page }) => {
  const hero = await page.locator('.hero').boundingBox();
  const proof = await page.locator('.proof').boundingBox();
  expect(hero && proof).toBeTruthy();
  if (!hero || !proof) return;
  expect(proof.y).toBeGreaterThanOrEqual(hero.y + hero.height - 1);
});
```

Also update the existing "applies the hero type scale" test in the same file: it pins `display` to 68. The spec replaces that with `clamp(58px, 7.1vw, 100px)`. Set the viewport to `1280×900` first — the default 720px height triggers the short-height cap below — then assert `expect(scale.display).toBeCloseTo(90.88, 0)` and keep the `1.06` line ratio. The rest of that test (deck 19, gap 12/14, figure 40) is unchanged. The 1000×670 test below covers the compacted name.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm run build && npx playwright test tests/e2e/hero.spec.ts --project=chromium`
Expected: FAIL — `.city` count 0 and the proof band inside the hero.

- [ ] **Step 3: Build `CityFrieze`**

Render a `<section className="city mt-auto" aria-label="A pixel city timeline, 2021 to now">` containing two `<svg aria-hidden="true" focusable="false" shapeRendering="crispEdges" preserveAspectRatio="xMidYMax slice">` elements — wide `viewBox="0 0 1920 300"` and narrow `viewBox="0 0 720 300"` — each with `dangerouslySetInnerHTML` from the generated markup. The wide is hidden at `max-width: 520px`, the narrow at `min-width: 521px`. Below the art, a `.city__meta` flex row at `min-height: 34px` and `10.5px` uppercase with `0.12em` tracking: `CITY_LABEL` left; the years right, joined by 1px rules, the last marked with a 5px `--data` square; at `max-width: 520px` hide the middle two years and their rules so it reads `2021 — now`. Set `.city__art { display: block; width: 100%; height: clamp(210px, 30vh, 300px); }`.

- [ ] **Step 4: Recompose the hero and move the proof band**

In `components/hero.tsx`, render `<section className="hero relative flex min-h-[100dvh] flex-col ...">`; put the existing badge, name, deck and actions inside a `<Shell as="div" className="...">`; end the section with `<CityFrieze />`. Set the name to `text-[clamp(58px,7.1vw,100px)] leading-[1.06] max-w-[16ch]`. Remove `ProofBand` from `Hero`. `ProofBand` currently inherits Hero's `Shell`; when it moves it must keep the 1080 column and gutter, so in `app/page.tsx` render `<Shell><ProofBand /></Shell>` between `<Hero />` and `<About />`, or give `ProofBand` its own `Shell` internally. Add the city classes and the three motion loops to `app/globals.css`:

```css
.c-far { fill: color-mix(in srgb, var(--ink) 8%, var(--paper)); }
.c-mid { fill: color-mix(in srgb, var(--ink) 18%, var(--paper)); }
.c-near { fill: color-mix(in srgb, var(--ink) 30%, var(--paper)); }
.c-top { fill: color-mix(in srgb, var(--ink) 46%, var(--paper)); }
.c-window { fill: color-mix(in srgb, var(--data) 55%, var(--paper)); }
.c-window-warm { fill: color-mix(in srgb, var(--assume) 60%, var(--paper)); }
.c-twinkle { fill: color-mix(in srgb, var(--assume) 60%, var(--paper)); }
.c-street { fill: color-mix(in srgb, var(--ink) 22%, var(--paper)); }
.c-dash { fill: var(--paper); }
.c-pipe { fill: color-mix(in srgb, var(--ink) 34%, var(--paper)); }
.c-pipe-dark { fill: color-mix(in srgb, var(--ink) 54%, var(--paper)); }
.c-coin { fill: var(--assume); }
.c-flag { fill: var(--data); }
.c-figure { fill: var(--ink); }
.c-shirt { fill: var(--body); }
.c-cloud { fill: color-mix(in srgb, var(--ink) 8%, var(--paper)); }
.c-bush { fill: color-mix(in srgb, var(--ink) 24%, var(--paper)); }
.c-tree { fill: color-mix(in srgb, var(--ink) 32%, var(--paper)); }
```

The three loops are `city-bob` (1px, 7s), `city-sway` (1deg, 6s) and `city-twinkle` (opacity, 10s), applied to `[data-nod="coins"]`, `[data-nod="pennant"]` and `.c-twinkle`; the frieze enters with an 8px rise over 500ms. The global reduced-motion reset already collapses them; do not add a second guard.

At `max-height: 760px` the hero compacts now, because this task's 1000×670 test requires it: art 200px, name capped at 84px, deck 17px, and top clearance 92px above 861 (the fixed island's 76px bottom plus a 16px gap) or 20px at/below 861, where the island is docked at the bottom. Task 4 extends this to the phone dock; it does not introduce it.

- [ ] **Step 5: Re-run the hero tests**

Run: `npm run build && npx playwright test tests/e2e/hero.spec.ts --project=chromium`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add components/city-frieze.tsx components/hero.tsx app/page.tsx app/globals.css content/site.ts tests/e2e/hero.spec.ts
git commit -m "feat: close the fold with the city frieze"
```

---

### Task 4: Phone dock, narrow art, and the nod safe area

**Files:**
- Modify: `components/city-frieze.tsx`
- Modify: `app/globals.css`
- Test: `tests/e2e/hero.spec.ts`
- Test: `tests/e2e/layout.spec.ts`

**Interfaces:**
- Consumes: `CityFrieze` and the nod `data-nod` attributes from Tasks 2–3.
- Produces: the responsive contract: wide art above 520, narrow at/below 520; meta above art at ≤861; 66px dock clearance.

- [ ] **Step 1: Write the failing responsive tests**

Append to `tests/e2e/hero.spec.ts`:

```ts
test('clears the phone dock with the meta strip above the city', async ({ page }) => {
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    const city = await page.locator('.city').boundingBox();
    const art = await page.locator('.city svg:visible').boundingBox();
    const bar = await page.locator('header.top .bar').boundingBox();
    const meta = await page.locator('.city__meta').boundingBox();
    expect(city && art && bar && meta, `${width}`).toBeTruthy();
    if (!city || !art || !bar || !meta) continue;
    expect(city.y + city.height, `${width} dock`).toBeLessThanOrEqual(bar.y + 1);
    expect(meta.y, `${width} meta`).toBeLessThan(art.y);
  }
});

test('keeps every nod inside a 320 and a 520 viewport', async ({ page }) => {
  for (const width of [520, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator('.city svg:visible')).toHaveCount(1);
    for (const nod of ['figure', 'pennant', 'pipe', 'coins']) {
      const box = await page.locator(`.city svg:visible [data-nod="${nod}"]`).boundingBox();
      expect(box, `${width} ${nod}`).not.toBeNull();
      if (!box) continue;
      expect(box.x, `${width} ${nod} left`).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `${width} ${nod} right`).toBeLessThanOrEqual(width + 1);
    }
  }
});
```

- [ ] **Step 2: Run them to verify they fail**

Run: `npm run build && npx playwright test tests/e2e/hero.spec.ts --project=chromium`
Expected: FAIL — the dock overlaps, the meta sits below the art, or a nod is cropped.

- [ ] **Step 3: Implement the responsive rules**

In `app/globals.css`: `.city__art` height `clamp(210px, 30vh, 300px)`; at `max-width: 860px` the hero gets `padding-bottom: calc(66px + env(safe-area-inset-bottom))`, the city meta is placed before the art by flex `order`, and the art is `clamp(190px, 26vh, 220px)`; at `max-width: 520px` the art is `190px`; at `max-width: 360px` it is `180px` so the 320×844 fold still clears the dock. The wide SVG hides at 520 and the narrow shows. Keep the meta above the art at ≤860, below it above 860. The compact clearance from Task 3 stays: 92px above 861, 20px at/below 860; do not reintroduce a 20px top padding above 861.

- [ ] **Step 4: Re-run and confirm**

Run: `npm run build && npx playwright test tests/e2e/hero.spec.ts tests/e2e/layout.spec.ts --project=chromium`
Expected: PASS, including the existing dock test.

- [ ] **Step 5: Commit**

```bash
git add components/city-frieze.tsx app/globals.css tests/e2e/hero.spec.ts tests/e2e/layout.spec.ts
git commit -m "feat: clear the phone dock in the fold"
```

---

### Task 5: Section indices and the question block

**Files:**
- Modify: `components/primitives/section-head.tsx`
- Create: `components/icons/question-block.tsx`
- Modify: `components/about.tsx`, `components/stack.tsx`, `components/work.tsx`
- Test: `tests/e2e/sections.spec.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `SectionHead` gains `index: string` and a `data-section={id}` attribute on the head; `QuestionBlock` is an `SVGProps<SVGSVGElement>` icon with `data-icon="question-block"`.

- [ ] **Step 1: Write the failing section tests**

Append to `tests/e2e/sections.spec.ts`:

```ts
test('numbers the three sections and marks About with the block', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-section="about-title"] .section__index')).toHaveText('01');
  await expect(page.locator('[data-section="stack-title"] .section__index')).toHaveText('02');
  await expect(page.locator('[data-section="work-title"] .section__index')).toHaveText('03');
  await expect(page.locator('#about-title [data-icon="question-block"]')).toHaveCount(1);
  await expect(page.locator('#about-title')).toHaveText('About');
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run build && npx playwright test tests/e2e/sections.spec.ts --project=chromium`
Expected: FAIL — no `.section__index`.

- [ ] **Step 3: Implement the index and the icon**

Add `index: string` to `SectionHeadProps` and `data-section={id}` to the head. Render a `.section__title` flex wrapper inside the head: `<span className="section__index font-pixel text-[18px] leading-none font-normal text-ink" aria-hidden="true">{index}</span>` followed by the existing `h2`. The index sits **outside** the heading, so `#about-title`'s text and accessible name stay `About`; the accessibility spec depends on that. Keep the icon, label, note and rule. Pass `index="01"` from About with `<QuestionBlock {...PIXEL_ICON_PROPS} width={20} height={20} className="text-ink" />`, `index="02"` from Stack, `index="03"` from Work. `QuestionBlock` uses the `Icon` shell with a 20×20 viewBox: a 1px square outline in `var(--line-strong)`, a three-pixel stem and a 2px dot in `currentColor`, all `shapeRendering="crispEdges"`. The spec says the question mark is ink; `text-ink` is the one overt mark.

- [ ] **Step 4: Re-run**

Run: `npm run build && npx playwright test tests/e2e/sections.spec.ts --project=chromium`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add components/primitives/section-head.tsx components/icons/question-block.tsx components/about.tsx components/stack.tsx components/work.tsx tests/e2e/sections.spec.ts
git commit -m "feat: number the sections and add the question block"
```

---

### Task 6: The current-role pennant

**Files:**
- Modify: `content/work.ts:23-50`
- Modify: `components/work-row.tsx`
- Test: `tests/e2e/sections.spec.ts`

**Interfaces:**
- Consumes: `CITY_PENNANT` from Task 2.
- Produces: `WorkRowData.current?: boolean`; exactly one row renders `[data-current="true"]`.

- [ ] **Step 1: Write the failing test**

```ts
test('marks exactly one current role with the pennant', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-current="true"]')).toHaveCount(1);
  const row = page.locator('[data-current="true"]');
  await expect(row).toContainText('Atlassian');
  await expect(row.locator('.row__now')).toHaveCount(1);
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run build && npx playwright test tests/e2e/sections.spec.ts --project=chromium`
Expected: FAIL — no `[data-current="true"]`.

- [ ] **Step 3: Implement**

Add `current?: boolean` to `WorkRowData` and set `current: true` on the Atlassian row. In `WorkRow`, add `data-current={row.current ? 'true' : undefined}` to the `<article>`, and beside the date render a 12×20 `<svg className="row__now text-data" viewBox="0 0 24 40" aria-hidden="true" shapeRendering="crispEdges" dangerouslySetInnerHTML={{ __html: CITY_PENNANT }} />`. The generated markup is trusted static art; keep the existing no-`dangerouslySetInnerHTML` rule for anything else.

- [ ] **Step 4: Re-run**

Run: `npm run build && npx playwright test tests/e2e/sections.spec.ts --project=chromium`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add content/work.ts components/work-row.tsx tests/e2e/sections.spec.ts
git commit -m "feat: flag the current role"
```

---

### Task 7: Full-contrast footer and the walker

**Files:**
- Modify: `app/foot-scene.css`
- Modify: `components/footer.tsx`
- Test: `tests/e2e/footer.spec.ts`

**Interfaces:**
- Consumes: `CITY_WALKER` from Task 2.
- Produces: `.foot__walker`, an `aria-hidden` SVG positioned on the scene's ground.

- [ ] **Step 1: Write the failing footer test**

```ts
test('sets the walker on the footer ground', async ({ page }) => {
  await page.goto('/');
  const walker = page.locator('.foot__walker');
  await expect(walker).toHaveCount(1);
  await expect(walker).toHaveAttribute('aria-hidden', 'true');
  const style = await walker.evaluate((el) => {
    const s = getComputedStyle(el);
    return { position: s.position, width: s.width, height: s.height };
  });
  expect(style.position).toBe('absolute');
  expect(style.width).toBe('20px');
  expect(style.height).toBe('30px');
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npm run build && npx playwright test tests/e2e/footer.spec.ts --project=chromium`
Expected: FAIL — no `.foot__walker`.

- [ ] **Step 3: Raise the scene tones and add the walker**

In `app/foot-scene.css`, raise the mixes: hill 16%, bush 22%, block 32%, ground 28%, base 36%, top 52%, pipe 32%, pole 40%. Keep the existing edge mask. In `components/footer.tsx`, after `<FooterScene />`, render the walker:

```tsx
<svg className="foot__walker" viewBox="0 0 20 30" width={20} height={30} aria-hidden="true" shapeRendering="crispEdges" dangerouslySetInnerHTML={{ __html: CITY_WALKER }} />
```

Position it in `foot-scene.css`: `position: absolute; left: calc(var(--pad) + 18%); bottom: 16px; width: 20px; height: 30px; z-index: 0;` and hide it at `max-width: 520px` if it collides with the meta; test both.

- [ ] **Step 4: Re-run**

Run: `npm run build && npx playwright test tests/e2e/footer.spec.ts --project=chromium`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add app/foot-scene.css components/footer.tsx tests/e2e/footer.spec.ts
git commit -m "feat: raise the footer scene and set the walker"
```

---

### Task 8: Documentation and the whole-branch gate

**Files:**
- Modify: `DESIGN.md`
- Modify: `AGENTS.md`
- Modify: `.gitignore`, `biome.json` (local-only scratch and reference folders)
- Modify: `scripts/check-artifacts.mjs` (comment only)
- Modify: `README.md` if it names the two generated art modules

**Interfaces:**
- Consumes: everything above.
- Produces: a spec/implementation agreement and a green gate.

- [ ] **Step 1: Update `DESIGN.md`**

Add a **City frieze** section under Components: the two compositions, the safe area, the ink-mix classes, the wide/narrow swap, the meta strip, the motion loops, and the phone dock clearance. Add a **Whimsy** subsection under Do's and Don'ts with the inventory (pipe, coins, cloud/bush, cap, pennant, `?` block, "Level 01") and the rules: environmental, palette-native, max one per region, never labelled, no borrowed sprites. Amend the indigo rule with the scoped frieze exception (lit windows, pennant; coins use `--assume`), and update the paper value in the front matter prose. Reconcile the display token: the hero now uses `clamp(58px, 7.1vw, 100px)` while `DESIGN.md` pins `fontSize: 68px` and `--text-display` / `text-display` is orphaned. Keep the token as the base with a documented hero override, or remove the orphan and update the typography entry; do not leave both claims standing. Add the `city-frieze`, `city-markup`, `build-city` and `question-block` rows to the relevant tables. Also verify the card role added in Task 1: `colors.card: "#ffffff"`, `agent-fit-card` and `agent-composer` pointed at `{colors.card}`, and `check-tokens` mapping seven roles. Do not duplicate it; report it if it drifted.

- [ ] **Step 2: Update `AGENTS.md`**

Add the new files to the tree. Change the "No sprite" invariant to name the city frieze as the third generated art module and note that the `?` block is a UI icon in the icon shell. Add the fold's contract: `100dvh`, the city at its foot, the meta strip, the 66px phone clearance, and the proof band immediately after. Update the `check-tokens` line from six to seven role colours. Add a State entry for this pass.

- [ ] **Step 3: Exclude local-only folders, then run the design lint and the gate**

The checkout carries untracked `mockups/` (the approved reference renders) and `.superpowers/` (this plan's SDD ledger and screenshots). Biome has `vcs.useIgnoreFile: false`, so it scans both and `npm run lint` fails on them. Add `!mockups` and `!**/.superpowers` to `files.includes` in `biome.json`, and add both folders to `.gitignore`. Do not delete the ledger or the mocks.

Run: `npm run lint:design`
Expected: 0 errors, 0 warnings.

Run: `npm run check`
Expected: lint, build, typecheck, worker typecheck, worker tests, tokens, artifacts, and all Chromium tests pass.

- [ ] **Step 4: Run the other engines**

Run: `npm run test:browsers`
Expected: Firefox and WebKit pass; if WebKit's known keyboard failures remain, the same two tests skip/fail as before, and the report names them.

- [ ] **Step 5: Commit**

```bash
git add DESIGN.md AGENTS.md README.md scripts/check-artifacts.mjs .gitignore biome.json
git commit -m "docs: record the city-on-paper direction"
```

---

## Self-review

- **Spec coverage:** warm paper (1), city generation (2), fold + proof band (3), responsive/dock (4), section indices and `?` block (5), work pennant (6), footer (7), docs and gate (8). Colour exception is in 3 and 8; motion in 3; accessibility assertions in 3–4.
- **Type consistency:** `CITY_FRIEZE_WIDE/NARROW`, `CITY_WALKER`, `CITY_PENNANT`, `SectionHead.index`, `WorkRowData.current` are used with the same names in every task.
- **Review Focus tests:** warm paper dark/ask (1, 8), nod crop (4), dock clearance (4), proof band (3), art guard/weight (2).
- **Proportion:** the plan pins values and tests; implementations stay with the builder.
