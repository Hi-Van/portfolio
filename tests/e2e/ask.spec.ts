import { expect, type Page, type Route, test } from '@playwright/test';
import {
	ANSWER_TEXT,
	type AskFixture,
	answerFixture,
	boldFitFixture,
	fitFixture,
	longAnswerFixture,
	wideAnswerFixture,
	xssFixture,
} from './ask-fixtures';
import { ORIGIN, settleFrames } from './helpers';

const CORS = {
	'access-control-allow-origin': '*',
	'access-control-allow-methods': 'POST, OPTIONS',
	'access-control-allow-headers': 'content-type',
};

type AskCall = {
	method: string;
	pathname: string;
	body: unknown;
	raw: string | null;
};

type AskHandler = (route: Route, call: number) => Promise<void> | void;

async function openAsk(page: Page, width = 1440, height = 900) {
	await page.setViewportSize({ width, height });
	await page.goto('/ask/');
}

function respondWith(route: Route, status: number, body: unknown) {
	return route.fulfill({
		status,
		headers: { ...CORS, 'content-type': 'application/json' },
		body: JSON.stringify(body),
	});
}

async function interceptAsk(page: Page, handler: AskHandler) {
	const calls: AskCall[] = [];

	await page.route('**/ask', async (route) => {
		const request = route.request();

		if (request.method() === 'OPTIONS') {
			await route.fulfill({ status: 204, headers: CORS });
			return;
		}

		calls.push({
			method: request.method(),
			pathname: new URL(request.url()).pathname,
			body: request.postDataJSON(),
			raw: request.postData(),
		});

		await handler(route, calls.length);
	});

	return calls;
}

async function submitQuestion(page: Page, question: string) {
	const input = page.getByLabel('Ask a question');
	await input.fill(question);
	await input.press('Enter');
}

/** Open the page, send one question, and wait for the fit card to land. */
async function openFit(page: Page, fixture: AskFixture = fitFixture) {
	const calls = await interceptAsk(page, (route) =>
		respondWith(route, 200, fixture)
	);

	await openAsk(page);
	await submitQuestion(page, 'Does this posting fit?');
	await expect(page.locator('.fit')).toBeVisible();

	return calls;
}

/** The computed colour a design token resolves to, read via a throwaway node. */
async function tokenColour(page: Page, token: string): Promise<string> {
	return page.evaluate((name) => {
		const probe = document.createElement('span');
		probe.style.color = `var(${name})`;
		document.body.append(probe);
		const value = getComputedStyle(probe).color;
		probe.remove();
		return value;
	}, token);
}

/** The computed `color` of the first element matching a selector. */
async function colourOf(page: Page, selector: string): Promise<string> {
	return page
		.locator(selector)
		.first()
		.evaluate((element) => getComputedStyle(element).color);
}

test.describe('route', () => {
	test('the title, the intro, and an empty transcript', async ({ page }) => {
		await openAsk(page);

		await expect(page).toHaveTitle('Ask · Vanouphon Sirisouk');
		await expect(
			page.getByText('Ask me about the roles, the numbers, or the stack.')
		).toBeVisible();
		await expect(
			page.getByText(
				'You can also paste a job posting and I will mark it against the site, line by line.'
			)
		).toBeVisible();

		// Start empty: no example question, no example card, no seeded time.
		await expect(page.locator('.msg--you')).toHaveCount(0);
		await expect(page.locator('.fit')).toHaveCount(0);
		await expect(page.getByText('example')).toHaveCount(0);
		await expect(page.locator('.msg--bot .msg__time')).toHaveCount(0);
	});

	test('the log is a polite conversation log', async ({ page }) => {
		await openAsk(page);

		const log = page.getByRole('log', { name: 'Conversation' });
		await expect(log).toBeVisible();
		await expect(log).toHaveAttribute('aria-live', 'polite');
	});

	test('the composer label names the input, and the input takes focus', async ({
		page,
	}) => {
		await openAsk(page);

		const input = page.getByLabel('Ask a question');
		await expect(input).toBeVisible();
		await expect(input).toBeFocused();
		await expect(input).toHaveAttribute('id', 'q');
		await expect(input).toHaveAttribute('name', 'q');
		await expect(input).toHaveAttribute('enterkeyhint', 'send');
	});
});

test.describe('header entry', () => {
	test('the desktop link sits after the site nav', async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/');

		const link = page.getByRole('link', { name: 'Ask my agent' });
		await expect(link).toBeVisible();
		await expect(link).toHaveAttribute('href', '/ask/');
	});

	test('the phone entry lives in the drawer', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 900 });
		await page.goto('/');

		await expect(
			page.locator('.bar').getByRole('link', { name: 'Ask my agent' })
		).not.toBeVisible();

		await page.locator('button.menu-btn').click();
		const drawer = page.locator('#site-nav');
		await expect(drawer).toBeVisible();

		const link = drawer.getByRole('link', { name: 'Ask my agent' });
		await expect(link).toBeVisible();
		await expect(link).toHaveAttribute('href', '/ask/');
	});

	test('the ask page links back to the site', async ({ page }) => {
		await openAsk(page);

		const link = page.getByRole('link', { name: 'Back to the site' });
		await expect(link).toBeVisible();
		await expect(link).toHaveAttribute('href', '/');
	});

	test('the bar stays at the top and the composer sits above the bottom edge', async ({
		page,
	}) => {
		await openAsk(page, 390);

		await expect(page.locator('header.top')).toHaveAttribute(
			'data-ask',
			''
		);

		const header = await page.locator('header.top').boundingBox();
		expect(header).not.toBeNull();
		if (!header) return;

		expect(Math.round(header.y)).toBe(16);

		const dock = await page.locator('.dock').boundingBox();
		const innerHeight = await page.evaluate(() => window.innerHeight);
		expect(dock).not.toBeNull();
		if (!dock) return;

		expect(
			Math.abs(innerHeight - (dock.y + dock.height))
		).toBeLessThanOrEqual(16);
	});
});

test.describe('client', () => {
	test('one request, a typing row, then the answer', async ({ page }) => {
		const calls = await interceptAsk(page, async (route) => {
			await new Promise((resolve) => setTimeout(resolve, 400));
			await respondWith(route, 200, answerFixture);
		});

		await openAsk(page);
		await submitQuestion(page, 'What is your current role?');

		await expect(page.locator('[data-typing]')).toBeVisible();
		await expect(page.getByLabel('Ask a question')).toHaveValue('');

		await expect(page.getByText(ANSWER_TEXT)).toBeVisible();
		await expect(page.locator('[data-typing]')).toHaveCount(0);

		expect(calls).toHaveLength(1);
		expect(calls[0].method).toBe('POST');
		expect(calls[0].pathname).toBe('/ask');
		expect(calls[0].body).toEqual({
			question: 'What is your current role?',
			history: [],
		});
	});

	test('an answer is text, never markup', async ({ page }) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, xssFixture)
		);

		await openAsk(page);
		await submitQuestion(page, 'Answer with a tag');

		const log = page.locator('.log');

		await expect(
			page.getByText(
				'An answer containing <img src=x onerror=alert(1)> stays text.'
			)
		).toBeVisible();
		// The header's theme glyphs are decorative PxlKit data-URI images, so
		// the assertion is scoped to the transcript, where untrusted text lands.
		await expect(log.locator('img')).toHaveCount(0);
		await expect(page.locator('img[src="x"]')).toHaveCount(0);
		expect(await log.innerHTML()).not.toContain('<img');
	});

	test('a second question carries the first exchange as history', async ({
		page,
	}) => {
		const calls = await interceptAsk(page, (route) =>
			respondWith(route, 200, answerFixture)
		);

		await openAsk(page);
		await submitQuestion(page, 'What is your current role?');
		await expect(page.getByText(ANSWER_TEXT)).toBeVisible();

		await submitQuestion(page, 'Where are you based?');
		await expect.poll(() => calls.length).toBe(2);

		expect(calls[1].body).toEqual({
			question: 'Where are you based?',
			history: [
				{ role: 'user', content: 'What is your current role?' },
				{ role: 'assistant', content: ANSWER_TEXT },
			],
		});
	});

	test('the request body stays under the 8 KB cap', async ({ page }) => {
		const calls = await interceptAsk(page, (route) =>
			respondWith(route, 200, wideAnswerFixture)
		);

		await openAsk(page);
		const longQuestion = (label: string) => `${label}-${'q'.repeat(1996)}`;

		for (const [index, label] of ['Q1', 'Q2', 'Q3'].entries()) {
			await submitQuestion(page, longQuestion(label));
			await expect(
				page.locator('.msg--bot:not([data-typing])')
			).toHaveCount(index + 2);
		}

		await submitQuestion(page, longQuestion('Q4'));
		await expect.poll(() => calls.length).toBe(4);
		await expect(page.locator('.msg--bot:not([data-typing])')).toHaveCount(
			5
		);

		const last = calls[3];
		expect(Buffer.byteLength(last.raw ?? '', 'utf8')).toBeLessThanOrEqual(
			8192
		);

		const history = (
			last.body as { history: { role: string; content: string }[] }
		).history;

		expect(
			history.some((message) => message.content.startsWith('Q1-'))
		).toBe(false);
		expect(
			history.some((message) => message.content.startsWith('Q2-'))
		).toBe(true);
		expect(
			history.some((message) => message.content.startsWith('Q3-'))
		).toBe(true);
	});

	test('an empty or whitespace-only submit sends nothing', async ({
		page,
	}) => {
		const calls = await interceptAsk(page, (route) =>
			respondWith(route, 200, answerFixture)
		);

		await openAsk(page);
		await submitQuestion(page, '   ');

		await page.waitForTimeout(200);
		expect(calls).toHaveLength(0);
	});

	test('two rapid submits send one request', async ({ page }) => {
		const calls = await interceptAsk(page, (route) =>
			respondWith(route, 200, answerFixture)
		);

		await openAsk(page);
		await page
			.getByLabel('Ask a question')
			.fill('What is your current role?');
		await page.locator('form').evaluate((form) => {
			const element = form as HTMLFormElement;
			element.requestSubmit();
			element.requestSubmit();
		});

		await expect.poll(() => calls.length).toBe(1);
		await page.waitForTimeout(200);
		expect(calls).toHaveLength(1);
	});

	test('a 429 is a rate limit', async ({ page }) => {
		await interceptAsk(page, (route) => respondWith(route, 429, {}));

		await openAsk(page);
		await submitQuestion(page, 'What is your current role?');

		await expect(
			page.getByText('That is a lot of questions at once.')
		).toBeVisible();
	});

	test('a 500 is a server failure', async ({ page }) => {
		await interceptAsk(page, (route) => respondWith(route, 500, {}));

		await openAsk(page);
		await submitQuestion(page, 'What is your current role?');

		await expect(
			page.getByText('The agent could not answer that.')
		).toBeVisible();
	});

	test('an aborted request is a network failure', async ({ page }) => {
		await interceptAsk(page, (route) => route.abort('failed'));

		await openAsk(page);
		await submitQuestion(page, 'What is your current role?');

		await expect(
			page.getByText('I could not reach the agent.')
		).toBeVisible();
	});

	test('Try again resends the same question', async ({ page }) => {
		let attempt = 0;
		const calls = await interceptAsk(page, (route) => {
			attempt += 1;
			return attempt === 1
				? respondWith(route, 500, {})
				: respondWith(route, 200, answerFixture);
		});

		await openAsk(page);
		await submitQuestion(page, 'What is your current role?');
		await expect(
			page.getByText('The agent could not answer that.')
		).toBeVisible();

		await page.getByRole('button', { name: 'Try again' }).click();

		await expect.poll(() => calls.length).toBe(2);
		expect(calls[1].body).toMatchObject({
			question: 'What is your current role?',
		});
		await expect(page.getByText(ANSWER_TEXT)).toBeVisible();
	});

	test('a reload clears the transcript', async ({ page }) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, answerFixture)
		);

		await openAsk(page);
		await submitQuestion(page, 'What is your current role?');
		await expect(page.getByText(ANSWER_TEXT)).toBeVisible();

		await page.reload();

		await expect(page.getByText(ANSWER_TEXT)).toHaveCount(0);
		await expect(
			page.getByText('Ask me about the roles, the numbers, or the stack.')
		).toBeVisible();
	});

	test('Escape leaves for the site', async ({ page }) => {
		await openAsk(page);
		await page.keyboard.press('Escape');

		await page.waitForURL(`${ORIGIN}/`);
	});

	test('ArrowUp recalls the last question', async ({ page }) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, answerFixture)
		);

		await openAsk(page);
		await submitQuestion(page, 'What is your current role?');
		await expect(page.getByText(ANSWER_TEXT)).toBeVisible();

		const input = page.getByLabel('Ask a question');
		await input.press('ArrowUp');

		await expect(input).toHaveValue('What is your current role?');
	});

	test('the log stays at the bottom when an answer arrives', async ({
		page,
	}) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, longAnswerFixture)
		);

		await openAsk(page);
		await submitQuestion(page, 'What is the strongest system?');
		await expect(page.locator('[data-typing]')).toHaveCount(0);

		const metrics = await page.locator('.log').evaluate((log) => ({
			top: log.scrollTop,
			client: log.clientHeight,
			height: log.scrollHeight,
		}));

		expect(metrics.height).toBeGreaterThan(metrics.client);
		expect(metrics.height - metrics.top - metrics.client).toBeLessThan(2);
	});

	test('the log stays put when the reader has scrolled up', async ({
		page,
	}) => {
		let call = 0;
		await interceptAsk(page, async (route) => {
			call += 1;
			if (call === 2) {
				await new Promise((resolve) => setTimeout(resolve, 700));
			}
			await respondWith(route, 200, longAnswerFixture);
		});

		await openAsk(page);
		await submitQuestion(page, 'What is the strongest system?');
		await expect(page.locator('[data-typing]')).toHaveCount(0);

		const log = page.locator('.log');
		await submitQuestion(page, 'What did the cleanup service do?');
		await expect(log.locator('[data-typing]')).toBeVisible();

		await log.evaluate((element) => {
			element.scrollTop = 0;
		});
		await settleFrames(page);

		await expect(log.locator('[data-typing]')).toHaveCount(0);

		expect(await log.evaluate((element) => element.scrollTop)).toBe(0);
	});
});

test.describe('message detail', () => {
	test('the fit card shows the score, the role, and the org', async ({
		page,
	}) => {
		await openFit(page);

		const score = page.locator('.fit__num');
		await expect(score).toHaveText('7');
		await expect(score).toHaveCSS('font-size', '40px');
		await expect(page.locator('.fit__of')).toHaveText(
			'of 9 requirements met outright'
		);
		await expect(
			page.getByText('Senior Software Engineer, Platform')
		).toBeVisible();
		await expect(page.getByText('Linear · remote, US')).toBeVisible();

		const family = await score.evaluate((element) => {
			const first = (value: string) =>
				(value.split(',')[0] ?? '').trim().replace(/^['"]|['"]$/g, '');

			return {
				actual: first(getComputedStyle(element).fontFamily),
				expected: first(
					getComputedStyle(document.documentElement).getPropertyValue(
						'--font-geist-pixel'
					)
				),
			};
		});

		expect(family.expected).not.toBe('');
		expect(family.actual).toBe(family.expected);
	});

	test('nine rows carry the three status labels and their colours', async ({
		page,
	}) => {
		await openFit(page);

		await expect(page.locator('.fit__row')).toHaveCount(9);
		await expect(page.locator('.fit__tag--met')).toHaveCount(7);
		await expect(page.locator('.fit__tag--part')).toHaveCount(1);
		await expect(page.locator('.fit__tag--gap')).toHaveCount(1);

		await expect(page.locator('.fit__tag--met').first()).toHaveText('met');
		await expect(page.locator('.fit__tag--part')).toHaveText('partial');
		await expect(page.locator('.fit__tag--gap')).toHaveText('not stated');

		const square = await page
			.locator('.fit__tag--met')
			.first()
			.evaluate((element) => getComputedStyle(element, '::before').width);
		expect(square).toBe('5px');

		expect(await colourOf(page, '.fit__tag--met')).toBe(
			await tokenColour(page, '--data')
		);
		expect(await colourOf(page, '.fit__tag--part')).toBe(
			await tokenColour(page, '--ink')
		);
		expect(await colourOf(page, '.fit__tag--gap')).toBe(
			await tokenColour(page, '--assume')
		);
	});

	test('a gap row has no link, and a met row links to the work section', async ({
		page,
	}) => {
		await openFit(page);

		const gap = page
			.locator('.fit__row')
			.filter({ has: page.locator('.fit__tag--gap') });

		await expect(gap).toHaveCount(1);
		await expect(gap.locator('a')).toHaveCount(0);
		await expect(gap.getByText('nothing on the site')).toBeVisible();

		const met = page
			.locator('.fit__row')
			.filter({ has: page.locator('.fit__tag--met') })
			.first();

		await expect(met.locator('a')).toHaveAttribute('href', '/#work');
	});

	test('the foot carries the assumed fragment in the assume colour', async ({
		page,
	}) => {
		await openFit(page);

		const foot = page.locator('.fit__foot');
		await expect(foot).toContainText('the level from their 5+ years line');

		const assumed = foot.locator('span').filter({ hasText: 'Assumed' });
		await expect(assumed).toHaveText('Assumed');
		expect(await colourOf(page, '.fit__foot span')).toBe(
			await tokenColour(page, '--assume')
		);
	});

	test('sources are a label and comma-separated links', async ({ page }) => {
		await openFit(page);

		await expect(page.locator('.src__label')).toHaveText('sources');

		const list = page.locator('.src__list');
		await expect(list.locator('a')).toHaveCount(3);
		await expect(list).toHaveText(
			'work · atlassian, work · walmart, stack · backend'
		);
		await expect(list.locator('a').first()).toHaveAttribute(
			'href',
			'/#work'
		);
	});

	test('follow-ups are 44px buttons with an arrow that ask the question', async ({
		page,
	}) => {
		const calls = await openFit(page);
		const buttons = page.locator('.follow button');

		await expect(buttons).toHaveCount(2);

		for (const button of await buttons.all()) {
			const box = await button.boundingBox();
			expect(box).not.toBeNull();
			expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
			await expect(button.locator('svg')).toHaveCount(1);
		}

		await page
			.getByRole('button', { name: 'Show me the retention numbers.' })
			.click();

		await expect.poll(() => calls.length).toBe(2);
		expect((calls[1].body as { question: string }).question).toBe(
			'Show me the retention numbers.'
		);
	});

	test('markup in the role or a requirement stays text', async ({ page }) => {
		await openFit(page, boldFitFixture);

		await expect(page.locator('.fit b')).toHaveCount(0);
		await expect(page.getByText('<b>bold</b> not markup')).toBeVisible();
		await expect(page.getByText('types <b>bold</b> as text')).toBeVisible();
	});

	test('the card keeps an 84px status column on a phone and no 320 overflow', async ({
		page,
	}) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, fitFixture)
		);

		await openAsk(page, 390);
		await submitQuestion(page, 'Does this posting fit?');
		await expect(page.locator('.fit')).toBeVisible();

		const columns = await page
			.locator('.fit__row')
			.first()
			.evaluate((row) => getComputedStyle(row).gridTemplateColumns);

		expect(columns.split(' ')).toHaveLength(2);
		expect(columns.startsWith('84px')).toBe(true);

		// The evidence shares the requirement's left edge and sits on the row
		// below it, rather than auto-placing under the status tag.
		const geometry = await page
			.locator('.fit__row')
			.first()
			.evaluate((row) => {
				const requirement = row.querySelector('.fit__req');
				const evidence = row.querySelector('.fit__ev');

				if (!requirement || !evidence) {
					return null;
				}

				const requirementBox = requirement.getBoundingClientRect();
				const evidenceBox = evidence.getBoundingClientRect();

				return {
					leftDelta: Math.abs(evidenceBox.left - requirementBox.left),
					topDelta: evidenceBox.top - requirementBox.top,
				};
			});

		expect(geometry).not.toBeNull();
		expect(geometry?.leftDelta ?? 1).toBeLessThan(0.5);
		expect(geometry?.topDelta ?? 0).toBeGreaterThan(0);

		await page.setViewportSize({ width: 320, height: 900 });
		await settleFrames(page);

		const overflow = await page.evaluate(() => ({
			scroll: document.documentElement.scrollWidth,
			client: document.documentElement.clientWidth,
		}));

		expect(overflow.scroll).toBeLessThanOrEqual(overflow.client);
	});

	test('the body prose caps at 620px', async ({ page }) => {
		await openFit(page);

		for (const text of ['I read the posting', 'fair reason to pass']) {
			await expect(
				page.locator('.msg__body p').filter({ hasText: text })
			).toHaveCSS('max-width', '620px');
		}
	});
});
