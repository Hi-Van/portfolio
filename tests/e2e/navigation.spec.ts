import { expect, type Page, test } from '@playwright/test';
import { settleFrames, tabTo, waitForHeaderHydration } from './helpers';

test.use({ viewport: { width: 390, height: 844 } });

async function openMenu(page: Page) {
	const trigger = page.locator('button.menu-btn');
	await trigger.click();
	await expect(page.locator('#site-nav')).toBeVisible();
	return trigger;
}

test.describe('navigation', () => {
	test('the trigger opens the sheet and Escape closes it', async ({
		page,
	}) => {
		await page.goto('/');

		const trigger = page.locator('button.menu-btn');
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await expect(page.locator('#site-nav')).toHaveCount(0);

		await trigger.click();

		const nav = page.locator('#site-nav');
		await expect(nav).toBeVisible();
		await expect(trigger).toHaveAttribute('aria-expanded', 'true');
		await expect(trigger).toHaveAttribute('aria-controls', 'site-nav');
		await expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');

		await page.keyboard.press('Escape');

		await expect(page.locator('#site-nav')).toHaveCount(0);
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
		await expect(trigger).toBeFocused();
	});

	test('a link click closes the sheet', async ({ page }) => {
		await page.goto('/');
		await page.locator('button.menu-btn').click();
		await page
			.locator('#site-nav')
			.getByRole('link', { name: 'About' })
			.click();
		await expect(page.locator('#site-nav')).toHaveCount(0);
		await expect(page.locator('button.menu-btn')).toHaveAttribute(
			'aria-expanded',
			'false'
		);
	});

	test('the sheet locks page scroll', async ({ page }) => {
		await page.goto('/');
		await page.locator('button.menu-btn').click();
		await page.mouse.move(195, 120);
		await page.mouse.wheel(0, 600);
		await page.waitForTimeout(150);
		expect(await page.evaluate(() => window.scrollY)).toBe(0);
	});

	test('closing the sheet restores the previous scroll position', async ({
		page,
	}) => {
		await page.goto('/');
		const header = page.locator('header.top');

		// Warm the scroll listener. The mount effect attaches after load, and a
		// first scroll that lands before it becomes the baseline instead of a
		// hide, which is the race WebKit loses.
		await page.evaluate(() => window.scrollTo(0, 20));
		await expect(header).toHaveAttribute('data-scrolled', '');

		await page.evaluate(() => window.scrollTo(0, 1400));
		await expect(header).toHaveAttribute('data-hidden', '');
		await page.evaluate(() => window.scrollTo(0, 1200));
		const trigger = page.locator('button.menu-btn');
		await expect(header).not.toHaveAttribute('data-hidden', '');
		await trigger.click();
		await page.keyboard.press('Escape');
		await expect
			.poll(() => page.evaluate(() => window.scrollY))
			.toBeGreaterThanOrEqual(1195);
		expect(await page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(
			1205
		);
	});

	test('the sheet fits a short viewport and keeps every row reachable', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 390, height: 400 });
		await page.goto('/');
		await page.locator('button.menu-btn').click();

		const popup = page.locator('[data-slot="drawer-popup"]');
		const box = await popup.boundingBox();
		expect(box).not.toBeNull();
		if (!box) return;
		expect(box.height).toBeLessThanOrEqual(400);
		await expect(
			page.locator('#site-nav').getByRole('link', { name: 'Work' })
		).toBeVisible();
	});

	test('the switch box is 50 by 44', async ({ page }) => {
		await page.goto('/');
		await openMenu(page);

		const control = page.locator('#site-nav [data-slot="switch"]');
		const box = await control.boundingBox();

		expect(box).not.toBeNull();
		if (!box) return;

		expect(Math.round(box.width)).toBe(50);
		expect(Math.round(box.height)).toBe(44);
	});

	test('the island gains a scrolled shadow above 8px', async ({ page }) => {
		await page.goto('/');

		const header = page.locator('header.top');
		const bar = page.locator('.bar');
		await expect(header).not.toHaveAttribute('data-scrolled', '');

		const before = await bar.evaluate(
			(el) => getComputedStyle(el).boxShadow
		);

		await page.evaluate(() => window.scrollTo(0, 20));
		await expect(header).toHaveAttribute('data-scrolled', '');

		await expect
			.poll(() => bar.evaluate((el) => getComputedStyle(el).boxShadow))
			.not.toBe(before);
	});

	test('the island hides scrolling down and returns scrolling up', async ({
		page,
	}) => {
		await page.goto('/');
		await waitForHeaderHydration(page);

		const header = page.locator('header.top');
		await expect(header).not.toHaveAttribute('data-hidden', '');

		await page.evaluate(() => window.scrollTo(0, 400));
		await expect(header).toHaveAttribute('data-hidden', '');

		await page.evaluate(() => window.scrollTo(0, 300));
		await expect(header).not.toHaveAttribute('data-hidden', '');
	});

	test('the island stays up for a scroll shorter than the hide floor', async ({
		page,
	}) => {
		await page.goto('/');
		await waitForHeaderHydration(page);
		const header = page.locator('header.top');
		await page.evaluate(() => window.scrollTo(0, 20));
		await expect(header).toHaveAttribute('data-scrolled', '');
		await page.evaluate(() => window.scrollTo(0, 100));
		await settleFrames(page);
		await expect(header).not.toHaveAttribute('data-hidden', '');
	});

	test('a three pixel scroll does not hide the island', async ({ page }) => {
		await page.goto('/');
		await waitForHeaderHydration(page);
		const header = page.locator('header.top');
		await page.evaluate(() => window.scrollTo(0, 400));
		await expect(header).toHaveAttribute('data-hidden', '');
		await page.evaluate(() => window.scrollTo(0, 200));
		await expect(header).not.toHaveAttribute('data-hidden', '');
		await page.evaluate(() => window.scrollTo(0, 203));
		await settleFrames(page);
		await expect(header).not.toHaveAttribute('data-hidden', '');
	});

	test('the island never hides while the menu is open', async ({ page }) => {
		await page.goto('/');
		await waitForHeaderHydration(page);
		await openMenu(page);

		const header = page.locator('header.top');
		await page.evaluate(() => window.scrollTo(0, 500));

		await expect(header).not.toHaveAttribute('data-hidden', '');
	});

	test('a nav click pins the island for a second', async ({ page }) => {
		await page.goto('/');
		await waitForHeaderHydration(page);
		await openMenu(page);

		const header = page.locator('header.top');

		await page
			.locator('#site-nav')
			.getByRole('link', { name: 'Stack' })
			.click();
		await page.evaluate(() => window.scrollTo(0, 2400));

		await expect(header).not.toHaveAttribute('data-hidden', '');

		// The pin must not hold the shadow back: the page has moved, so the
		// island reads as lifted even while it stays visible.
		await expect(header).toHaveAttribute('data-scrolled', '');
	});

	test('keyboard focus inside the island brings it back', async ({
		page,
	}) => {
		await page.goto('/');

		const header = page.locator('header.top');

		// Let the mount effect attach its scroll listener before the big
		// scroll: only the handler sets data-scrolled.
		await page.evaluate(() => window.scrollTo(0, 20));
		await expect(header).toHaveAttribute('data-scrolled', '');

		await page.evaluate(() => window.scrollTo(0, 400));
		await expect(header).toHaveAttribute('data-hidden', '');

		// Tab, not .focus(): only a keyboard-reached target matches
		// :focus-visible, which is what the guard keys on.
		await tabTo(page, 'a.brand');

		await expect(header).not.toHaveAttribute('data-hidden', '');
	});

	test('the island stays visible when keyboard focus is inside and the page scrolls', async ({
		page,
	}) => {
		await page.goto('/');
		const header = page.locator('header.top');
		await tabTo(page, 'a.brand');
		await page.evaluate(() => window.scrollTo(0, 500));

		await expect(header).toHaveAttribute('data-scrolled', '');
		await expect(header).not.toHaveAttribute('data-hidden', '');
		await expect(page.locator('a.brand')).toBeFocused();
	});

	test('a pointer nav click does not keep the island up on later scrolls', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/');

		await page
			.locator('.bar nav')
			.getByRole('link', { name: 'Work' })
			.click();

		// Let the one second pin after the nav click expire.
		await page.waitForTimeout(1100);
		await page.evaluate(() => window.scrollTo(0, window.scrollY + 600));

		await expect(page.locator('header.top')).toHaveAttribute(
			'data-hidden',
			''
		);
	});

	test('the menu closes when the viewport reaches the desktop layout', async ({
		page,
	}) => {
		await page.goto('/');
		const trigger = await openMenu(page);
		await page.setViewportSize({ width: 1440, height: 900 });
		await expect(page.locator('#site-nav')).toHaveCount(0);
		await expect(trigger).toHaveAttribute('aria-expanded', 'false');
	});

	test('aria-controls only names an element that exists', async ({
		page,
	}) => {
		await page.goto('/');
		const trigger = page.locator('button.menu-btn');
		await expect(trigger).not.toHaveAttribute('aria-controls');
		await trigger.click();
		await expect(trigger).toHaveAttribute('aria-controls', 'site-nav');

		// The trigger is under the modal sheet and its scrim, so Escape is the
		// reachable close path; the assertion is still that aria-controls only
		// names an element that exists.
		await page.keyboard.press('Escape');
		await expect(page.locator('#site-nav')).toHaveCount(0);
		await expect(trigger).not.toHaveAttribute('aria-controls');
	});

	test('the desktop nav links use the 15px nav size', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/');
		const size = await page
			.locator('.bar nav a')
			.first()
			.evaluate((el) => getComputedStyle(el).fontSize);
		expect(size).toBe('15px');
	});
});

test('the bar docks to the bottom on a phone and stays at the top on desktop', async ({
	page,
}) => {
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
	const content = await page
		.locator('meta[name="viewport"]')
		.getAttribute('content');
	expect(content).toContain('viewport-fit=cover');
});

test('the docked bar fits 320px without horizontal overflow', async ({
	page,
}) => {
	await page.setViewportSize({ width: 320, height: 700 });
	await page.goto('/');
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth)
	).toBeLessThanOrEqual(320);
});

test('the bar hides downward on a phone and upward on desktop', async ({
	page,
}) => {
	await page.goto('/');
	const header = page.locator('header.top');

	// Warm the scroll listener so the effect is known to be attached; WebKit can
	// otherwise treat the first scroll as the baseline.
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

test('the sheet is paper with a hairline', async ({ page }) => {
	await page.goto('/');
	await page.locator('button.menu-btn').click();

	const styles = await page
		.locator('[data-slot="drawer-popup"]')
		.evaluate((el) => {
			const computed = getComputedStyle(el);
			return {
				background: computed.backgroundColor,
				topBorder: computed.borderTopWidth,
			};
		});
	const paper = await page.evaluate(
		() => getComputedStyle(document.body).backgroundColor
	);

	expect(styles.background).toBe(paper);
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

	// The sheet starts translated below the viewport, where the hit test lands
	// on the drawer viewport rather than the sheet. Measure once it has settled.
	const popup = page.locator('[data-slot="drawer-popup"]');
	await expect
		.poll(() => popup.evaluate((el) => getComputedStyle(el).transform))
		.toBe('matrix(1, 0, 0, 1, 0, 0)');

	const covered = await page.evaluate(() => {
		const bar = document.querySelector('.bar');
		if (!(bar instanceof Element)) throw new Error('bar missing');
		const rect = bar.getBoundingClientRect();
		const hit = document.elementFromPoint(
			rect.left + rect.width / 2,
			rect.top + rect.height / 2
		);
		return (
			hit?.closest(
				'[data-slot="drawer-overlay"], [data-slot="drawer-popup"]'
			) !== null
		);
	});

	expect(covered).toBe(true);
});

test('dragging the handle down dismisses the sheet', async ({ page }) => {
	await page.goto('/');
	await page.locator('button.menu-btn').click();

	// Let the 450ms entry settle; grabbing the handle mid-entry is flaky.
	const popup = page.locator('[data-slot="drawer-popup"]');
	await expect
		.poll(() => popup.evaluate((el) => getComputedStyle(el).transform))
		.toBe('matrix(1, 0, 0, 1, 0, 0)');

	const handle = page.locator('[data-slot="drawer-swipe-handle"]');
	const box = await handle.boundingBox();
	if (!box) throw new Error('the swipe handle is missing');

	// 170px keeps the release inside the viewport. A longer drag crosses the
	// bottom edge, where Firefox cancels the pointer gesture and the sheet
	// snaps back, so do not widen this.
	const centreX = box.x + box.width / 2;
	const centreY = box.y + box.height / 2;
	await page.mouse.move(centreX, centreY);
	await page.mouse.down();
	await page.mouse.move(centreX, centreY + 170, { steps: 10 });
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
