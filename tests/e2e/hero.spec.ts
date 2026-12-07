import { expect, test } from '@playwright/test';

const DECK =
	"Human visualizing 1&0 for other humans. Right now I'm a software engineer on the growth team at Atlassian.";

function figureValue(figure: string): number {
	const cleaned = figure.replace(/[$,%]/g, '');
	const last = cleaned.at(-1)?.toLowerCase();
	if (last === 'k') {
		return Number(cleaned.slice(0, -1)) * 1_000;
	}
	if (last === 'm') {
		return Number(cleaned.slice(0, -1)) * 1_000_000;
	}
	return Number(cleaned);
}

test.describe('hero', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/');
	});

	test('renders the name with the three initial marks', async ({ page }) => {
		await expect(page.locator('#hero-title')).toHaveText(
			'Vanouphon Sirisouk.'
		);

		const marks = page.locator('#hero-title .hero__mark');
		await expect(marks).toHaveCount(3);
		await expect(marks).toHaveText(['Van', 'S', '.']);
	});

	test('renders the deck with the code chip and the bold employer', async ({
		page,
	}) => {
		await expect(page.locator('.hero__deck')).toHaveText(DECK);
		await expect(page.locator('.hero__deck code')).toHaveText('1&0');
		await expect(page.locator('.hero__deck b')).toHaveText('Atlassian');
	});

	test('renders the Elsewhere group and the work action', async ({
		page,
	}) => {
		const group = page.getByRole('group', { name: 'Elsewhere' });
		await expect(group).toHaveCount(1);

		const links = group.getByRole('link');
		await expect(links).toHaveCount(3);

		await expect(
			group.getByRole('link', { name: 'GitHub' })
		).toHaveAttribute('href', 'https://github.com/Hi-Van');
		await expect(
			group.getByRole('link', { name: 'GitHub' })
		).toHaveAttribute('rel', 'me');
		await expect(
			group.getByRole('link', { name: 'LinkedIn' })
		).toHaveAttribute('href', 'https://www.linkedin.com/in/van-s/');
		await expect(
			group.getByRole('link', { name: 'LinkedIn' })
		).toHaveAttribute('rel', 'me');
		await expect(
			group.getByRole('link', { name: 'Email' })
		).toHaveAttribute('href', 'mailto:contact@vansiriso.uk');

		const action = page.getByRole('link', { name: 'See the work' });
		await expect(action).toHaveAttribute('href', '#work');
		await expect(action.locator('img')).toHaveCount(1);
	});

	test('renders the New York eyebrow and the clock nodes', async ({
		page,
	}) => {
		const eyebrow = page.locator('.eyebrow');
		await expect(eyebrow).toHaveCount(1);
		await expect(eyebrow).toContainText('New York');
		await expect(eyebrow.locator('time[data-clock]')).toHaveCount(1);
		await expect(eyebrow.locator('[data-clock-weekday]')).toHaveCount(1);
		await expect(eyebrow.locator('[data-clock-date]')).toHaveCount(1);
		await expect(eyebrow.locator('[data-clock-time]')).toHaveCount(1);
	});

	test('renders the proof band with three figures', async ({ page }) => {
		await expect(
			page.locator('.proof .label', {
				hasText: 'Cooler parts of my experience',
			})
		).toHaveCount(1);

		const cells = page.locator('.band .band__cell');
		await expect(cells).toHaveCount(3);
		await expect(cells.locator('.band__num')).toHaveText([
			'832,000',
			'28.1%',
			'450,000',
		]);
		await expect(cells.locator('.band__unit')).toHaveText([
			'page views added',
			'higher D1 to D6 retention',
			'records per second',
		]);
		await expect(cells.locator('.band__say')).toHaveText([
			"I built the logged-in hero and landing page for our Team '26 Rovo tour. It's 3% of Atlassian.com traffic now.",
			'JIRA Service Management used to be hard-coded React. I moved it onto a drag-and-drop authoring platform and sign-ups went up 10%.',
			'At Walmart, event-driven pipelines file clothing layouts on their own, at 450,000 records a second.',
		]);
	});

	test('applies the hero type scale and the band figure colour', async ({
		page,
	}) => {
		// The default 720px height triggers the short-height compaction, so
		// read the poster scale at a taller viewport.
		await page.setViewportSize({ width: 1280, height: 900 });

		const scale = await page.evaluate(() => {
			const heading = document.querySelector('#hero-title');
			const deck = document.querySelector('.hero__deck');
			const actions = document.querySelector('.hero__actions');
			const figure = document.querySelector('.band__num');

			if (!heading || !deck || !actions || !figure) {
				return null;
			}

			const probe = document.createElement('span');
			probe.style.color = 'var(--data)';
			document.body.appendChild(probe);
			const dataColor = getComputedStyle(probe).color;
			probe.remove();

			const headingStyle = getComputedStyle(heading);
			const deckStyle = getComputedStyle(deck);
			const actionStyle = getComputedStyle(actions);
			const figureStyle = getComputedStyle(figure);

			return {
				display: Number.parseFloat(headingStyle.fontSize),
				displayLine: Number.parseFloat(headingStyle.lineHeight),
				deck: Number.parseFloat(deckStyle.fontSize),
				deckLine: Number.parseFloat(deckStyle.lineHeight),
				deckMax: deckStyle.maxWidth,
				gapRow: Number.parseFloat(actionStyle.rowGap),
				gapColumn: Number.parseFloat(actionStyle.columnGap),
				figure: Number.parseFloat(figureStyle.fontSize),
				figureColor: figureStyle.color,
				dataColor,
			};
		});

		expect(scale).not.toBeNull();
		if (!scale) {
			return;
		}

		expect(scale.display).toBeCloseTo(90.88, 0);
		expect(scale.displayLine / scale.display).toBeCloseTo(1.06, 2);
		expect(scale.deck).toBe(19);
		expect(scale.deckLine / scale.deck).toBeCloseTo(1.56, 2);
		expect(scale.deckMax).not.toBe('none');
		expect(scale.gapRow).toBe(12);
		expect(scale.gapColumn).toBe(14);
		expect(scale.figure).toBe(40);
		expect(scale.figureColor).toBe(scale.dataColor);
	});

	test('closes the fold with the city frieze and the level strip', async ({
		page,
	}) => {
		const city = page.locator('.city');
		await expect(city).toHaveCount(1);
		await expect(city).toHaveAttribute(
			'aria-label',
			'A pixel city timeline, 2021 to now'
		);
		await expect(city.locator('svg[aria-hidden="true"]')).toHaveCount(2);
		await expect(page.locator('.city__meta')).toContainText(
			'Level 01 · New York'
		);
		await expect(page.locator('.city__meta')).toContainText('2021');
		await expect(page.locator('.city__meta')).toContainText('now');
	});

	test('fits the fold in a 1000 by 670 viewport', async ({ page }) => {
		await page.setViewportSize({ width: 1000, height: 670 });
		const box = await page.locator('.hero').boundingBox();
		expect(box).not.toBeNull();
		if (!box) return;
		expect(box.y + box.height).toBeLessThanOrEqual(671);

		// The fixed island sits over the top of the page, so the compacted fold
		// still has to keep the badge below it.
		const eyebrow = await page.locator('.eyebrow').boundingBox();
		const bar = await page.locator('header.top .bar').boundingBox();
		expect(eyebrow && bar).toBeTruthy();
		if (!eyebrow || !bar) return;
		expect(eyebrow.y).toBeGreaterThanOrEqual(bar.y + bar.height + 8);

		expect(
			await page.evaluate(() => document.documentElement.scrollWidth)
		).toBeLessThanOrEqual(1000);
	});

	test('starts the proof band after the fold', async ({ page }) => {
		const hero = await page.locator('.hero').boundingBox();
		const proof = await page.locator('.proof').boundingBox();
		expect(hero && proof).toBeTruthy();
		if (!hero || !proof) return;
		expect(proof.y).toBeGreaterThanOrEqual(hero.y + hero.height - 1);
	});

	test('clears the phone dock with the meta strip above the city', async ({
		page,
	}) => {
		// The frieze rises 8px over 500ms, a third of a second after paint; the
		// box is only at its resting place once that entrance has finished.
		await page.locator('.city').evaluate(async (element) => {
			await Promise.all(
				element.getAnimations().map((animation) => animation.finished)
			);
		});

		for (const [width, height] of [
			[390, 844],
			[375, 667],
			[360, 640],
		]) {
			await page.setViewportSize({ width, height });
			const city = await page.locator('.city').boundingBox();
			const art = await page.locator('.city svg:visible').boundingBox();
			const bar = await page.locator('header.top .bar').boundingBox();
			const meta = await page.locator('.city__meta').boundingBox();
			expect(city && art && bar && meta, `${width}`).toBeTruthy();
			if (!city || !art || !bar || !meta) continue;
			expect(
				city.y + city.height,
				`${width} city foot`
			).toBeLessThanOrEqual(bar.y + 1);
			expect(meta.y, `${width} meta above art`).toBeLessThan(art.y);
		}
	});

	test('compacts the short phone fold as far as the content allows', async ({
		page,
	}) => {
		// 320x568 is the one size the fold cannot reach: the badge, name, deck
		// and two-row actions already need 499px, so the meta and a 150px art
		// put the city's foot at 583 under a bar at 502. The short-phone step
		// still pulls the fold from 734 to 649 and keeps the strip above the
		// art; this pins both, so the step cannot silently regress.
		await page.setViewportSize({ width: 320, height: 568 });

		const state = await page.evaluate(() => {
			const hero = document.querySelector('.hero');
			const meta = document.querySelector('.city__meta');
			const heading = document.querySelector('#hero-title');
			const deck = document.querySelector('.hero__deck');
			const art = Array.from(
				document.querySelectorAll('.city__art')
			).find((element) => getComputedStyle(element).display !== 'none');

			if (!hero || !meta || !heading || !deck || !art) return null;

			return {
				hero: Math.round(hero.getBoundingClientRect().height),
				title: getComputedStyle(heading).fontSize,
				deck: getComputedStyle(deck).fontSize,
				art: Math.round(art.getBoundingClientRect().height),
				metaY: meta.getBoundingClientRect().top,
				artY: art.getBoundingClientRect().top,
			};
		});

		expect(state).not.toBeNull();
		if (!state) return;
		expect(state.title).toBe('40px');
		expect(state.deck).toBe('16px');
		expect(state.art).toBe(150);
		expect(state.hero).toBeLessThanOrEqual(650);
		expect(state.metaY, 'meta above art').toBeLessThan(state.artY);
	});

	test('holds the 320 name inside the gutter at normal height', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 320, height: 844 });

		const state = await page.evaluate(() => {
			const heading = document.querySelector('#hero-title');

			if (!(heading instanceof HTMLElement)) return null;

			return {
				fontSize: getComputedStyle(heading).fontSize,
				scrollWidth: heading.scrollWidth,
				clientWidth: heading.clientWidth,
				rootScroll: document.documentElement.scrollWidth,
				rootClient: document.documentElement.clientWidth,
			};
		});

		expect(state).not.toBeNull();
		if (!state) return;
		expect(state.fontSize).toBe('52px');
		expect(state.scrollWidth).toBeLessThanOrEqual(state.clientWidth);
		expect(state.rootScroll).toBeLessThanOrEqual(state.rootClient);
	});

	test('keeps every story mark inside the visible art', async ({ page }) => {
		// The wide art is 1920 by 300, so `slice` crops its top whenever the
		// width-driven scale exceeds the box height. The box height keeps the
		// width's height above 520, so no size may lose the story: 320 and 520
		// take the narrow art, the rest the wide one, including the wide and
		// short-wide sizes that used to cut the pennant.
		for (const [width, height] of [
			[320, 844],
			[520, 844],
			[1440, 900],
			[1920, 900],
			[2560, 1440],
			[1536, 700],
		]) {
			await page.setViewportSize({ width, height });
			await expect(
				page.locator('.city svg:visible'),
				`${width}x${height}`
			).toHaveCount(1);

			const art = await page.locator('.city svg:visible').boundingBox();
			expect(art, `${width}x${height} art`).not.toBeNull();
			if (!art) continue;

			for (const nod of ['figure', 'pennant', 'pipe', 'coins']) {
				const box = await page
					.locator(`.city svg:visible [data-nod="${nod}"]`)
					.boundingBox();
				expect(box, `${width}x${height} ${nod}`).not.toBeNull();
				if (!box) continue;
				expect(
					box.x,
					`${width}x${height} ${nod} left`
				).toBeGreaterThanOrEqual(art.x - 0.5);
				expect(
					box.x + box.width,
					`${width}x${height} ${nod} right`
				).toBeLessThanOrEqual(art.x + art.width + 0.5);
				expect(
					box.y,
					`${width}x${height} ${nod} top`
				).toBeGreaterThanOrEqual(art.y - 0.5);
				expect(
					box.y + box.height,
					`${width}x${height} ${nod} bottom`
				).toBeLessThanOrEqual(art.y + art.height + 0.5);
			}
		}
	});

	test('keeps the island at the top and the strip below the art at 861', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 861, height: 900 });

		const hero = await page
			.locator('.hero')
			.evaluate((element) => getComputedStyle(element).paddingBottom);
		const bar = await page.locator('header.top .bar').boundingBox();
		const art = await page.locator('.city svg:visible').boundingBox();
		const meta = await page.locator('.city__meta').boundingBox();
		const innerHeight = await page.evaluate(() => window.innerHeight);

		expect(hero).toBe('0px');
		expect(bar).not.toBeNull();
		if (!bar) return;
		expect(Math.round(bar.y), 'the island stays at the top').toBe(16);
		expect(
			innerHeight - (bar.y + bar.height),
			'the island is not docked'
		).toBeGreaterThan(100);
		expect(art && meta).toBeTruthy();
		if (!art || !meta) return;
		expect(meta.y, 'the strip sits below the art').toBeGreaterThanOrEqual(
			art.y + art.height - 1
		);
	});

	test('caps the compact name and the compact art at 1440 by 700', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1440, height: 700 });

		const state = await page.evaluate(() => {
			const heading = document.querySelector('#hero-title');
			const art = Array.from(
				document.querySelectorAll('.city__art')
			).find((element) => getComputedStyle(element).display !== 'none');

			if (!heading || !art) return null;

			return {
				title: getComputedStyle(heading).fontSize,
				art: getComputedStyle(art).height,
			};
		});

		expect(state).not.toBeNull();
		if (!state) return;
		expect(state.title).toBe('84px');
		// max(200px, 1440 * 300 / 1920) = max(200px, 225px)
		expect(state.art).toBe('225px');
	});
});

test('proof figures also appear in the work rows', async ({ page }) => {
	await page.goto('/');
	const band = await page.locator('.band__num').allTextContents();
	const work = await page.locator('#work .item__metric b').allTextContents();
	const workValues = work.map(figureValue);

	expect(band).toHaveLength(3);

	for (const figure of band) {
		const value = figureValue(figure);

		expect(
			Number.isFinite(value),
			`band figure ${figure} does not parse to a finite number`
		).toBe(true);
		expect(
			workValues,
			`work rows are missing the band figure ${figure}`
		).toContain(value);
	}
});

test.describe('clock', () => {
	test('reads New York time and ticks every 15 seconds', async ({ page }) => {
		await page.clock.install({ time: new Date('2026-01-15T15:00:55Z') });
		await page.goto('/');

		const clock = page.locator('time[data-clock]');
		await expect(clock).toHaveCount(1);
		await expect(page.locator('[data-clock-weekday]')).toHaveText(
			'Thursday, '
		);
		await expect(page.locator('[data-clock-date]')).toHaveText(
			'January 15, 2026'
		);
		await expect(page.locator('[data-clock-time]')).toHaveText(
			'10:00 AM EST'
		);
		await expect(clock).toHaveAttribute(
			'datetime',
			/^2026-01-15T15:00:\d{2}\.\d{3}Z$/
		);

		await page.clock.fastForward(15_000);

		await expect(page.locator('[data-clock-time]')).toHaveText(
			'10:01 AM EST'
		);
		await expect(clock).toHaveAttribute(
			'datetime',
			/^2026-01-15T15:01:\d{2}\.\d{3}Z$/
		);
	});

	test('reads the previous New York day in summer time', async ({ page }) => {
		await page.clock.install({ time: new Date('2026-07-15T03:30:00Z') });
		await page.goto('/');
		await expect(page.locator('[data-clock-weekday]')).toHaveText(
			'Tuesday, '
		);
		await expect(page.locator('[data-clock-date]')).toHaveText(
			'July 14, 2026'
		);
		await expect(page.locator('[data-clock-time]')).toHaveText(
			'11:30 PM EDT'
		);
	});
});

test.describe('clock without JavaScript', () => {
	test.use({ javaScriptEnabled: false });

	test('renders a New York reading at build time', async ({ page }) => {
		await page.goto('/');

		await expect(page.locator('#hero-title')).toHaveText(
			'Vanouphon Sirisouk.'
		);
		const value = await page
			.locator('time[data-clock]')
			.getAttribute('datetime');
		expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
	});
});
