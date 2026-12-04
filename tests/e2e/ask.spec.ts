import { expect, type Page, type Route, test } from '@playwright/test';
import {
	ANSWER_TEXT,
	type AskFixture,
	answerFixture,
	boldFitFixture,
	figuresFixture,
	fitFixture,
	longAnswerFixture,
	xssFixture,
} from './ask-fixtures';
import {
	expectNoSeriousViolations,
	ORIGIN,
	settleFrames,
	THEMES,
	type Theme,
	visibleBoxes,
} from './helpers';

const CORS = {
	'access-control-allow-origin': '*',
	'access-control-allow-methods': 'POST, OPTIONS',
	'access-control-allow-headers': 'content-type',
};

/** The acceptance widths, cold and after an answer. */
const ASK_WIDTHS = [320, 390, 520, 860, 861, 900, 1024, 1440] as const;

/**
 * Headless Chromium ships a synthesiser whose voices load asynchronously and
 * whose output is not observable, so the page is tested against a recorder.
 * `manual` freezes the reveal so a test can inspect the page mid-answer.
 */
const SPEECH_STUB = `
(() => {
  const state = { manual: false, cancelled: false, revealed: 0, spoken: [], current: null, timers: [] };
  const clear = () => { for (const id of state.timers) window.clearTimeout(id); state.timers = []; };
  const indexes = (text) => {
    const out = []; let at = 0;
    for (const word of text.split(/\\s+/).filter(Boolean)) { out.push(at); at += word.length + 1; }
    return out;
  };
  const synth = {
    speak(u) {
      clear();
      state.cancelled = false;
      state.revealed = 0;
      state.current = u;
      state.spoken.push(u.text);
      if (u.onstart) u.onstart();
      if (state.manual) return;
      const at = indexes(u.text);
      at.forEach((charIndex, i) => {
        state.timers.push(window.setTimeout(() => {
          if (!state.cancelled && u.onboundary) u.onboundary({ charIndex });
        }, 4 * i));
      });
      state.timers.push(window.setTimeout(() => {
        if (!state.cancelled && u.onend) u.onend();
      }, 4 * at.length + 4));
    },
    cancel() {
      state.cancelled = true;
      clear();
      if (state.endOnCancel && state.current && state.current.onend) state.current.onend();
    },
    getVoices() { return [{ name: 'Stub', lang: 'en-US', default: true }]; },
    addEventListener() {},
    removeEventListener() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
  window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  window.__speech = {
    manual(value) { state.manual = value; },
    endOnCancel(value) { state.endOnCancel = value; },
    spoken() { return state.spoken.slice(); },
    step(words) {
      const u = state.current;
      if (!u) return 0;
      const at = indexes(u.text);
      state.revealed = Math.min(at.length, words);
      if (u.onboundary) u.onboundary({ charIndex: at[Math.max(0, state.revealed - 1)] || 0 });
      return state.revealed;
    },
    finish() {
      const u = state.current;
      if (u && u.onend) u.onend();
    },
  };
})();
`;

type Voice = {
	manual(value: boolean): void;
	endOnCancel(value: boolean): void;
	spoken(): string[];
	step(words: number): number;
	finish(): void;
};

declare global {
	interface Window {
		__speech: Voice;
	}
}

type AskCall = {
	method: string;
	body: unknown;
	raw: string | null;
};

type AskHandler = (route: Route, call: number) => Promise<void> | void;

async function stubSpeech(page: Page) {
	await page.addInitScript({ content: SPEECH_STUB });
}

async function openAsk(page: Page, width = 1440, height = 900) {
	await page.setViewportSize({ width, height });
	await stubSpeech(page);
	await page.goto('/ask/');
}

async function openAskWithTheme(
	page: Page,
	theme: Theme,
	width = 1440,
	height = 900
) {
	await page.setViewportSize({ width, height });
	await stubSpeech(page);
	await page.addInitScript((value) => {
		try {
			window.localStorage.setItem('vs-theme', value);
		} catch {
			// Storage may be blocked; the page still has to render.
		}
	}, theme);
	await page.goto('/ask/');
	await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
	await waitForOrbPaint(page);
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

/** Open the page, ask, and wait for the caption to finish revealing. */
async function answer(page: Page, fixture: AskFixture, question: string) {
	const calls = await interceptAsk(page, (route) =>
		respondWith(route, 200, fixture)
	);

	await openAsk(page);
	await submitQuestion(page, question);
	await expect(page.locator('.status')).toHaveAttribute('data-word', 'idle', {
		timeout: 10_000,
	});

	return calls;
}

async function openFit(page: Page, fixture: AskFixture = fitFixture) {
	await answer(page, fixture, 'Does this posting fit?');
	await expect(page.locator('.stage')).toHaveAttribute('data-state', 'media');
	// The panel fades in over 300ms. Auditing mid-fade reads every muted
	// colour as blended with the paper and reports a false contrast failure.
	await expect(page.locator('.stage__side')).toHaveCSS('opacity', '1');
}

function voice(page: Page) {
	return {
		manual: (value: boolean) =>
			page.evaluate((flag) => window.__speech.manual(flag), value),
		step: (words: number) =>
			page.evaluate((count) => window.__speech.step(count), words),
		finish: () => page.evaluate(() => window.__speech.finish()),
		endOnCancel: (value: boolean) =>
			page.evaluate((flag) => window.__speech.endOnCancel(flag), value),
		spoken: () => page.evaluate(() => window.__speech.spoken()),
	};
}

/** The RGB the orb paints, read from its most opaque pixel. */
async function orbInk(page: Page): Promise<string> {
	return page.evaluate(() => {
		const canvas = document.querySelector(
			'canvas.orb'
		) as HTMLCanvasElement;
		const context = canvas.getContext('2d') as CanvasRenderingContext2D;
		const data = context.getImageData(
			0,
			0,
			canvas.width,
			canvas.height
		).data;

		let best = 0;
		let ink = 'none';

		for (let index = 0; index < data.length; index += 4) {
			if (data[index + 3] > best) {
				best = data[index + 3];
				ink = `rgb(${data[index]}, ${data[index + 1]}, ${data[index + 2]})`;
			}
		}

		return ink;
	});
}

/**
 * The canvas is blank until the component's effect has drawn. Under a loaded
 * suite the first effect can land after the test's first read, so wait for
 * paint rather than for a frame count.
 */
async function waitForOrbPaint(page: Page) {
	await expect
		.poll(
			() =>
				page.evaluate(() => {
					const canvas = document.querySelector(
						'canvas.orb'
					) as HTMLCanvasElement | null;

					if (!canvas) {
						return 0;
					}

					const context = canvas.getContext('2d');

					if (!context) {
						return 0;
					}

					const data = context.getImageData(
						0,
						0,
						canvas.width,
						canvas.height
					).data;

					let painted = 0;

					for (let index = 3; index < data.length; index += 4) {
						if (data[index] > 0) {
							painted += 1;
						}
					}

					return painted;
				}),
			{ timeout: 10_000 }
		)
		.toBeGreaterThan(0);
}

/** The computed colour a design token resolves to. */
async function token(page: Page, name: string): Promise<string> {
	return page.evaluate((value) => {
		const probe = document.createElement('span');
		probe.style.color = `var(${value})`;
		document.body.append(probe);
		const colour = getComputedStyle(probe).color;
		probe.remove();
		return colour;
	}, name);
}

/**
 * Canvas pixels come back through premultiplied alpha, so Firefox can round a
 * channel by one. Compare colours within a tolerance rather than by string.
 */
function expectSameColour(actual: string, expected: string, tolerance = 3) {
	const parse = (value: string) => (value.match(/\d+/g) ?? []).map(Number);
	const left = parse(actual);
	const right = parse(expected);

	expect(left, `${actual} is a colour`).toHaveLength(3);
	expect(right, `${expected} is a colour`).toHaveLength(3);

	left.forEach((channel, index) => {
		expect(
			Math.abs(channel - right[index]),
			`${actual} matches ${expected}`
		).toBeLessThanOrEqual(tolerance);
	});
}

/** Every rendered match measures at least a 44px square. */
async function expectTargets(page: Page, selectors: string[]) {
	for (const selector of selectors) {
		const boxes = await visibleBoxes(page, selector);

		expect(boxes.length, `${selector} is rendered`).toBeGreaterThan(0);

		for (const box of boxes) {
			expect(box.width, `${selector} width`).toBeGreaterThanOrEqual(44);
			expect(box.height, `${selector} height`).toBeGreaterThanOrEqual(44);
		}
	}
}

async function noHorizontalOverflow(page: Page, label: string) {
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - window.innerWidth
	);

	expect(overflow, `${label} overflows horizontally`).toBeLessThanOrEqual(1);
}

test.describe('route', () => {
	test('the document is the agent page, with no footer', async ({ page }) => {
		await openAsk(page);

		await expect(page).toHaveTitle(/Ask · Vanouphon Sirisouk/);
		await expect(
			page.getByRole('heading', {
				level: 1,
				name: 'Ask Vanouphon Sirisouk',
			})
		).toBeAttached();
		await expect(page.locator('footer')).toHaveCount(0);
		await expect(page.locator('main.ask.voice-page')).toHaveCount(1);
	});

	test('the page opens on an orb, a status, and three starters', async ({
		page,
	}) => {
		await openAsk(page);

		await expect(page.locator('canvas.orb')).toBeVisible();
		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'idle'
		);
		await expect(page.locator('.status')).toContainText(
			'waiting for a question'
		);
		await expect(page.locator('.starts button')).toHaveCount(3);
		await expect(page.locator('.cap')).toHaveCount(0);
	});

	test('the prompt takes focus on load', async ({ page }) => {
		await openAsk(page);

		await expect(page.getByLabel('Ask a question')).toBeFocused();
	});

	test('the bar keeps the Ask switch pressed and points back to the site', async ({
		page,
	}) => {
		await openAsk(page);

		const back = page.getByRole('link', {
			name: 'Ask, back to the site',
		});
		await expect(back).toBeVisible();
		await expect(back).toHaveText(/Ask/);

		const fill = await back.evaluate(
			(element) => getComputedStyle(element).backgroundColor
		);
		const ink = await page.evaluate(() => {
			const probe = document.createElement('span');
			probe.style.backgroundColor = 'var(--ink)';
			document.body.append(probe);
			const value = getComputedStyle(probe).backgroundColor;
			probe.remove();
			return value;
		});

		expect(fill).toBe(ink);
	});
});

test.describe('client', () => {
	test('one request per submit, and none on load or a theme change', async ({
		page,
	}) => {
		const calls = await interceptAsk(page, (route) =>
			respondWith(route, 200, answerFixture)
		);

		await openAsk(page);
		await settleFrames(page);
		expect(calls).toHaveLength(0);

		await page.locator('button[data-theme-toggle]').click();
		await settleFrames(page);
		expect(calls).toHaveLength(0);

		await submitQuestion(page, 'What is your current role?');
		await expect(page.locator('.cap')).toContainText('Atlassian');
		expect(calls).toHaveLength(1);
	});

	test('an answer replaces the starters and lands in the caption', async ({
		page,
	}) => {
		await answer(page, answerFixture, 'What is your current role?');

		await expect(page.locator('.cap')).toHaveText(ANSWER_TEXT);
		await expect(page.locator('.starts button').first()).toBeVisible();
		await expect(page.locator('.stage')).toHaveAttribute(
			'data-state',
			'idle'
		);
	});

	test('markup in an answer stays text', async ({ page }) => {
		await answer(page, xssFixture, 'Try markup');

		await expect(page.locator('.cap img')).toHaveCount(0);
		await expect(page.locator('.cap')).toContainText('<img src=x');
	});

	test('a second question carries the first exchange as history', async ({
		page,
	}) => {
		const calls = await interceptAsk(page, (route, call) =>
			respondWith(route, 200, call === 1 ? answerFixture : figuresFixture)
		);

		await openAsk(page);
		await submitQuestion(page, 'What is your current role?');
		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'idle',
			{ timeout: 10_000 }
		);

		await submitQuestion(page, 'Show me the numbers');
		await expect(page.locator('.figs')).toBeVisible();

		expect(calls).toHaveLength(2);

		const body = calls[1].body as {
			history: { role: string; content: string }[];
		};

		expect(body.history.map((turn) => turn.role)).toEqual([
			'user',
			'assistant',
		]);
		expect(body.history[1].content).toBe(ANSWER_TEXT);
	});

	test('an empty or whitespace-only submit sends nothing', async ({
		page,
	}) => {
		const calls = await interceptAsk(page, (route) =>
			respondWith(route, 200, answerFixture)
		);

		await openAsk(page);
		await page.getByLabel('Ask a question').fill('   ');
		await page.getByLabel('Ask a question').press('Enter');
		await settleFrames(page);

		expect(calls).toHaveLength(0);
	});

	test('a 429, a 500, and a dropped request each land in the caption', async ({
		page,
	}) => {
		let call = 0;

		await interceptAsk(page, (route, index) => {
			call = index;

			if (index === 1) {
				return respondWith(route, 429, { error: 'rate' });
			}

			if (index === 2) {
				return respondWith(route, 500, { error: 'boom' });
			}

			return route.abort('failed');
		});

		await openAsk(page);

		await submitQuestion(page, 'one');
		await expect(page.locator('.cap')).toContainText('a lot of questions');

		await submitQuestion(page, 'two');
		await expect(page.locator('.cap')).toContainText(
			'could not answer that'
		);

		await submitQuestion(page, 'three');
		await expect(page.locator('.cap')).toContainText(
			'could not reach the agent'
		);

		expect(call).toBe(3);
		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'idle'
		);
	});

	test('a reload starts a fresh session', async ({ page }) => {
		await answer(page, answerFixture, 'What is your current role?');
		await expect(page.locator('.cap')).toContainText('Atlassian');

		await page.reload();

		await expect(page.locator('.cap')).toHaveCount(0);
		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'idle'
		);
		await expect(page.locator('.starts button')).toHaveCount(3);
	});

	test('Escape leaves for the site', async ({ page }) => {
		await openAsk(page);
		await page.keyboard.press('Escape');
		await expect(page).toHaveURL(new RegExp(`^${ORIGIN}/$`));
	});

	test('ArrowUp recalls the last question', async ({ page }) => {
		await answer(page, answerFixture, 'What is your current role?');

		const input = page.getByLabel('Ask a question');
		await input.press('ArrowUp');

		await expect(input).toHaveValue('What is your current role?');
	});
});

test.describe('sequencing', () => {
	test('a prompt clears the last answer and thinks before it speaks', async ({
		page,
	}) => {
		await answer(page, fitFixture, 'Does this posting fit?');
		await expect(page.locator('.fit')).toBeVisible();

		const v = voice(page);
		await v.manual(true);
		await submitQuestion(page, 'and again?');

		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'thinking'
		);
		await expect(page.locator('.fit')).toHaveCount(0);
		await expect(page.locator('.cap')).toHaveCount(0);
	});

	test('the panel is withheld until the last word', async ({ page }) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, fitFixture)
		);

		await openAsk(page);
		await voice(page).manual(true);
		await submitQuestion(page, 'Does this posting fit?');

		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'speaking'
		);
		await expect(page.locator('.stage')).toHaveAttribute(
			'data-state',
			'idle'
		);
		await expect(page.locator('.fit')).toHaveCount(0);
		await expect(page.locator('.side__src')).toHaveCount(0);
		await expect(page.locator('.orb')).toHaveCSS('width', '198px');

		await voice(page).step(2);
		await expect(page.locator('.stage')).toHaveAttribute(
			'data-state',
			'idle'
		);
		await expect(page.locator('.fit')).toHaveCount(0);

		await voice(page).finish();

		await expect(page.locator('.stage')).toHaveAttribute(
			'data-state',
			'media'
		);
		await expect(page.locator('.fit')).toBeVisible();
		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'idle'
		);
		await expect(page.locator('.status')).toContainText(
			'fit check on the right'
		);
	});

	test('a plain answer shows its sources only once the caption is done', async ({
		page,
	}) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, answerFixture)
		);

		await openAsk(page);
		await voice(page).manual(true);
		await submitQuestion(page, 'What is your current role?');

		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'speaking'
		);
		await expect(page.locator('.side__src')).toHaveCount(0);

		await voice(page).finish();

		await expect(page.locator('.side__src')).toContainText(
			'work · atlassian'
		);
	});

	test('an answer with no artifact never splits the stage', async ({
		page,
	}) => {
		await answer(page, answerFixture, 'What is your current role?');

		await expect(page.locator('.stage')).toHaveAttribute(
			'data-state',
			'idle'
		);
		await expect(page.locator('.stage__side')).toHaveCSS('opacity', '0');
		await expect(page.locator('.status')).toContainText(
			'ask again to replace this'
		);
	});

	test('the panel top edge sits on the orb top edge, and the pair is centred', async ({
		page,
	}) => {
		await openFit(page);

		const geometry = await page.evaluate(() => {
			const stage = document.querySelector('.stage') as HTMLElement;
			const orb = document.querySelector('.orb') as HTMLElement;
			const col = document.querySelector('.stage__col') as HTMLElement;
			const panel = document.querySelector('.fit') as HTMLElement;
			const stageBox = stage.getBoundingClientRect();
			const orbBox = orb.getBoundingClientRect();
			const colBox = col.getBoundingClientRect();
			const panelBox = panel.getBoundingClientRect();

			return {
				stage: { left: stageBox.left, right: stageBox.right },
				col: { left: colBox.left },
				orb: { top: orbBox.top },
				panel: { top: panelBox.top, right: panelBox.right },
			};
		});

		expect(
			Math.abs(geometry.panel.top - geometry.orb.top)
		).toBeLessThanOrEqual(1);

		const leftGap = geometry.col.left - geometry.stage.left;
		const rightGap = geometry.stage.right - geometry.panel.right;

		expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(2);
	});

	test('the caption reveals word by word and keeps the whole answer', async ({
		page,
	}) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, longAnswerFixture)
		);

		await openAsk(page);
		await voice(page).manual(true);
		await submitQuestion(page, 'Tell me everything');

		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'speaking'
		);

		const total = await page.locator('.cap .w').count();
		expect(total).toBeGreaterThan(100);

		await voice(page).step(1);

		const shown = await page.locator('.cap .w[data-on="true"]').count();
		expect(shown).toBeGreaterThan(0);
		expect(shown).toBeLessThan(total);

		await voice(page).finish();

		await expect(page.locator('.cap .w[data-on="true"]')).toHaveCount(
			total
		);
	});
});

test.describe('status', () => {
	test('the status is the orb component label', async ({ page }) => {
		await openAsk(page);

		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'idle'
		);
		await expect(page.locator('.status output')).toContainText(
			'waiting for a question'
		);
	});

	test('never says speaking while muted, and says sound off', async ({
		page,
	}) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, fitFixture)
		);

		await openAsk(page);
		await page.locator('.dock button[aria-pressed]').click();
		await expect(
			page.locator('.dock button[aria-pressed]')
		).toHaveAttribute('aria-pressed', 'true');

		await submitQuestion(page, 'Does this posting fit?');

		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'responding'
		);
		await expect(page.locator('.status')).toContainText('sound off');
		await expect(page.locator('.status output')).toContainText(
			'responding · sound off'
		);
		await expect(page.locator('.meter')).toHaveCount(0);

		expect(await voice(page).spoken()).toHaveLength(0);
	});

	test('a browser without a voice is not asked to speak', async ({
		page,
	}) => {
		await page.addInitScript(() => {
			const original = window.speechSynthesis;

			Object.defineProperty(window, 'speechSynthesis', {
				configurable: true,
				value: {
					speak: original?.speak.bind(original),
					cancel() {},
					getVoices: () => [],
					addEventListener() {},
					removeEventListener() {},
				},
			});
		});

		await interceptAsk(page, (route) =>
			respondWith(route, 200, answerFixture)
		);
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/ask/');

		await expect(page.locator('.dock button[aria-pressed]')).toBeDisabled();
		await submitQuestion(page, 'What is your current role?');

		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'responding'
		);
		await expect(page.locator('.status')).toContainText(
			'no voice in this browser'
		);
	});

	test('muting mid-answer says responding and keeps the caption moving', async ({
		page,
	}) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, answerFixture)
		);

		await openAsk(page);
		await voice(page).manual(true);
		await submitQuestion(page, 'What is your current role?');

		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'speaking'
		);

		await voice(page).step(3);
		await expect(
			page.locator('.cap .w[data-on="true"]').first()
		).toBeVisible();
		const shown = await page.locator('.cap .w[data-on="true"]').count();

		await page.locator('.dock button[aria-pressed]').click();

		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'responding'
		);
		await expect(page.locator('.status output')).toContainText(
			'responding · sound off'
		);

		// The voice stops, the reveal does not: the timer carries it on.
		await expect
			.poll(() => page.locator('.cap .w[data-on="true"]').count(), {
				timeout: 5000,
			})
			.toBeGreaterThan(shown);
	});
});

test.describe('panel', () => {
	test('the fit card shows the score, the role, and the org', async ({
		page,
	}) => {
		await openFit(page);

		await expect(page.locator('.fit__num')).toHaveText('7');
		await expect(page.locator('.fit__of')).toContainText('of 9');
		await expect(page.locator('.fit__role')).toHaveText(
			'Senior Software Engineer, Platform'
		);
		await expect(page.locator('.fit__org')).toHaveText(
			'Linear · remote, US'
		);
	});

	test('nine rows carry the three status labels', async ({ page }) => {
		await openFit(page);

		await expect(page.locator('.fit__row')).toHaveCount(9);
		await expect(page.locator('.fit__tag--met')).toHaveCount(7);
		await expect(page.locator('.fit__tag--part')).toHaveText('partial');
		await expect(page.locator('.fit__tag--gap')).toHaveText('not stated');
	});

	test('a gap row has no link, and a met row links to the work section', async ({
		page,
	}) => {
		await openFit(page);

		const gap = page.locator('.fit__rows li').last();
		await expect(gap.locator('a')).toHaveCount(0);

		const met = page.locator('.fit__rows li').first();
		await expect(met.locator('a')).toHaveAttribute('href', '/#work');
	});

	test('markup in the role or a requirement stays text', async ({ page }) => {
		await openFit(page, boldFitFixture);

		await expect(page.locator('.fit b')).toHaveCount(0);
		await expect(page.locator('.fit__role')).toContainText('<b>bold</b>');
	});

	test('a figures payload renders its card', async ({ page }) => {
		await openFit(page, figuresFixture);

		await expect(page.locator('.figs__row')).toHaveCount(3);
		await expect(page.locator('.figs__num').first()).toHaveText('832,000');
		await expect(page.locator('.figs__note')).toContainText(
			'sum of per-experiment lifts'
		);
		await expect(page.locator('.status')).toContainText(
			'figures on the right'
		);
	});

	test('sources are allowlisted links under the artifact', async ({
		page,
	}) => {
		await openFit(page);

		const sources = page.locator('.side__src');
		await expect(sources).toContainText('generated by the agent · sources');

		const hrefs = await sources
			.locator('a')
			.evaluateAll((nodes) =>
				nodes.map((node) => node.getAttribute('href'))
			);

		expect(hrefs).toEqual(['/#work', '/#work', '/#stack']);
	});
});

test.describe('accessibility', () => {
	test('axe: no serious or critical violations in light', async ({
		page,
	}) => {
		await openAskWithTheme(page, 'light');
		await expectNoSeriousViolations(page);
	});

	test('axe: no serious or critical violations in dark', async ({ page }) => {
		await openAskWithTheme(page, 'dark');
		await expectNoSeriousViolations(page);
	});

	test('axe: clean on a long caption', async ({ page }) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, longAnswerFixture)
		);

		await openAsk(page);
		await submitQuestion(page, 'Tell me everything');
		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'idle',
			{ timeout: 20_000 }
		);
		await expectNoSeriousViolations(page);
	});

	test('axe: clean after a fit answer', async ({ page }) => {
		await openFit(page);
		await expectNoSeriousViolations(page);
	});

	test('targets: the dock and the starters clear 44 by 44', async ({
		page,
	}) => {
		await openAsk(page);
		await expectTargets(page, [
			'.dock input',
			'.dock button[aria-pressed]',
			'.dock .send',
			'.starts button',
		]);
	});

	test('targets: follow-ups clear 44 by 44 after an answer', async ({
		page,
	}) => {
		await openFit(page);
		await expectTargets(page, ['.starts button']);
	});
});

test.describe('viewport', () => {
	for (const width of ASK_WIDTHS) {
		test(`no horizontal overflow at ${width}, cold and after a fit`, async ({
			page,
		}) => {
			await interceptAsk(page, (route) =>
				respondWith(route, 200, fitFixture)
			);
			await openAsk(page, width);
			await noHorizontalOverflow(page, `cold ${width}`);

			await submitQuestion(page, 'Does this posting fit?');
			await expect(page.locator('.fit')).toBeVisible({
				timeout: 10_000,
			});
			await noHorizontalOverflow(page, `fit ${width}`);
		});
	}

	for (const width of [1440, 768]) {
		test(`the document does not scroll at ${width}`, async ({ page }) => {
			await openAsk(page, width);
			await settleFrames(page);

			const scroll = await page.evaluate(() => ({
				height: document.documentElement.scrollHeight,
				viewport: window.innerHeight,
			}));

			expect(scroll.height).toBe(scroll.viewport);
		});
	}

	test('at 390 the stage is the only scroller', async ({ page }) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, fitFixture)
		);
		await openAsk(page, 390, 844);
		await submitQuestion(page, 'Does this posting fit?');
		await expect(page.locator('.fit')).toBeVisible({ timeout: 10_000 });

		const scroll = await page.evaluate(() => ({
			document: document.documentElement.scrollHeight,
			viewport: window.innerHeight,
			overflow: getComputedStyle(
				document.querySelector('.stage') as HTMLElement
			).overflowY,
			stageScrolls:
				(document.querySelector('.stage') as HTMLElement).scrollHeight >
				(document.querySelector('.stage') as HTMLElement).clientHeight,
			captionScroll: getComputedStyle(
				document.querySelector('.cap') as HTMLElement
			).overflowY,
		}));

		expect(scroll.document).toBe(scroll.viewport);
		expect(scroll.overflow).toBe('auto');
		expect(scroll.stageScrolls).toBe(true);
		expect(scroll.captionScroll).toBe('visible');
	});

	test('at 390 the order is orb, caption, panel', async ({ page }) => {
		await interceptAsk(page, (route) =>
			respondWith(route, 200, fitFixture)
		);
		await openAsk(page, 390, 844);
		await submitQuestion(page, 'Does this posting fit?');
		await expect(page.locator('.fit')).toBeVisible({ timeout: 10_000 });

		const tops = await page.evaluate(() => {
			const box = (selector: string) =>
				(
					document.querySelector(selector) as HTMLElement
				).getBoundingClientRect().top;

			return {
				orb: box('.orb'),
				cap: box('.cap'),
				panel: box('.fit'),
			};
		});

		expect(tops.orb).toBeLessThan(tops.cap);
		expect(tops.cap).toBeLessThan(tops.panel);
	});
});

test.describe('theme', () => {
	for (const theme of THEMES) {
		test(`the orb draws in the ${theme} ink`, async ({ page }) => {
			await openAskWithTheme(page, theme);

			const stats = await page.evaluate(() => {
				const canvas = document.querySelector(
					'canvas.orb'
				) as HTMLCanvasElement;
				const context = canvas.getContext(
					'2d'
				) as CanvasRenderingContext2D;
				const data = context.getImageData(
					0,
					0,
					canvas.width,
					canvas.height
				).data;

				let painted = 0;
				let alpha = 0;

				for (let index = 3; index < data.length; index += 4) {
					if (data[index] > 0) {
						painted += 1;
						alpha += data[index];
					}
				}

				return { painted, mean: painted ? alpha / painted : 0 };
			});

			expect(stats.painted).toBeGreaterThan(200);
			expect(stats.mean).toBeGreaterThan(20);
		});
	}
});

test.describe('motion', () => {
	test.use({ reducedMotion: 'reduce' });

	test('the orb holds one static frame per state', async ({ page }) => {
		await openAsk(page);

		const read = () =>
			page.evaluate(() => {
				const canvas = document.querySelector(
					'canvas.orb'
				) as HTMLCanvasElement;
				return canvas.toDataURL();
			});

		// The first layout pass draws once and the resize observer draws once
		// more, so the comparison starts after both have landed.
		await settleFrames(page);
		await page.waitForTimeout(100);

		const first = await read();
		await settleFrames(page);
		const second = await read();

		expect(second).toBe(first);
	});

	test('a state change draws a different static frame', async ({ page }) => {
		await openAsk(page);
		await settleFrames(page);

		const read = () =>
			page.evaluate(() =>
				(
					document.querySelector('canvas.orb') as HTMLCanvasElement
				).toDataURL()
			);

		const idle = await read();

		await interceptAsk(page, (route) =>
			respondWith(route, 200, answerFixture)
		);
		await submitQuestion(page, 'What is your current role?');
		await expect(page.locator('.status')).toHaveAttribute(
			'data-word',
			'thinking'
		);
		await settleFrames(page);

		expect(await read()).not.toBe(idle);
	});

	test('a dark OS ramp repaints the orb with no stored theme', async ({
		page,
	}) => {
		await openAsk(page);

		expect(
			await page.locator('html').getAttribute('data-theme')
		).toBeNull();
		expect(await orbInk(page)).toBe(await token(page, '--ink'));

		const light = await orbInk(page);

		await page.emulateMedia({ colorScheme: 'dark' });
		await settleFrames(page);

		const dark = await orbInk(page);

		expect(dark).not.toBe(light);
		expectSameColour(dark, await token(page, '--ink'));
	});

	test('a theme flip repaints the orb', async ({ page }) => {
		await openAskWithTheme(page, 'light');

		const before = await page.evaluate(() => {
			const canvas = document.querySelector(
				'canvas.orb'
			) as HTMLCanvasElement;
			return canvas.toDataURL().slice(-64);
		});

		await page.locator('button[data-theme-toggle]').click();
		await expect(page.locator('html')).toHaveAttribute(
			'data-theme',
			'dark'
		);
		await settleFrames(page);

		const after = await page.evaluate(() => {
			const canvas = document.querySelector(
				'canvas.orb'
			) as HTMLCanvasElement;
			return canvas.toDataURL().slice(-64);
		});

		expect(after).not.toBe(before);
	});

	test('every stage transition is off', async ({ page }) => {
		await openAsk(page);

		const durations = await page.evaluate(() => {
			const read = (selector: string) =>
				getComputedStyle(
					document.querySelector(selector) as HTMLElement
				).transitionDuration;

			return {
				stage: read('.stage'),
				orb: read('.orb'),
			};
		});

		expect(Number.parseFloat(durations.stage)).toBeLessThan(0.01);
		expect(Number.parseFloat(durations.orb)).toBeLessThan(0.01);
	});
});

test.describe('reduced motion, changed while open', () => {
	test('the orb stops and starts with the setting', async ({ page }) => {
		await openAsk(page);

		const read = () =>
			page.evaluate(() =>
				(
					document.querySelector('canvas.orb') as HTMLCanvasElement
				).toDataURL()
			);

		const moving = [
			await read(),
			await page.waitForTimeout(220).then(read),
			await page.waitForTimeout(220).then(read),
		];

		expect(new Set(moving).size).toBeGreaterThan(1);

		await page.emulateMedia({ reducedMotion: 'reduce' });
		await settleFrames(page);
		await page.waitForTimeout(80);

		const still = [await read(), await page.waitForTimeout(220).then(read)];

		expect(new Set(still).size).toBe(1);
	});
});

test.describe('no javascript', () => {
	test.use({ javaScriptEnabled: false });

	test('the prompt and the fallback are visible', async ({ page }) => {
		await page.goto('/ask/');

		await expect(page.getByLabel('Ask a question')).toBeVisible();
		// Playwright's text engine skips noscript content even when scripting is
		// off, so the note is read from the element itself.
		await expect(page.locator('noscript p')).toContainText(
			'The agent needs JavaScript. Email contact@vansiriso.uk instead.'
		);
	});
});
