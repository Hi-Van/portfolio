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
import {
	expectNoSeriousViolations,
	ORIGIN,
	pressTab,
	settleFrames,
	THEMES,
	type Theme,
	tabTo,
	visibleBoxes,
} from './helpers';

const CORS = {
	'access-control-allow-origin': '*',
	'access-control-allow-methods': 'POST, OPTIONS',
	'access-control-allow-headers': 'content-type',
};

/** The acceptance widths for the chat shell, cold and with a fit card. */
const ASK_WIDTHS = [320, 390, 520, 860, 861, 900, 1024, 1440] as const;

/**
 * How long a stubbed answer is held back while the typing row is inspected.
 * Long enough that several DOM reads cannot outlast it on a loaded runner.
 */
const TYPING_HOLD = 2000;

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

/** Open `/ask/` with the requested ramp applied before the first paint. */
async function openAskWithTheme(
	page: Page,
	theme: Theme,
	width = 1440,
	height = 900
) {
	await page.setViewportSize({ width, height });
	await page.addInitScript((value) => {
		try {
			window.localStorage.setItem('vs-theme', value);
		} catch {
			// Storage may be blocked; the page still has to render.
		}
	}, theme);
	await page.goto('/ask/');
	await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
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

/** Every rendered match measures at least a 44px square. */
async function expectAskTargets(page: Page, selectors: string[]) {
	for (const selector of selectors) {
		const boxes = await visibleBoxes(page, selector);

		expect(boxes.length, `${selector} is rendered`).toBeGreaterThan(0);

		for (const box of boxes) {
			expect(box.width, `${selector} width`).toBeGreaterThanOrEqual(
				43.99
			);
			expect(box.height, `${selector} height`).toBeGreaterThanOrEqual(
				43.99
			);
		}
	}
}

/**
 * The two overflow measures that matter on the chat shell: the document must
 * never widen, and the log must never widen either. The second one is what
 * catches a card that overflows inside the transcript.
 */
async function askOverflow(page: Page) {
	return page.evaluate(() => {
		const log = document.querySelector('.log');

		if (!(log instanceof HTMLElement)) {
			throw new Error('The log is missing');
		}

		return {
			documentScroll: document.documentElement.scrollWidth,
			documentClient: document.documentElement.clientWidth,
			logScroll: log.scrollWidth,
			logClient: log.clientWidth,
		};
	});
}

type FocusStep = {
	tag: string;
	id: string;
	className: string;
	text: string;
	scope: 'header' | 'log' | 'dock' | 'main';
};

const stepKey = (step: FocusStep) =>
	`${step.tag}#${step.id}.${step.className}.${step.text}.${step.scope}`;

/** Walk the sequential order from the top of the document to its last stop. */
async function tabOrder(page: Page, limit = 24): Promise<FocusStep[]> {
	const steps: FocusStep[] = [];

	await page.evaluate(() => {
		document.body.setAttribute('tabindex', '-1');
		document.body.focus();
	});

	try {
		for (let index = 0; index < limit; index += 1) {
			await pressTab(page);

			const step = await page.evaluate<FocusStep | null>(() => {
				const element = document.activeElement;

				if (
					!(element instanceof HTMLElement) ||
					element === document.body
				) {
					return null;
				}

				return {
					tag: element.tagName.toLowerCase(),
					id: element.id,
					className:
						typeof element.className === 'string'
							? element.className
							: '',
					text: (element.textContent ?? '').trim().slice(0, 24),
					scope: element.closest('.log')
						? 'log'
						: element.closest('header')
							? 'header'
							: element.closest('.dock')
								? 'dock'
								: 'main',
				};
			});

			if (!step) return steps;
			if (steps.some((previous) => stepKey(previous) === stepKey(step))) {
				return steps;
			}

			steps.push(step);
		}
	} finally {
		await page.evaluate(() => {
			document.body.removeAttribute('tabindex');
		});
	}

	return steps;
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

test.describe('accessibility', () => {
	test('axe: no serious or critical violations in light', async ({
		page,
	}) => {
		await openAsk(page, 1440);
		await expectNoSeriousViolations(page);
	});

	test('axe: no serious or critical violations in dark', async ({ page }) => {
		await openAskWithTheme(page, 'dark', 1440);
		await expectNoSeriousViolations(page);
	});

	test('axe: no serious or critical violations after a fit answer in light', async ({
		page,
	}) => {
		await openFit(page);
		await expectNoSeriousViolations(page);
	});

	test('axe: no serious or critical violations after a fit answer in dark', async ({
		page,
	}) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, fitFixture)
		);
		await openAskWithTheme(page, 'dark', 1440);
		await submitQuestion(page, 'Does this posting fit?');
		await expect(page.locator('.fit')).toBeVisible();

		await expectNoSeriousViolations(page);
	});

	test('skip link: first focusable, and Enter focuses main', async ({
		page,
	}) => {
		await openAsk(page, 1440);

		const first = await page.evaluate(() => {
			const focusable = Array.from(
				document.querySelectorAll<HTMLElement>(
					'a[href], button, [tabindex]'
				)
			).filter(
				(element) =>
					element.tabIndex >= 0 &&
					getComputedStyle(element).display !== 'none'
			);

			return focusable[0]?.matches('a.skip') ?? false;
		});

		expect(first).toBe(true);

		// The composer focuses the input on mount, so the walk restarts from
		// the top of the document rather than from wherever focus already is.
		await tabTo(page, 'a.skip');
		await expect(page.locator('a.skip')).toBeFocused();

		await page.keyboard.press('Enter');
		await expect(page.locator('main#main')).toBeFocused();
	});

	test('targets: the header, composer, and send clear 44 by 44 on desktop', async ({
		page,
	}) => {
		await openAsk(page, 1440);

		// The composer focuses the input on mount. This test measures the skip
		// link's box; the skip link's Tab reachability is asserted above.
		await page.locator('a.skip').focus();
		await expect(page.locator('a.skip')).toBeFocused();
		await expect
			.poll(
				async () =>
					(await page.locator('a.skip').boundingBox())?.y ?? -64
			)
			.toBeGreaterThanOrEqual(0);

		await expectAskTargets(page, [
			'.skip',
			'.brand',
			'.nav a',
			'.theme-toggle',
			'#q',
			'.send',
		]);
	});

	test('targets: the header, composer, and send clear 44 by 44 on a phone', async ({
		page,
	}) => {
		await openAsk(page, 390);

		await expectAskTargets(page, ['.brand', '.menu-btn', '#q', '.send']);
	});

	test('targets: the follow-ups and the error retry clear 44 by 44', async ({
		page,
	}) => {
		let attempt = 0;
		await interceptAsk(page, (route) => {
			attempt += 1;
			return attempt === 1
				? respondWith(route, 500, {})
				: respondWith(route, 200, fitFixture);
		});

		await openAsk(page, 390);
		await submitQuestion(page, 'Does this posting fit?');
		await expect(
			page.getByText('The agent could not answer that.')
		).toBeVisible();

		await expectAskTargets(page, ['.log button']);

		await page.getByRole('button', { name: 'Try again' }).click();
		await expect(page.locator('.fit')).toBeVisible();

		await expectAskTargets(page, ['.follow button']);
	});

	test('tab order: skip link, header, log, input, and send', async ({
		page,
		browserName,
	}) => {
		test.skip(
			browserName === 'webkit',
			'WebKit in this runner does not Tab to links; see AGENTS.md.'
		);

		await openAsk(page, 1440);

		await expect(page.locator('.log')).toHaveAttribute('tabindex', '0');

		const steps = await tabOrder(page);

		expect(steps[0]?.className).toContain('skip');

		const logIndex = steps.findIndex((step) => step.scope === 'log');
		const inputIndex = steps.findIndex((step) => step.id === 'q');
		const sendIndex = steps.findIndex(
			(step, index) => index > inputIndex && step.tag === 'button'
		);

		expect(inputIndex).toBeGreaterThan(0);
		expect(logIndex).toBe(inputIndex - 1);
		expect(
			steps.slice(1, logIndex).every((step) => step.scope === 'header')
		).toBe(true);
		expect(steps.slice(1, logIndex).length).toBeGreaterThanOrEqual(4);
		expect(sendIndex).toBe(inputIndex + 1);
		expect(steps.length).toBe(sendIndex + 1);
		expect(steps.filter((step) => step.scope === 'log')).toHaveLength(1);
	});

	test('the focused log scrolls with the keyboard', async ({
		page,
		browserName,
	}) => {
		test.skip(
			browserName === 'webkit',
			'WebKit in this runner does not scroll the focused transcript with PageDown.'
		);

		await interceptAsk(page, (route) =>
			respondWith(route, 200, longAnswerFixture)
		);

		await openAsk(page, 1440);
		await submitQuestion(page, 'What is the strongest system?');
		await expect(page.locator('[data-typing]')).toHaveCount(0);

		const log = page.locator('.log');

		await log.focus();
		await expect(log).toBeFocused();

		// Start from the top: the answer's arrival pins the log to the bottom.
		await log.evaluate((element) => {
			element.scrollTop = 0;
		});
		await settleFrames(page);
		expect(await log.evaluate((element) => element.scrollTop)).toBe(0);

		await page.keyboard.press('PageDown');

		await expect
			.poll(() => log.evaluate((element) => element.scrollTop))
			.toBeGreaterThan(0);
	});

	test('focus: the input keeps the inset data ring and no outline', async ({
		page,
	}) => {
		await openAsk(page, 1440);
		await tabTo(page, '#q');

		const input = page.locator('#q');

		await expect(input).toHaveCSS('box-shadow', /inset/);
		await expect(input).toHaveCSS('box-shadow', /rgb\(43, 58, 143\)/);

		const ring = await input.evaluate((element) => ({
			shadow: getComputedStyle(element).boxShadow,
			outline: getComputedStyle(element).outlineStyle,
			focusVisible: element.matches(':focus-visible'),
		}));

		expect(ring.focusVisible).toBe(true);
		expect(ring.shadow).toContain('inset');
		expect(ring.shadow).toContain('rgb(43, 58, 143)');
		expect(ring.outline).toBe('none');
	});

	test('the log is busy while a request is pending', async ({ page }) => {
		await interceptAsk(page, async (route) => {
			await new Promise((resolve) => setTimeout(resolve, TYPING_HOLD));
			await respondWith(route, 200, answerFixture);
		});

		await openAsk(page, 1440);
		const log = page.getByRole('log', { name: 'Conversation' });

		await expect(log).toHaveAttribute('aria-busy', 'false');

		await submitQuestion(page, 'What is your current role?');
		await expect(log).toHaveAttribute('aria-busy', 'true');

		await expect(page.getByText(ANSWER_TEXT)).toBeVisible();
		await expect(log).toHaveAttribute('aria-busy', 'false');
	});

	test('the typing row says what it is doing and hides its dots', async ({
		page,
	}) => {
		await interceptAsk(page, async (route) => {
			await new Promise((resolve) => setTimeout(resolve, TYPING_HOLD));
			await respondWith(route, 200, answerFixture);
		});

		await openAsk(page, 1440);
		await submitQuestion(page, 'What is your current role?');

		const typing = page.locator('[data-typing]');

		await expect(typing).toContainText('searching this site');
		await expect(typing.locator('.dots')).toHaveAttribute(
			'aria-hidden',
			'true'
		);
		await expect(typing.locator('.dots i')).toHaveCount(3);
	});
});

test.describe('motion', () => {
	/** A delayed answer keeps the typing row on screen long enough to read. */
	async function openTyping(page: Page, fixture: AskFixture) {
		await interceptAsk(page, async (route) => {
			await new Promise((resolve) => setTimeout(resolve, TYPING_HOLD));
			await respondWith(route, 200, fixture);
		});

		await openAsk(page, 1440);
		await submitQuestion(page, 'Does this posting fit?');
		await expect(page.locator('[data-typing]')).toBeVisible();

		return page.locator('.dots i');
	}

	test('the typing dots run the 1s pulse with 0.16 and 0.32 delays', async ({
		page,
	}) => {
		const dots = await openTyping(page, answerFixture);

		await expect(dots).toHaveCount(3);

		const motion = await dots.evaluateAll((nodes) =>
			nodes.map((node) => {
				const style = getComputedStyle(node);

				return {
					name: style.animationName,
					duration: style.animationDuration,
					timing: style.animationTimingFunction,
					delay: style.animationDelay,
					iterations: style.animationIterationCount,
				};
			})
		);

		for (const dot of motion) {
			expect(dot.name).not.toBe('none');
			expect(dot.duration).toBe('1s');
			expect(dot.timing).toBe('ease-in-out');
			expect(dot.iterations).toBe('infinite');
		}

		expect(motion.map((dot) => dot.delay)).toEqual([
			'0s',
			'0.16s',
			'0.32s',
		]);

		const resting = await dots.evaluateAll((nodes) =>
			nodes.map((node) => {
				const fill = getComputedStyle(node).animationFillMode;

				// Cancelling removes the animation's effect, so this is the
				// opacity a dot shows while it waits out its delay.
				for (const animation of node.getAnimations()) {
					animation.cancel();
				}

				return { fill, opacity: getComputedStyle(node).opacity };
			})
		);

		// The wave starts on the keyframe's dim frame. With no fill mode a dot
		// that has not started yet renders at its base opacity, so the base has
		// to be 0.25 or the dots flash bright and then snap dim.
		for (const dot of resting) {
			expect(dot.fill).toBe('none');
			expect(dot.opacity).toBe('0.25');
		}
	});

	test('reduced motion: the dots are static and every duration collapses', async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		const dots = await openTyping(page, fitFixture);

		await expect(dots).toHaveCount(3);

		const names = await dots.evaluateAll((nodes) =>
			nodes.map((node) => getComputedStyle(node).animationName)
		);

		expect(names).toEqual(['none', 'none', 'none']);
		await expect(dots.first()).toHaveCSS('opacity', '1');

		await expect(page.locator('.fit')).toBeVisible();

		const durations = await page.evaluate(() => {
			const followed = ['.field', '.send', '.follow button'].map(
				(selector) => {
					const element = document.querySelector(selector);

					if (!(element instanceof HTMLElement)) {
						throw new Error(`${selector} is missing`);
					}

					const style = getComputedStyle(element);

					return {
						selector,
						transition: style.transitionDuration,
					};
				}
			);

			const animated = Array.from(
				document.querySelectorAll<HTMLElement>('*')
			)
				.map((element) => {
					const style = getComputedStyle(element);

					return {
						tag: element.tagName.toLowerCase(),
						name: style.animationName,
						duration: style.animationDuration,
					};
				})
				.filter((entry) =>
					entry.duration.split(',').some((value) => {
						const seconds = Number.parseFloat(value);

						return Number.isFinite(seconds) && seconds > 0.001;
					})
				);

			return { followed, animated };
		});

		for (const entry of durations.followed) {
			for (const value of entry.transition.split(',')) {
				const seconds = Number.parseFloat(value);

				expect(
					Number.isFinite(seconds) && seconds < 0.001,
					`${entry.selector} transition ${entry.transition}`
				).toBe(true);
			}
		}

		expect(durations.animated).toEqual([]);
	});
});

test.describe('no javascript', () => {
	test.use({ javaScriptEnabled: false });

	test('the intro and the JavaScript note are visible', async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/ask/');

		await expect(
			page.getByText('Ask me about the roles, the numbers, or the stack.')
		).toBeVisible();

		// Playwright's text engine skips noscript content even when scripting is
		// off, so the note is read from the element itself.
		const note = page.locator('noscript p');

		await expect(note).toBeVisible();
		await expect(note).toContainText(
			'The agent needs JavaScript. Email contact@vansiriso.uk instead.'
		);
	});
});

test.describe('viewport', () => {
	for (const theme of THEMES) {
		for (const width of ASK_WIDTHS) {
			test(`no overflow at ${width} in ${theme}, cold and after a fit`, async ({
				page,
			}) => {
				await interceptAsk(page, (route) =>
					respondWith(route, 200, fitFixture)
				);
				await openAskWithTheme(page, theme, width);

				const cold = await askOverflow(page);

				expect(
					cold.documentScroll,
					`cold document ${cold.documentScroll} vs ${cold.documentClient}`
				).toBeLessThanOrEqual(cold.documentClient);
				expect(
					cold.logScroll,
					`cold log ${cold.logScroll} vs ${cold.logClient}`
				).toBeLessThanOrEqual(cold.logClient);

				await submitQuestion(page, 'Does this posting fit?');
				await expect(page.locator('.fit')).toBeVisible();
				await settleFrames(page);

				const warm = await askOverflow(page);

				expect(
					warm.documentScroll,
					`fit document ${warm.documentScroll} vs ${warm.documentClient}`
				).toBeLessThanOrEqual(warm.documentClient);
				expect(
					warm.logScroll,
					`fit log ${warm.logScroll} vs ${warm.logClient}`
				).toBeLessThanOrEqual(warm.logClient);
			});
		}
	}

	test('at 390 the log is the only scroller', async ({ page }) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, longAnswerFixture)
		);

		await openAsk(page, 390);
		await submitQuestion(page, 'What is the strongest system?');
		await expect(page.locator('[data-typing]')).toHaveCount(0);

		const scrollers = await page.evaluate(() => {
			const log = document.querySelector('.log');

			if (!(log instanceof HTMLElement)) {
				throw new Error('The log is missing');
			}

			return {
				logScroll: log.scrollHeight,
				logClient: log.clientHeight,
				documentScroll: document.documentElement.scrollHeight,
				documentClient: document.documentElement.clientHeight,
				scrollY: window.scrollY,
			};
		});

		expect(scrollers.logScroll).toBeGreaterThan(scrollers.logClient);
		expect(scrollers.documentScroll).toBeLessThanOrEqual(
			scrollers.documentClient
		);
		expect(scrollers.scrollY).toBe(0);
	});

	test('at 390 the composer sits on the dock padding, cold and after a fit', async ({
		page,
	}) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, fitFixture)
		);

		await openAsk(page, 390);

		// The composer is the control the brief measures. The dock reserves its
		// safe-area padding below it, so the composer's own gap to the bottom
		// edge is the shell's 16px plus that padding; the composer must also sit
		// flush on the padding box, with nothing between it and the edge.
		const composerGap = () =>
			page.evaluate(() => {
				const composer = document.querySelector('form.composer');
				const dock = document.querySelector('.dock');

				if (
					!(composer instanceof HTMLElement) ||
					!(dock instanceof HTMLElement)
				) {
					throw new Error('The composer or its dock is missing');
				}

				const reserved =
					Number.parseFloat(getComputedStyle(dock).paddingBottom) ||
					0;
				const dockBottom = dock.getBoundingClientRect().bottom;
				const composerBottom = composer.getBoundingClientRect().bottom;

				return {
					gap: window.innerHeight - composerBottom,
					reserved,
					slack: dockBottom - composerBottom - reserved,
				};
			});

		const cold = await composerGap();

		expect(cold.slack, 'cold composer sits on the padding').toBeCloseTo(
			0,
			1
		);
		expect(cold.gap).toBeGreaterThanOrEqual(cold.reserved);
		expect(cold.gap).toBeLessThanOrEqual(cold.reserved + 16);

		await submitQuestion(page, 'Does this posting fit?');
		await expect(page.locator('.fit')).toBeVisible();

		const warm = await composerGap();

		expect(warm.slack, 'fit composer sits on the padding').toBeCloseTo(
			0,
			1
		);
		expect(warm.gap).toBeGreaterThanOrEqual(warm.reserved);
		expect(warm.gap).toBeLessThanOrEqual(warm.reserved + 16);
	});
});
