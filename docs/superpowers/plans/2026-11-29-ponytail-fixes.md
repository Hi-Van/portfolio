# Ponytail audit fixes implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Land the audit's Must and Should findings, and the cheap Nice ones, one reviewed task at a time.

**Architecture:** One stacked branch per task, one PR per task, each based on the previous task's branch so its diff is only its own change. Tasks run in order, never in parallel. Each task gets a fresh implementer with its own brief, a task review against the recorded base commit, and a fix loop before the next task starts. A ledger records every commit, ruling, and review result.

**Tech Stack:** Next 16 static export, React 19, Tailwind 4, Base UI, Playwright, Node 22.

**Spec:** The audit from this session, not saved to a file. Every task carries the exact values it needs.

## Global Constraints

- Node 22 or newer. Windows local, git at `C:\Program Files\Git\cmd\git.exe`.
- One route, five regions in order: hero, about, stack, work, footer. Keep the prototype class names on rendered elements.
- Zero external requests at runtime. No new dependency.
- Every interactive target stays 44 by 44 or larger.
- Pixel type stays at 18px or larger, weight 400, no negative tracking.
- Radii stay: controls 8, chip 7, island 10, switch track 6.
- Dark mode keeps its three declarations: `[data-theme="dark"]`, the media query scoped to `:root:not([data-theme="light"])`, and the repeated ramp.
- Tailwind sees static class strings only. Never build a class name from a prop.
- `npm run check` must pass. Firefox must report 0 failures. WebKit may report only the known skip-link failure.
- One checkout, one build, one Playwright server at a time. Do not start Task N+1 before Task N's review is clean.
- Every implementer and reviewer invokes the `typescript-best-practices` and `deslop` skills before working. `deslop` compares against the task's parent branch, not `main`.
- Ruling: the desktop nav is 15px. `DESIGN.md` is the contract and the drawer rows already use `text-nav`. Task 3 removes the one-off `'text-small'` and adds the test that pins it.

## Review Focus

1. A reader with JavaScript off: the clock and the footer year are frozen at build. Any change that moves work to the client must leave the server-rendered text intact.
2. Theme resolution: an explicit light choice on a dark OS stays light, and an OS change never overrides a stored choice.
3. The generated SVG is a trust boundary. A regenerated scene must never carry executable markup.
4. The phone sheet: focus returns to the hamburger, scroll locks, Escape and swipe close it, and the island never hides while it is open.
5. The gate: any change that makes `npm run check` skip a step or widen an ignore is a regression, even when the suite is green.

## Execution model

One stacked branch per task, one PR per task. The controller runs these steps once, then once per task.

**Once, before the first branch**

- `develop` at `e89cbb9` is the base of the stack. Tasks 1 and 2 already landed. They live on `ponytail/1-2` with the plan commit, and `develop` was reset to `e89cbb9`.
- Create the ledger at `C:\Users\vansi\AppData\Local\Temp\opencode\sdd-ponytail-fixes\progress.md`. Its first line is `# SDD ledger - plan: docs/superpowers/plans/2026-11-29-ponytail-fixes.md`. The repo does not ignore `.superpowers/` and later tasks use `git add -A`, so the workspace lives outside the tree.
- Record the plan has no reachable spec file. Rulings made from the audit text are provisional.
- Run the preflight conflict scan from `references/preflight.md` and write its table into the ledger.

**Per task**

1. Branch from the previous task's branch: `git checkout -b ponytail/N-name <parent>`. Record `BASE` with `git rev-parse HEAD`.
2. Write the task's brief to `C:\Users\vansi\AppData\Local\Temp\opencode\sdd-ponytail-fixes\task-N-brief.md`. The brief is the task's text verbatim, nothing else.
3. Dispatch one implementer with `agent: "general"`. Do not set a model: this harness forbids it unless the human partner names one. The prompt contains: one line on where the task fits, the brief path, the interfaces from earlier tasks, any ambiguity you resolved, the report path, the no-subagents contract, and the instruction to invoke `typescript-best-practices` and `deslop` with the skill tool before editing. For `deslop`, the diff base is the parent branch, not `main`. Never paste prior task summaries.
4. The implementer writes `C:\Users\vansi\AppData\Local\Temp\opencode\sdd-ponytail-fixes\task-N-report.md` and returns status, commits, a one-line test summary, and concerns.
5. On `DONE`, build the review package from `BASE..HEAD` and dispatch one task reviewer. It must return both verdicts: spec compliance and quality. Tell it to invoke `typescript-best-practices` and `deslop` before reviewing.
6. On Critical or Important findings, read `references/fix-loop.md` and run the loop. Resume the implementer, not yourself.
7. On a clean review, push the branch and open a PR whose base is the parent branch. `gh` is at `C:\Program Files\GitHub CLI\gh.exe`; prepend `C:\Program Files\Git\cmd` to `$env:Path` first, or `gh` cannot find git. Do not merge.
8. Append `Task N: complete (commits base7..head7, review clean)` and move on.

**Once, after Task 8**

Run the final whole-branch review on the most capable model. Report the stack and the PR URLs. Do not merge and do not push `develop`.

---

### Task 1: Harden the art pipeline

**Files:**
- Modify: `scripts/sync-art.mjs` (in `inspect`)
- Modify: `scripts/check-artifacts.mjs` (beside the two markup checks)

**Interfaces:**
- Consumes: nothing.
- Produces: nothing another task imports. `check(condition, message)` keeps its shape.

- [ ] **Step 1: Add the guard that will make the check fail on bad markup**

Add this constant to both files:

```js
const DANGEROUS =
	/<script\b|\son[a-z]+\s*=|javascript:|<foreignObject\b|<image\b/i;
```

In `check-artifacts.mjs`, add two `check()` calls, one for `navMarkup` and one for `footerMarkup`, that assert `!DANGEROUS.test(markup)`. In `sync-art.mjs`, throw inside `inspect()` when the markup matches.

- [ ] **Step 2: Prove the guard from the failing side first**

Run:

```powershell
$code = @'
const D = /<script\b|\son[a-z]+\s*=|javascript:|<foreignObject\b|<image\b/i;
const bad = ['<script>alert(1)</script>', '<rect onload=x/>', '<image href="javascript:x"/>'];
const good = '<rect class="d-hill"/>';
if (!bad.every((s) => D.test(s))) process.exit(1);
if (D.test(good)) process.exit(1);
'@
$code | node --input-type=module
```

Expected: exit 0. This proves the pattern. The wiring is proven next.

- [ ] **Step 3: Run the real artifact check**

Run: `npm run build; node scripts/check-artifacts.mjs`
Expected: `artifacts: passed`.

- [ ] **Step 4: Commit**

```bash
git add scripts/sync-art.mjs scripts/check-artifacts.mjs
git commit -m "fix: reject executable markup in generated art"
```

This guard is the only sanitisation. It blocks `script`, inline event handlers, `javascript:`, `foreignObject`, and `image`. Do not claim it is a full SVG sanitiser.

---

### Task 2: Make the test suite honest

**Files:**
- Modify: `tests/e2e/footer.spec.ts:21-23,42-46,77-79`
- Modify: `tests/e2e/hero.spec.ts:186-241`
- Modify: `tests/e2e/navigation.spec.ts:105-122,348-373`
- Modify: `tests/e2e/layout.spec.ts:95-119`
- Modify: `tests/e2e/theme.spec.ts`
- Modify: `tests/e2e/accessibility.spec.ts:150-157,160-195,223-229`
- Modify: `tests/e2e/sections.spec.ts:94-98`
- Modify: `tests/e2e/smoke.spec.ts:10-29`
- Modify: `tests/e2e/helpers.ts:15-22,61-93`
- Temporarily modify and revert: `components/site-header.tsx`, `components/use-theme.ts` (mutation proof only. The committed diff must not touch them.)

**Interfaces:**
- Consumes: the app as it stands on `develop`. No source change in this task.
- Produces: the suite that Tasks 3 to 7 must keep green.

- [ ] **Step 1: Add the four tests that pin the guards**

In `navigation.spec.ts`:

```ts
test('the island stays up for a scroll shorter than the hide floor', async ({ page }) => {
	await page.goto('/');
	const header = page.locator('header.top');
	await page.evaluate(() => window.scrollTo(0, 20));
	await expect(header).toHaveAttribute('data-scrolled', '');
	await page.evaluate(() => window.scrollTo(0, 100));
	await expect(header).not.toHaveAttribute('data-hidden', '');
});

test('a three pixel scroll does not hide the island', async ({ page }) => {
	await page.goto('/');
	const header = page.locator('header.top');
	await page.evaluate(() => window.scrollTo(0, 200));
	await page.evaluate(() => window.scrollTo(0, 203));
	await expect(header).not.toHaveAttribute('data-hidden', '');
});
```

In `theme.spec.ts`:

```ts
test('an explicit light choice survives an OS change', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'light' });
	await page.addInitScript(() => localStorage.setItem('vs-theme', 'light'));
	await page.goto('/');
	await page.emulateMedia({ colorScheme: 'dark' });
	await expect
		.poll(() =>
			page.evaluate(
				() => matchMedia('(prefers-color-scheme: dark)').matches
			)
		)
		.toBe(true);
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
	await expect(page.locator(DESKTOP_TOGGLE)).toHaveAttribute('aria-pressed', 'false');
});

test('the toggle flips from an OS-resolved dark theme', async ({ page }) => {
	await page.emulateMedia({ colorScheme: 'dark' });
	await page.goto('/');
	const toggle = page.locator(DESKTOP_TOGGLE);
	await expect(toggle).toHaveAttribute('aria-pressed', 'true');
	await toggle.click();
	await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});
```

- [ ] **Step 2: Prove each test bites**

Run only the new tests. All four pass on the current code.

Then, one at a time, apply the mutation, rebuild, run the one test, confirm it fails, and revert. Each mutation changes source and the suite serves `out/`, so `npm run build` is required before each mutated run:

| test | mutation |
| --- | --- |
| hide floor | `site-header.tsx:106`: `y > 180` becomes `y > 0` |
| hysteresis | `site-header.tsx:106`: `lastYRef.current + 6` becomes `+ 0` |
| explicit choice | `use-theme.ts:33`: delete the `hasAttribute` guard |
| OS toggle | `use-theme.ts:44`: `resolveTheme(attr, media.matches)` becomes `attr === 'dark'` |

Revert each mutation with `git checkout -- <file>` and confirm `git status` is clean before the next. Record the four results in the report.

- [ ] **Step 3: Replace the two wall-clock assertions**

`footer.spec.ts` derives the year from the page's own clock reading, so the test never reads the wall clock and still pins the year:

```ts
const clock = await page.locator('time[data-clock]').getAttribute('datetime');
expect(clock).toBeTruthy();
const year = new Date(clock ?? '').getFullYear();
await expect(footer.locator('.foot__id')).toHaveText(
	`Van Sirisouk, Software Engineer. ${year}.`
);
```

`hero.spec.ts`, the no-JS test, replace the age window with a shape check:

```ts
expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
```

- [ ] **Step 4: Add a summer and a post-midnight instant**

A new test in the `clock` describe, because `page.clock.install` runs once per page:

```ts
test('reads the previous New York day in summer time', async ({ page }) => {
	await page.clock.install({ time: new Date('2026-07-15T03:30:00Z') });
	await page.goto('/');
	await expect(page.locator('[data-clock-weekday]')).toHaveText('Tuesday, ');
	await expect(page.locator('[data-clock-date]')).toHaveText('July 14, 2026');
	await expect(page.locator('[data-clock-time]')).toHaveText('11:30 PM EDT');
});
```

That instant is 23:30 in New York on the previous day, in summer time. It catches a formatter that takes the date from the UTC ISO string and one that hardcodes `EST`.

- [ ] **Step 5: Delete the assertions that cannot fail**

- `accessibility.spec.ts:223-229`: keep `const count = await wrappers.count()` because the loop needs it. Delete `expect(count).toBe(3)` and the two comment lines above it.
- `footer.spec.ts:77-79`: delete the width divided by height check.
- `footer.spec.ts:42-46`: delete the `decodeURIComponent` block. The `href` assertion above it covers the value.
- `sections.spec.ts:94-98`: delete the three totals. Keep the per-row arrays and the `toBeEmpty()` loop.
- `smoke.spec.ts:10-29`: delete the "tokens" test. `theme.spec.ts` proves the ramps and `check-tokens.mjs` proves the values.
- `accessibility.spec.ts:150-157`: delete the Elsewhere block. It repeats `hero.spec.ts`.
- `accessibility.spec.ts:169-170,187-194`: keep the accessible names, delete the pressed and checked assertions that `theme.spec.ts` already makes.

- [ ] **Step 6: Delete the duplicate geometry**

- `navigation.spec.ts:118-121`: delete the switch radius block. `layout.spec.ts:195-202` owns it.
- `navigation.spec.ts:370-371`: delete the popup radius lines. Keep the background and `1px` border.
- `layout.spec.ts:95-119`: keep all 14 widths, drop the theme loop, and use `openAt`. The dark ramp changes colour only, so the dark half cannot fail. `THEMES` stays for the island and axe tests.

- [ ] **Step 7: Trim the helper payload**

In `helpers.ts`, delete `selector` and `display` from `Box` and stop computing them in `visibleBoxes`.

- [ ] **Step 8: Run the whole suite**

```powershell
npm run build; npx playwright test --project=chromium
```

Expected: 0 failures. Report the new total. Do not assert a target count.

- [ ] **Step 9: Commit**

```bash
git add tests/e2e
git commit -m "test: drop wall-clock and tautological assertions, cover the scroll and theme guards"
```

---

### Task 3: Fix the header and split the sheet

**Files:**
- Create: `components/site-menu.tsx`
- Modify: `components/site-header.tsx:19,45,106-108,151-241`
- Modify: `tests/e2e/navigation.spec.ts` (two new tests)

**Interfaces:**
- Consumes: `Drawer`, `DrawerContent`, `DrawerTitle` from `@/components/ui/drawer`; `ThemeSwitch` from `@/components/theme-toggle`; `SITE` from `@/content/site`.
- Produces: `SiteMenu({ open, onOpenChange, theme, onToggle, onNavigate })`, default export for `next/dynamic`. `onNavigate` is the existing `onNavLinkClick`, which stays in `site-header.tsx` because it writes `pinnedUntilRef`.

- [ ] **Step 1: Write the two failing tests**

In `navigation.spec.ts`:

```ts
test('the desktop nav links use the 15px nav size', async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto('/');
	const size = await page
		.locator('.bar nav a')
		.first()
		.evaluate((el) => getComputedStyle(el).fontSize);
	expect(size).toBe('15px');
});

test('a page opened on an anchor does not start hidden', async ({ page }) => {
	await page.goto('/#work');
	await expect(page.locator('header.top')).not.toHaveAttribute('data-hidden', '');
});
```

- [ ] **Step 2: Run them and watch them fail**

The nav-size test fails deterministically: `13px` instead of `15px`.

The anchor test fails intermittently, because the fragment scroll can land after the chunk evaluates. Run it hard enough to see the bug:

```powershell
npx playwright test tests/e2e/navigation.spec.ts -g "opened on an anchor" --project=chromium --repeat-each=4 --workers=6
```

Expected: at least one failure. If all four pass, run it again and record the result either way. A green run here is evidence of the race, not of correct behaviour.

- [ ] **Step 3: Apply both fixes**

Delete `'text-small'` from the desktop nav `cn(...)` at line 181.

In the header effect in `site-header.tsx`, after the baseline is set, re-baseline at load:

```ts
// A page opened on an anchor can finish its fragment scroll after this module
// evaluates, so the module-scope baseline is sometimes 0 and the jump looks
// like a reader scrolling down. Re-baseline at load and clear that hide.
const rebaseline = () => {
	lastYRef.current = window.scrollY;
	header.removeAttribute('data-hidden');
};

if (document.readyState === 'complete') rebaseline();
else window.addEventListener('load', rebaseline, { once: true });
```

Remove the listener in the effect cleanup with `window.removeEventListener('load', rebaseline)`.

- [ ] **Step 4: Run both tests and watch them pass**

The nav-size test passes. Run the anchor test again with `--repeat-each=4 --workers=6`. Expected: 4 of 4 pass.

- [ ] **Step 5: Move the sheet into `components/site-menu.tsx`**

Move the `<Drawer>...</Drawer>` block, the `#site-nav` markup, and `ThemeSwitch` out of `site-header.tsx`. Keep the exact class strings. Replace `onClick={onNavLinkClick}` with `onClick={onNavigate}` and pass the header's callback through.

- [ ] **Step 6: Load it only when open**

```ts
const SiteMenu = dynamic(() => import('@/components/site-menu'), {
	ssr: false,
});
```

Render `{open ? <SiteMenu ... /> : null}` where the drawer was. Keep `aria-controls` and `aria-expanded` as they are.

- [ ] **Step 7: Delete the dead call and the dead ref**

- Delete `setMenuOpen(false)` at line 107. The `openRef` guard at line 100 already returned, so it never runs.
- Delete `barRef` (line 45) and `ref={barRef}` (line 154).

- [ ] **Step 8: Verify the sheet still behaves**

```powershell
npm run build; npx playwright test tests/e2e/navigation.spec.ts tests/e2e/accessibility.spec.ts --project=chromium
```

Expected: 0 failures.

- [ ] **Step 9: Confirm the drawer left the first paint**

```powershell
$srcs = [regex]::Matches((Get-Content out\index.html -Raw), '<script[^>]*src="([^"]+)"') | ForEach-Object { $_.Groups[1].Value }
$hit = $srcs | Where-Object { Select-String -Path ("out" + ($_ -replace '^/', '')) -Pattern 'drawer-swipe-handle' -Quiet }
if ($hit) { 'drawer still in the initial scripts' } else { 'drawer split' }
```

Expected: `drawer split`.

- [ ] **Step 10: Commit**

```bash
git add components/site-header.tsx components/site-menu.tsx tests/e2e/navigation.spec.ts
git commit -m "fix: keep the island up on an anchor load and split the menu"
```

Stop condition: if the navigation or axe tests fail twice after a genuine fix attempt, revert to the static import, keep the nav-size and dead-code changes, and report the measured chunk size.

Ruling after review (2026-11-29): the anchor test and the load re-baseline were removed because neither could be verified, and the dynamic import was reverted under the stop condition. The task delivered the 15px nav and the dead-code removal. The hash-load hide and the lazy drawer stay open for the final report.

---

### Task 4: Merge the duplicated component blocks

**Files:**
- Modify: `components/theme-toggle.tsx:45-56,76-86`
- Modify: `components/proof-band.tsx:16-56`
- Modify: `content/site.ts:3-39`
- Modify: `tests/e2e/sections.spec.ts` (one guard test)

**Interfaces:**
- Consumes: `SITE.nameSegments` unchanged.
- Produces: `EMAIL` exported from `content/site.ts`. `FIGURES` stays private to `proof-band.tsx`.

- [ ] **Step 1: Add the drift guard**

Add this to `sections.spec.ts`:

```ts
test('the hero email link and the footer mail link share one address', async ({ page }) => {
	await page.goto('/');
	const hero = await page.getByRole('link', { name: 'Email' }).getAttribute('href');
	const footer = await page.locator('a.foot__mail').getAttribute('href');
	expect(hero).toBe(footer);
});
```

- [ ] **Step 2: Run it**

Run: `npx playwright test tests/e2e/sections.spec.ts -g "share one address" --project=chromium`
Expected: PASS today, because both literals happen to match. This is a guard, not a red test. TDD's red phase does not apply. Record that in the report.

- [ ] **Step 3: Hoist the email**

Add `export const EMAIL = 'contact@vansiriso.uk';` above `SITE`, set `email: EMAIL`, and set the Email social `href` to `` `mailto:${EMAIL}` ``. Keep `as const`.

- [ ] **Step 4: One theme glyph**

Add a private `ThemeGlyph` in `theme-toggle.tsx` that renders the `IconSwap` with `active={theme === 'light'}` and `playing={!reduced && theme === 'light'}`. Use it in both controls and delete the two copies.

- [ ] **Step 5: One proof band cell**

Move the three cells into `const FIGURES = [{ figure, unit, say }, ...]` and map them. Keep every class string byte-identical to the current first cell, including the `first:` variants.

- [ ] **Step 6: Verify**

```powershell
npm run build; npx playwright test tests/e2e/sections.spec.ts tests/e2e/theme.spec.ts tests/e2e/hero.spec.ts --project=chromium
```

Expected: 0 failures. The proof-band text assertions pass unchanged, which proves the map preserved copy.

- [ ] **Step 7: Commit**

```bash
git add components/theme-toggle.tsx components/proof-band.tsx content/site.ts tests/e2e
git commit -m "refactor: single home for the email, the theme glyph, and the proof cells"
```

---

### Task 5: Drop the unused font and the dead tokens

**Files:**
- Modify: `app/layout.tsx:16-21`
- Modify: `app/globals.css:73,109,111`

**Interfaces:**
- Consumes: nothing.
- Produces: nothing.

- [ ] **Step 1: Record the before measurement**

Run: `Get-ChildItem out\_next\static\media -Filter *.woff2 | Measure-Object Length -Sum`

Write the total in the report. Expect about 108 KB.

- [ ] **Step 2: Remove the italic face**

Delete `style: ['normal', 'italic'],` from the `Instrument_Sans` call. Leave `display: 'swap'` and the variable.

- [ ] **Step 3: Delete the three dead tokens**

Delete `--radius-surface: var(--r-surface);` (line 73), `--row: 46px;` (line 109), and `--r-surface: 14px;` (line 111). Leave the shadcn colour aliases: they are the scaffold for a future `shadcn add`.

- [ ] **Step 4: Verify**

```powershell
npm run build; npx tsc --noEmit --incremental false
```

Expected: build succeeds, typecheck exits 0.

- [ ] **Step 5: Record the after measurement**

Run the same command as Step 1. Expect about 66 KB. If a token turns out to be load-bearing, restore that one line and report which.

- [ ] **Step 6: Run the footer and layout specs**

```powershell
npx playwright test tests/e2e/footer.spec.ts tests/e2e/layout.spec.ts --project=chromium
```

Expected: 0 failures. This proves the italic removal did not change layout.

- [ ] **Step 7: Commit**

```bash
git add app/layout.tsx app/globals.css
git commit -m "perf: drop the unused italic face and the dead tokens"
```

---

### Task 6: Delete dead code and scope the config

**Files:**
- Modify: `components/ui/drawer.tsx:62-72,177-201,213-227,229-241`
- Modify: `.github/workflows/check.yml`
- Modify: `next.config.ts:13`
- Delete: `.prettierrc`, `.prettierignore`

**Interfaces:**
- Consumes: nothing. `Drawer`, `DrawerContent`, `DrawerTitle` must survive.
- Produces: nothing.

- [ ] **Step 1: Delete the unused drawer exports**

Nothing outside `drawer.tsx` imports `DrawerTrigger`, `DrawerClose`, `DrawerHeader`, `DrawerFooter`, or `DrawerDescription`. Delete those functions and their export entries. Keep `DrawerOverlay`, `DrawerPortal`, and `DrawerSwipeHandle` as internal functions, drop them from the export list.

- [ ] **Step 2: Scope the Turbopack ignore**

In `next.config.ts`, change `path: /.*/` to `path: /app[\\/]layout\.tsx$/`.

- [ ] **Step 3: Harden CI**

Add at job level in `check.yml`:

```yaml
permissions:
  contents: read
concurrency:
  group: check-${{ github.ref }}
  cancel-in-progress: true
timeout-minutes: 20
```

Add one step before "Install browsers":

```yaml
- name: Cache Playwright browsers
  uses: actions/cache@v4
  with:
    path: ~/.cache/ms-playwright
    key: ${{ runner.os }}-playwright-${{ hashFiles('package-lock.json') }}
```

- [ ] **Step 4: Delete the Prettier config**

`prettier` is not a dependency and Biome owns formatting. Delete both files.

- [ ] **Step 5: Verify**

```powershell
npx biome check components/ui/drawer.tsx next.config.ts
npx tsc --noEmit --incremental false
npm run build
npx playwright test tests/e2e/navigation.spec.ts --project=chromium
```

Expected: all exit 0 and 0 failures. The navigation spec is the drawer's regression net.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "chore: delete dead exports and config, scope the ignore"
```

---

### Task 7: Correct the docs

**Files:**
- Modify: `DESIGN.md:59-63,65,77,93-99,112-118,143-146,163,172,207-208,226,234,241,248-253`
- Modify: `AGENTS.md:25-26,54,88,193-211`
- Modify: `README.md:158`
- Modify: `PORTING.md:158`
- Modify: `plans/002-icon-swap-crossfade.md:3`, `plans/003-icon-button-press-feedback.md:3`, `plans/004-hero-first-load-entrance.md:3`, `plans/README.md:9-11`

**Interfaces:**
- Consumes: the 15px nav from Task 3.
- Produces: nothing.

- [ ] **Step 1: Fix `DESIGN.md`, bottom up**

Apply from the bottom of the file upward so line numbers stay valid.

- Line 241: "the only fixed element" becomes "the only fixed surface".
- Line 234: delete the `| surface | 14px | reserved for large panels |` row. Line 226 becomes "Radius is a four-step scale:".
- Line 65: delete `surface: 14px`. Task 5 deletes the only CSS consumer.
- Lines 248-253: delete the sentence about the active nav row, and rewrite the control sentence to describe only `button-outline`.
- Lines 207-208: "68px between work rows on desktop and 46px on mobile".
- Line 172: drop "and the active nav row". There is no active row.
- Line 163: "it appears once, on the hero badge" becomes "it appears on the hero badge and the inline code chip".
- Line 146: point `footer-meta` at `"{typography.footer}"`.
- Lines 112-118: delete `button-filled`.
- Lines 93-99: delete `nav-link-active`.
- Line 77: `row: 46px` becomes `row: 68px`.
- Line 63: `lineHeight: 1.5` becomes `1.62`.
- After the `micro` block, add:

```yaml
  footer:
    fontFamily: Instrument Sans
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.5
```

- [ ] **Step 2: Fix the prose**

`PORTING.md:158`: delete "limited to colour, border and shadow at". Keep the rest.

`README.md:158`: change "`npm run check` proves it" to "`npm run check` proves the six role colours". Radii, type sizes, and spacing are not checked.

`AGENTS.md`:
- Line 25-26: the client island list becomes "the header, theme control, clock, heart, flag and icon swap".
- Add `docs/` and `plans/` rows to the tree table.
- Replace the State paragraph with one sentence naming the 2026-11-29 dock, drawer, and motion work. Leave the verification line for Task 8.
- Line 88: delete "for both the server and the base URL" and state that `npm run serve` always uses 3100.

- [ ] **Step 3: Close the plan store**

Set `**Status**: TODO` to `**Status**: DONE` in `plans/002`, `plans/003`, and `plans/004`. Delete the "Dependencies are not installed" sentence from `plans/README.md`.

- [ ] **Step 4: Verify**

```powershell
npx designmd lint DESIGN.md
npx biome check
```

Expected: both exit 0. `biome check` covers TypeScript and JSON; it does not lint Markdown, so the doc edit is judged by the task review.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "docs: match the design spec to the shipped page and close the plan store"
```

---

### Task 8: Run the gate and the other browsers

**Files:**
- Modify: `AGENTS.md` State section.

**Interfaces:**
- Consumes: every earlier task.
- Produces: a green branch and a recorded result.

- [ ] **Step 1: Run the gate**

```powershell
npm run check
```

Expected: `check: passed`.

- [ ] **Step 2: Run Firefox and WebKit**

```powershell
npm run test:browsers
```

Expected: Firefox 0 failures. WebKit only the known skip-link failure.

- [ ] **Step 3: Fix or revert**

For each failure, resume the owning task's implementer with the failure text. Do not fix another task's file yourself. If a second round fails, revert that one commit and record it in the ledger.

- [ ] **Step 4: Record the result**

Replace the closing sentence of the AGENTS.md State section with the two command results and the date. One line each, no claims beyond what ran.

- [ ] **Step 5: Commit**

```bash
git add AGENTS.md
git commit -m "docs: record the gate and browser results"
```

---

### Task 9: Finish

- [ ] **Step 1: Run the final whole-branch review**

Read `references/final-review.md` and dispatch one reviewer on the most capable model, over the whole branch.

- [ ] **Step 2: Apply the single fix wave**

Route each finding to the task's implementer. Re-review the fix diff.

- [ ] **Step 3: Report status**

```powershell
& 'C:\Program Files\Git\cmd\git.exe' status --short --branch
& 'C:\Program Files\Git\cmd\git.exe' log --oneline develop..HEAD
```

Do not push. Push is the human partner's decision.

---

## Out of scope, with reasons

- **`cn` class table bundled three times** (`lib/utils.ts`). The cause is unidentified and the safe fix is unknown. Chasing it is an open-ended investigation, not a task.
- **Pxlkit barrels ship whole packs** and **`@pxlkit/ui` for one `Robot`**. The packages expose no subpaths, and the Robot is multi-colour while pixelarticons is single-colour. No fix inside this repo is not a design change.
- **Dependency removal.** Zero removable. Both candidates need a design call first.

## Self-review

- Spec coverage: findings 1 to 6 and 8 to 16 and 18 to 20 map to Tasks 1 to 8. Findings 7 and 17 are out of scope with a reason.
- Step scan: each step names one file set and one action. No step says "handle edge cases".
- Type consistency: the only new signature is `SiteMenu({ open, onOpenChange, theme, onToggle, onNavigate })`, used once in Task 3. `EMAIL` is used in Task 4 only.
- Review Focus: no-JS render is Task 2 Step 3 and Task 4. Theme is Task 2 Step 2. SVG trust is Task 1. Sheet behaviour is Task 3 Step 8. Gate strength is Task 6 Step 3 and Task 8.
- Proportion: the code changes are about 150 deleted lines. The plan is longer because it carries the exact values and the review gates.
