# Mobile Dock and Menu Drawer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dock the nav island to the bottom edge on phones and replace the anchored popover menu with a Base UI drawer that rises from that edge, leaving desktop navigation untouched.

**Architecture:** One `SiteHeader` gains phone-only positioning utilities and a flipped hide transform. The Base UI `Popover` is replaced by the `base-nova` shadcn drawer (which is Base UI Drawer, not Vaul), controlled by the existing `open` state so the hamburger keeps its `aria-expanded` / `aria-controls` contract. The sheet's visual contract is applied at the call site, with five documented edits inside the generated primitive.

**Tech Stack:** Next.js 16 static export, React 19, Tailwind 4.3.3, Base UI `@base-ui/react`, Playwright, Biome.

**Spec:** `docs/superpowers/specs/2026-11-29-mobile-dock-drawer.md`

## Global Constraints

- Desktop at 861px and up must not change: same top island, same inline nav links, no hamburger, no sheet.
- Every interactive target stays at least 44px, including the hamburger and sheet rows.
- Keep the prototype class hooks on rendered elements: `top`, `bar`, `menu-btn`, `nav`, and the `#site-nav` id.
- The sheet is `paper` fill, 10px top corners, 1px `line-strong` top hairline, no drop shadow, fixed `rgba(0, 0, 0, 0.28)` scrim.
- Drawer timings come from the generated primitive: 450ms `cubic-bezier(0.32, 0.72, 0, 1)`. Do not retune them.
- Do not add a runtime dependency. The drawer needs only `@base-ui/react` and `cn`, both present.
- Use the pinned CLI `shadcn@4.23.1`, not `@latest`.
- Do not touch copy, type sizes, colours, radii other than the sheet's top corners, or `MANIFEST.txt`.
- One menu implementation: the popover is deleted, not kept as a fallback.
- `prefers-reduced-motion` is handled only by the existing global block in `app/globals.css`; do not add component-level overrides.

## Review Focus

1. **iOS home indicator.** The bar and the sheet must clear the safe area, which needs `viewport-fit=cover` plus `env(safe-area-inset-bottom)` in both places. Chromium reports `env()` as 0, so the automated test can only prove the meta tag; the padding needs a real-device check.
2. **Short viewports.** A 390 by 400 phone in landscape, or a phone with the keyboard open, must not push the sheet past the viewport; its height is capped at the viewport minus 96px.
3. **320px width.** The bar, the rows, and the handle must fit without horizontal overflow.
4. **Opening after a deep scroll.** The modal scroll lock must restore the previous `scrollY` exactly when the sheet closes, not jump to the top.
5. **Swipe versus scroll.** Dragging the handle down dismisses; a swipe handler that refuses to dismiss, or one that lets the page scroll behind the sheet, is the most likely runtime failure.

Each line gets a test in the task that owns the code; the safe-area one also gets a manual step because `env()` cannot be emulated.

---

### Task 1: Dock the bar to the bottom on phones

**Files:**
- Modify: `app/layout.tsx:32-34`
- Modify: `components/site-header.tsx:151-155`
- Test: `tests/e2e/navigation.spec.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: the header carries `[--hidden-y]` (a percentage string) and `data-hidden`; later tasks rely on the bar being at the bottom on phones.

- [ ] **Step 1: Write the failing tests**

Append to `tests/e2e/navigation.spec.ts`:

```ts
test('the bar docks to the bottom on a phone and stays at the top on desktop', async ({ page }) => {
	await page.goto('/');
	const bar = page.locator('.bar');

	const phoneBox = await bar.boundingBox();
	const phone = page.viewportSize();
	expect(phoneBox).not.toBeNull();
	expect(phone).not.toBeNull();
	if (!phoneBox || !phone) return;

	expect(phoneBox.y + phoneBox.height).toBeGreaterThan(phone.height - 96);
	expect(phoneBox.y).toBeGreaterThan(phone.height / 2);

	await page.setViewportSize({ width: 1440, height: 900 });
	const desktopBox = await bar.boundingBox();
	expect(desktopBox).not.toBeNull();
	if (!desktopBox) return;
	expect(desktopBox.y).toBeLessThan(40);
});

test('the viewport meta opts into the safe area', async ({ page }) => {
	await page.goto('/');
	const content = await page.locator('meta[name="viewport"]').getAttribute('content');
	expect(content).toContain('viewport-fit=cover');
});

test('the docked bar fits 320px without horizontal overflow', async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 700 });
	await page.goto('/');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('the bar hides downward on a phone and upward on desktop', async ({ page }) => {
	await page.goto('/');
	const header = page.locator('header.top');

	await page.evaluate(() => window.scrollTo(0, 20));
	await expect(header).toHaveAttribute('data-scrolled', '');

	await page.evaluate(() => window.scrollTo(0, 500));

	await expect(header).toHaveAttribute('data-hidden', '');

	await expect
		.poll(() =>
			header.evaluate((el) => {
				const matrix = getComputedStyle(el).transform;
				return Number(matrix.split(',')[5]?.replace(')', '') ?? '0');
			})
		)
		.toBeGreaterThan(0);

	await page.setViewportSize({ width: 1440, height: 900 });
	await page.evaluate(() => window.scrollTo(0, 0));
	await page.evaluate(() => window.scrollTo(0, 500));
	await expect(header).toHaveAttribute('data-hidden', '');
	await expect
		.poll(() =>
			header.evaluate((el) => {
				const matrix = getComputedStyle(el).transform;
				return Number(matrix.split(',')[5]?.replace(')', '') ?? '0');
			})
		)
		.toBeLessThan(0);
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm run build && npx playwright test tests/e2e/navigation.spec.ts --project=chromium`
Expected: FAIL. The bar is still at the top on a phone, the meta has no `viewport-fit`, and the hidden transform is negative at both widths.

- [ ] **Step 3: Implement the dock and the flipped hide**

In `app/layout.tsx`, extend the viewport export:

```ts
export const viewport: Viewport = {
	colorScheme: 'light dark',
	viewportFit: 'cover',
};
```

In `components/site-header.tsx`, replace the `<header>` className with this exact string (only the position and hidden-transform parts change):

```
top group/top pointer-events-none fixed right-0 left-0 z-[60] flex justify-center px-4 top-4 [--hidden-y:-120%] max-[861px]:top-auto max-[861px]:bottom-[calc(10px_+_env(safe-area-inset-bottom))] max-[861px]:[--hidden-y:120%] [transition:transform_280ms_cubic-bezier(0.23,1,0.32,1),opacity_200ms_ease-out] data-[hidden]:[transform:translateY(var(--hidden-y))] data-[hidden]:opacity-0 max-[861px]:px-3 print:hidden
```

Do not touch the scroll listener, the pin, the focus guard, or the `matchMedia` close. Only position and the hidden vector change.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npm run build && npx playwright test tests/e2e/navigation.spec.ts --project=chromium`
Expected: PASS for all four new tests and the existing navigation suite.

- [ ] **Step 5: Commit**

```bash
git add app/layout.tsx components/site-header.tsx tests/e2e/navigation.spec.ts
git commit -m "feat: dock the nav island to the bottom on phones"
```

---

### Task 2: Replace the popover menu with the drawer

**Files:**
- Create: `components/ui/drawer.tsx` (generated)
- Modify: `components/site-header.tsx` (imports; the Popover block at lines 195-242)
- Delete: `components/ui/popover.tsx`
- Test: `tests/e2e/navigation.spec.ts`, `tests/e2e/theme.spec.ts`

**Interfaces:**
- Consumes: `open`, `setMenuOpen`, `onNavLinkClick` from Task 1's header, and the `barRef` / `menuButtonRef` refs that already exist.
- Produces: `Drawer`, `DrawerContent`, `DrawerTitle` from `@/components/ui/drawer`; a `nav#site-nav` inside the sheet; `data-slot="drawer-popup"` as the sheet element later tasks style.

- [ ] **Step 1: Install dependencies and confirm the drawer module exists**

Run:

```bash
npm ci
node -e "import('@base-ui/react/drawer').then(() => console.log('drawer ok')).catch((error) => { console.error(error.message); process.exit(1); })"
```

Expected: `drawer ok`. If it fails, STOP and report: the resolved `@base-ui/react` does not include Drawer and the dependency floor in `package.json` has to move.

- [ ] **Step 2: Generate the primitive**

Run: `npx --yes shadcn@4.23.1 add drawer`
Expected: creates `components/ui/drawer.tsx` and nothing else. Then:

```bash
git status --short
```

If `package.json` or the lockfile changed, STOP and report rather than committing them; the registry should need only `cn` and `@base-ui/react`, both already present.

- [ ] **Step 3: Point the primitive at the repo's `cn`**

In `components/ui/drawer.tsx`, change `import { cn } from "cn"` to `import { cn } from '@/lib/utils'`. Add a comment above the imports listing local edits:

```tsx
// Local edits to the generated base-nova drawer:
// - cn comes from @/lib/utils (the repo's createCn configuration).
// - The popup's top radius and easing, the swipe handle's size and colour, and
//   the overlay scrim are set in Task 3.
```

- [ ] **Step 4: Write the failing tests**

Replace the popover-specific assertions in `tests/e2e/navigation.spec.ts` with sheet equivalents. Keep the file's `test.use({ viewport: { width: 390, height: 844 } })`.

```ts
test('the trigger opens the sheet and Escape closes it', async ({ page }) => {
	await page.goto('/');
	const trigger = page.locator('button.menu-btn');
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	await expect(page.locator('#site-nav')).toHaveCount(0);

	await trigger.click();

	const nav = page.locator('#site-nav');
	await expect(nav).toBeVisible();
	await expect(trigger).toHaveAttribute('aria-expanded', 'true');
	await expect(trigger).toHaveAttribute('aria-controls', 'site-nav');

	await page.keyboard.press('Escape');

	await expect(page.locator('#site-nav')).toHaveCount(0);
	await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	await expect(trigger).toBeFocused();
});

test('a link click closes the sheet', async ({ page }) => {
	await page.goto('/');
	await page.locator('button.menu-btn').click();
	await page.locator('#site-nav').getByRole('link', { name: 'About' }).click();
	await expect(page.locator('#site-nav')).toHaveCount(0);
	await expect(page.locator('button.menu-btn')).toHaveAttribute('aria-expanded', 'false');
});

test('the sheet locks page scroll', async ({ page }) => {
	await page.goto('/');
	await page.locator('button.menu-btn').click();
	await page.mouse.move(195, 120);
	await page.mouse.wheel(0, 600);
	await page.waitForTimeout(150);
	expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('closing the sheet restores the previous scroll position', async ({ page }) => {
	await page.goto('/');
	const header = page.locator('header.top');

	// Prove the scroll effect attached before the big scrolls. WebKit can
	// hydrate late, and the handler's first run records the current scroll as
	// its baseline; warming it avoids a race that is not about the sheet.
	await page.evaluate(() => window.scrollTo(0, 20));
	await expect(header).toHaveAttribute('data-scrolled', '');

	await page.evaluate(() => window.scrollTo(0, 1400));
	await expect(header).toHaveAttribute('data-hidden', '');
	await page.evaluate(() => window.scrollTo(0, 1200));
	await expect(header).not.toHaveAttribute('data-hidden', '');

	const trigger = page.locator('button.menu-btn');
	await trigger.click();
	await page.keyboard.press('Escape');
	await expect
		.poll(() => page.evaluate(() => window.scrollY))
		.toBeGreaterThanOrEqual(1195);
	expect(await page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1205);
});

test('the sheet fits a short viewport and keeps every row reachable', async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 400 });
	await page.goto('/');
	await page.locator('button.menu-btn').click();

	const popup = page.locator('[data-slot="drawer-popup"]');
	const box = await popup.boundingBox();
	expect(box).not.toBeNull();
	if (!box) return;
	expect(box.height).toBeLessThanOrEqual(400);
	await expect(page.locator('#site-nav').getByRole('link', { name: 'Work' })).toBeVisible();
});
```

Also update `tests/e2e/theme.spec.ts:66-78`: it still opens the menu and reads the switch, but the sheet's popup is portaled; keep the `#site-nav` scope, drop both `animated` and `icons` consts because the sheet changes the icon wrapper's depth, and assert only the `aria-checked` transitions. Task 3 owns the glyph geometry.

- [ ] **Step 5: Run the tests to verify they fail**

Run: `npm run build && npx playwright test tests/e2e/navigation.spec.ts tests/e2e/theme.spec.ts --project=chromium`
Expected: FAIL. `#site-nav` does not exist, Escape does not close anything, and the page scrolls behind the popover.

- [ ] **Step 6: Implement the controlled drawer**

In `components/site-header.tsx`:

- Remove the `Popover`, `PopoverContent`, `PopoverTrigger` imports; add `Drawer`, `DrawerContent`, `DrawerTitle` from `@/components/ui/drawer`.
- Delete the `Popover` block at lines 195-242 and render, in its place:

```tsx
<Drawer open={open} onOpenChange={setMenuOpen}>
	<DrawerContent className="bg-paper">
		<DrawerTitle className="sr-only">Site</DrawerTitle>
		<nav id="site-nav" aria-label="Site" className="nav flex flex-col">
			{SITE.nav.map((item) => (
				<a
					key={item.href}
					href={item.href}
					onClick={onNavLinkClick}
					className="flex h-11 items-center rounded-secondary px-3.5 text-nav font-medium text-copy transition-colors duration-150 ease-out hover:bg-tint hover:text-ink"
				>
					{item.label}
				</a>
			))}
			<ThemeSwitch theme={theme} onToggle={toggle} />
		</nav>
	</DrawerContent>
</Drawer>
```

- Keep the hamburger `<Button>` exactly as it is, including `onClick` toggling `open`, `aria-label`, `aria-controls`, and `aria-expanded`. The drawer is controlled; do not use `Drawer.Trigger`.
- Add `aria-haspopup="dialog"` to the button. The popover trigger supplied it before and the sheet is a modal dialog.
- Toggle through the existing ref, `onClick={() => setMenuOpen(!openRef.current)}`, not the captured `open`, so two fast taps cannot both read the same state.
- Add `max-[861px]:z-40` to the `<header>` className in this task. The docked bar is at `z-60` and paints over the sheet's `z-50`; because the theme switch sits in the sheet's last row, the bar intercepts its clicks. This line is required for Task 2's gate. Task 3 must not add it again.
- Keep `menuButtonRef` on the button. Base UI returns focus to the element that had it when the popup opened, which is the button after a click.
- Keep the `matchMedia` close and the scroll listener untouched.
- Delete `components/ui/popover.tsx` (`git rm`); it has no other consumer.

- [ ] **Step 7: Run the tests to verify they pass**

Run: `npm run build && npx playwright test tests/e2e/navigation.spec.ts tests/e2e/theme.spec.ts --project=chromium`
Expected: PASS, including Escape focus return, link close, scroll lock, scroll restore, short viewport, and the theme switch inside the sheet.

- [ ] **Step 8: Commit**

```bash
git add components/ui/drawer.tsx components/site-header.tsx tests/e2e/navigation.spec.ts tests/e2e/theme.spec.ts
git rm components/ui/popover.tsx
git commit -m "feat: open the phone menu in a bottom drawer"
```

---

### Task 3: Apply the sheet's visual contract

**Files:**
- Modify: `components/ui/drawer.tsx` (overlay scrim)
- Modify: `components/site-header.tsx` (sheet geometry, handle, z-order)
- Modify: `DESIGN.md`
- Test: `tests/e2e/navigation.spec.ts`, `tests/e2e/layout.spec.ts`

**Interfaces:**
- Consumes: `data-slot="drawer-popup"` and `data-slot="drawer-overlay"` from Task 2.
- Produces: `data-slot="drawer-swipe-handle"`; the bar at `max-[861px]:z-40` so the sheet's z-50 covers it.

- [ ] **Step 1: Write the failing tests**

```ts
test('the sheet is paper with a 10px top radius and a hairline', async ({ page }) => {
	await page.goto('/');
	await page.locator('button.menu-btn').click();

	const styles = await page.locator('[data-slot="drawer-popup"]').evaluate((el) => {
		const computed = getComputedStyle(el);
		return {
			background: computed.backgroundColor,
			topLeft: computed.borderTopLeftRadius,
			bottomLeft: computed.borderBottomLeftRadius,
			topBorder: computed.borderTopWidth,
		};
	});
	const paper = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);

	expect(styles.background).toBe(paper);
	expect(styles.topLeft).toBe('10px');
	expect(styles.bottomLeft).toBe('0px');
	expect(styles.topBorder).toBe('1px');
});

test('the swipe handle is 36 by 4 in line-strong', async ({ page }) => {
	await page.goto('/');
	await page.locator('button.menu-btn').click();

	const handle = page.locator('[data-slot="drawer-swipe-handle"]');
	await expect(handle).toBeVisible();
	const bar = await handle.evaluate((el) => {
		const after = getComputedStyle(el, '::after');
		return {
			width: after.width,
			height: after.height,
			background: after.backgroundColor,
		};
	});
	expect(bar.width).toBe('36px');
	expect(bar.height).toBe('4px');
	expect(bar.background).not.toBe('rgba(0, 0, 0, 0)');
});

test('the scrim covers the docked bar', async ({ page }) => {
	await page.goto('/');
	await page.locator('button.menu-btn').click();

	const covered = await page.evaluate(() => {
		const bar = document.querySelector('.bar');
		if (!(bar instanceof Element)) throw new Error('bar missing');
		const rect = bar.getBoundingClientRect();
		const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
		return (
			hit?.closest('[data-slot="drawer-overlay"], [data-slot="drawer-popup"]') !== null
		);
	});

	expect(covered).toBe(true);
});

test('dragging the handle down dismisses the sheet', async ({ page }) => {
	await page.goto('/');
	await page.locator('button.menu-btn').click();

	const popup = page.locator('[data-slot="drawer-popup"]');
	await expect
		.poll(() => popup.evaluate((el) => getComputedStyle(el).transform))
		.toBe('matrix(1, 0, 0, 1, 0, 0)');

	const handle = page.locator('[data-slot="drawer-swipe-handle"]');
	const box = await handle.boundingBox();
	if (!box) throw new Error('the swipe handle is missing');

	// 170px clears Base UI's half-sheet threshold and stays inside a 390 by 844
	// viewport. A longer drag reaches past the window edge, which cancels the
	// pointer gesture in Firefox and snaps the sheet back.
	const x = box.x + box.width / 2;
	const y = box.y + box.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.mouse.move(x, y + 170, { steps: 10 });
	await page.mouse.up();

	await expect(page.locator('#site-nav')).toHaveCount(0);
});

test('reduced motion opens the sheet in one frame', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	await page.locator('button.menu-btn').click();
	const durations = await page
		.locator('[data-slot="drawer-popup"]')
		.evaluate((el) => getComputedStyle(el).transitionDuration);
	for (const part of durations.split(',')) {
		expect(Number.parseFloat(part)).toBeLessThan(0.001);
	}
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npm run build && npx playwright test tests/e2e/navigation.spec.ts --project=chromium -g "sheet is paper|swipe handle|scrim|reduced motion"`
Expected: FAIL. The popup is card-coloured with 12px corners, there is no handle, and the scrim is the default 10% black.

- [ ] **Step 3: Set the scrim and the z-order**

In `components/ui/drawer.tsx`, in `DrawerOverlay`, replace `bg-black/10` with `bg-[rgba(0,0,0,0.28)]` and remove `supports-backdrop-filter:backdrop-blur-xs`. Leave every other overlay utility, including the swipe-progress opacity and the ending-style duration.

Confirm `max-[861px]:z-40` is already on the `<header>` className from Task 2. Do not add it twice.

- [ ] **Step 4: Set the sheet geometry and handle**

In `components/site-header.tsx`, extend the `DrawerContent` className:

```
bg-paper data-[swipe-direction=down]:border-line-strong
```

In `components/ui/drawer.tsx`, change the popup's `data-[swipe-direction=down]:rounded-t-xl` to `data-[swipe-direction=down]:rounded-t-island`, and change the popup's `ease-[cubic-bezier(0.22,1,0.36,1)]` to `ease-[cubic-bezier(0.32,0.72,0,1)]` so the sheet and its overlay share the drawer curve the spec names. The radius change is a local edit on purpose: a call-site `rounded-t-island` would tie with the generated variant on specificity, and the winner would depend on Tailwind's output order. The generated `[--drawer-content-max-height:calc(100dvh-6rem)]` already caps the height at 96px less than the viewport, so no `max-h` override is needed.

Inside `DrawerContent`, before `DrawerTitle`, do not add a handle. Pass `showSwipeHandle` to the `Drawer` wrapper instead (`<Drawer open={open} onOpenChange={setMenuOpen} showSwipeHandle>`), and style the library's handle. In `components/ui/drawer.tsx`, in `DrawerSwipeHandle`, replace `group-data-[swipe-axis=y]/drawer-popup:after:w-24` with `group-data-[swipe-axis=y]/drawer-popup:after:w-9` and `after:bg-muted` with `after:bg-line-strong`.

Do not render a custom handle inside `DrawerContent`. The library starts pointer swipes only outside `[data-drawer-content]`; a handle inside the content is ignored for mouse drags, so a custom handle there would look grabbable and do nothing. `DrawerContent` already places `DrawerSwipeHandle` on the popup, outside the content, where both mouse and touch drags start.

Add `px-3 pt-1 pb-[calc(12px_+_env(safe-area-inset-bottom))]` to the `nav#site-nav` className so rows clear the home indicator and the sheet's edges.

Update the radii test in `tests/e2e/layout.spec.ts`. It currently measures `[data-slot="drawer-popup"]` and expects `12px, 12px, 0px, 0px`; the radius edit above makes the top corners 10px, so the expectation becomes `10px, 10px, 0px, 0px`. Do not revert it to `#site-nav`; the popup owns the geometry.

- [ ] **Step 5: Record the contract in `DESIGN.md`**

Add to the `components:` front matter, after `nav-link-active`:

```yaml
  menu-sheet:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.primary}"
    rounded: "{rounded.island}"
    padding: "8px 12px 12px"
```

Add one paragraph after the `nav-island` paragraph in "## Components":

> On phones the island docks to the bottom edge with the same fill, hairline, and blur, clearing the
> home indicator. The phone menu is a bottom sheet: paper fill, 10px top corners, a `line-strong`
> hairline on its top edge, a 36 by 4 handle, no shadow, and a black 28% scrim that covers the dock.

Add to "## Elevation & Depth", after the first sentence: "On phones the island is docked, and the
sheet is the one surface that covers it, separated by a flat scrim rather than a shadow."

- [ ] **Step 6: Run the tests and the design lint**

Run: `npm run build && npx playwright test tests/e2e/navigation.spec.ts tests/e2e/layout.spec.ts --project=chromium`
Expected: PASS.

Run: `npx designmd lint DESIGN.md`
Expected: `0 errors, 0 warnings`.

- [ ] **Step 7: Commit**

```bash
git add components/ui/drawer.tsx components/site-header.tsx DESIGN.md tests/e2e/navigation.spec.ts tests/e2e/layout.spec.ts
git commit -m "style: give the bottom sheet its paper, radius, handle, and scrim"
```

---

### Task 4: Update the docs, retire plan 001, run the gate

**Files:**
- Modify: `PORTING.md` (mobile menu section and the primitive list)
- Modify: `AGENTS.md` (tree row, navigation trap)
- Modify: `plans/README.md`, `plans/001-mobile-menu-entrance.md`
- Modify: `README.md` only if it names the UI primitives

**Interfaces:**
- Consumes: everything above.
- Produces: no code.

- [ ] **Step 1: Update `PORTING.md`**

In `### Mobile menu`, replace the description of a panel under the island with the sheet: the trigger still toggles the menu, but the menu is a bottom drawer with a scrim, a handle, focus trapping, scroll lock, Escape, and swipe-to-dismiss. In the port-decisions list that names the four shadcn primitives, replace `popover` with `drawer`.

- [ ] **Step 2: Update `AGENTS.md`**

In the tree table, add a row for `components/ui/drawer.tsx` (the generated Base UI drawer, locally edited for the scrim) and update the `popover` mention. In the traps, replace "The Popover is portaled" with "The drawer is portaled": it renders outside the header, Escape closes it and returns focus to the hamburger, a row click closes it, the page scroll is locked while open, and the island must not hide while it is open.

- [ ] **Step 3: Retire the superseded plan**

In `plans/001-mobile-menu-entrance.md`, set **Status** to `SUPERSEDED` and add one line under the header: "The popover this plan animates is replaced by the bottom drawer; see `docs/superpowers/specs/2026-11-29-mobile-dock-drawer.md`." In `plans/README.md`, set 001's status to `SUPERSEDED` and note that 002 and 003 still apply.

- [ ] **Step 4: Run the full gate**

Run: `npm run check`
Expected: `check: passed` (lint, build, typecheck, tokens, artifacts, chromium).

Run: `npm run test:browsers`
Expected: PASS in Firefox and WebKit.

- [ ] **Step 5: Commit**

```bash
git add PORTING.md AGENTS.md plans/README.md plans/001-mobile-menu-entrance.md
git commit -m "docs: record the mobile dock and drawer"
```

---

## Manual verification (after Task 4)

- On a real iPhone-sized viewport with a home indicator, confirm the bar sits above it and the sheet's last row clears it.
- Rotate to landscape and confirm the sheet never exceeds the viewport and scrolls internally.
- At 320px wide, open the sheet and confirm no horizontal overflow.
- Scroll far down, open and close the sheet, and confirm the page returns to the same place.
- Drag the handle down and confirm dismissal; scroll inside the sheet and confirm the page stays put.
- At 1440px confirm the bar is at the top, there is no hamburger, and the nav links behave as before.
