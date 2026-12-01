import { describe, expect, it } from 'vitest';
import {
	ALLOWED_SOURCE_HREFS,
	type AnswerPayload,
	LIMITS,
	parseAnswerPayload,
	parseAskResponse,
} from './contract';

const answer = {
	kind: 'answer',
	paragraphs: ['Software Engineer II, Growth at Atlassian.'],
	sources: [{ label: 'work · atlassian', href: '/#work' }],
	followUps: ['What is the strongest system you have built?'],
} as const;

const fit = {
	kind: 'fit',
	intro: ['Read one page.'],
	tool: 'read 1 page',
	score: 7,
	total: 9,
	role: 'Senior Engineer',
	org: 'Linear',
	rows: [
		{
			status: 'met',
			requirement: 'TypeScript',
			evidence: 'work · atlassian',
			href: '/#work',
		},
	],
	foot: 'One gap.',
	assumed: null,
	closing: [],
	sources: [],
	followUps: [],
} as const;

function accepted(input: unknown): AnswerPayload {
	const result = parseAnswerPayload(input);
	if (!result.ok) {
		throw new Error(result.error);
	}
	return result.value;
}

function acceptedAnswer(input: unknown) {
	const payload = accepted(input);
	if (payload.kind !== 'answer') {
		throw new Error('expected an answer payload');
	}
	return payload;
}

function acceptedFit(input: unknown) {
	const payload = accepted(input);
	if (payload.kind !== 'fit') {
		throw new Error('expected a fit payload');
	}
	return payload;
}

function rejected(input: unknown): boolean {
	return parseAnswerPayload(input).ok === false;
}

describe('parseAnswerPayload: accepted', () => {
	it('accepts an answer payload', () => {
		expect(accepted(answer)).toEqual(answer);
	});

	it('accepts a fit payload', () => {
		expect(accepted(fit)).toEqual(fit);
	});

	it('accepts a refusal payload', () => {
		expect(
			accepted({
				kind: 'refusal',
				paragraphs: ['Not on the site.'],
				sources: [],
				followUps: [],
			})
		).toEqual({
			kind: 'refusal',
			paragraphs: ['Not on the site.'],
			sources: [],
			followUps: [],
		});
	});

	it('trims every paragraph', () => {
		expect(
			acceptedAnswer({ ...answer, paragraphs: ['  spaced  '] })
		).toEqual({
			...answer,
			paragraphs: ['spaced'],
		});
	});

	it('collapses runs of whitespace to one space', () => {
		expect(
			acceptedAnswer({ ...answer, paragraphs: ['one  two\n\tthree'] })
				.paragraphs
		).toEqual(['one two three']);
	});

	it('accepts every allowed source href', () => {
		for (const href of ALLOWED_SOURCE_HREFS) {
			expect(
				acceptedAnswer({
					...answer,
					sources: [{ label: 'site', href }],
				}).sources
			).toEqual([{ label: 'site', href }]);
		}
	});

	it('keeps the optional fit href only when it is allowed', () => {
		const payload = acceptedFit({
			...fit,
			rows: [
				{
					status: 'partial',
					requirement: 'Kubernetes',
					evidence: 'No production Kubernetes.',
					href: '/#stack',
				},
			],
		});

		expect(payload.rows[0].href).toBe('/#stack');
	});

	it('turns an empty assumed string into null', () => {
		expect(acceptedFit({ ...fit, assumed: '' }).assumed).toBeNull();
		expect(acceptedFit({ ...fit, assumed: '   ' }).assumed).toBeNull();
		expect(acceptedFit({ ...fit, assumed: undefined }).assumed).toBeNull();
	});

	it('keeps an assumed string', () => {
		expect(
			acceptedFit({ ...fit, assumed: '  Remote only.  ' }).assumed
		).toBe('Remote only.');
	});

	it('keeps an emoji surrogate pair', () => {
		expect(
			acceptedAnswer({ ...answer, paragraphs: ['Built 👍'] }).paragraphs
		).toEqual(['Built 👍']);
	});

	it('accepts a gap row without an href', () => {
		const payload = acceptedFit({
			...fit,
			rows: [
				{
					status: 'gap',
					requirement: 'Kubernetes',
					evidence: 'No production Kubernetes.',
				},
			],
		});

		expect(payload.rows[0]).toEqual({
			status: 'gap',
			requirement: 'Kubernetes',
			evidence: 'No production Kubernetes.',
		});
	});
});

describe('parseAnswerPayload: rejected', () => {
	const cases: [string, unknown][] = [
		['an unknown kind', { ...answer, kind: 'html' }],
		['a missing kind', { paragraphs: [], sources: [], followUps: [] }],
		['no paragraphs', { ...answer, paragraphs: [] }],
		['an empty paragraph', { ...answer, paragraphs: [''] }],
		[
			'a whitespace-only paragraph',
			{ ...answer, paragraphs: ['  \n\t  '] },
		],
		['too many paragraphs', { ...answer, paragraphs: Array(7).fill('x') }],
		[
			'a paragraph over the character limit',
			{ ...answer, paragraphs: ['x'.repeat(LIMITS.paragraphChars + 1)] },
		],
		['a non-string paragraph', { ...answer, paragraphs: [7] }],
		[
			'a paragraph with a control character',
			{ ...answer, paragraphs: ['a\u0000b'] },
		],
		[
			'a paragraph with a right-to-left override',
			{ ...answer, paragraphs: ['a\u202Eb'] },
		],
		[
			'a paragraph with a zero-width space',
			{ ...answer, paragraphs: ['a\u200Bb'] },
		],
		[
			'a paragraph with a lone surrogate',
			{ ...answer, paragraphs: ['a\ud800'] },
		],
		[
			'a source href outside the allowlist',
			{
				...answer,
				sources: [{ label: 'evil', href: 'https://evil.example' }],
			},
		],
		[
			'a mailto href with a different address',
			{
				...answer,
				sources: [{ label: 'evil', href: 'mailto:evil@example.com' }],
			},
		],
		[
			'an empty source label',
			{ ...answer, sources: [{ label: ' ', href: '/#work' }] },
		],
		[
			'too many sources',
			{
				...answer,
				sources: Array(LIMITS.sources + 1).fill(answer.sources[0]),
			},
		],
		[
			'too many follow-ups',
			{ ...answer, followUps: Array(LIMITS.followUps + 1).fill('x') },
		],
		[
			'a follow-up over the character limit',
			{ ...answer, followUps: ['x'.repeat(LIMITS.followUpChars + 1)] },
		],
		['an empty follow-up', { ...answer, followUps: [''] }],
		['a score above the total', { ...fit, score: 4, total: 3 }],
		['a total below one', { ...fit, score: 0, total: 0 }],
		['a negative score', { ...fit, score: -1 }],
		['a non-integer score', { ...fit, score: 1.5 }],
		[
			'a score above the limit',
			{ ...fit, score: LIMITS.score + 1, total: LIMITS.score + 1 },
		],
		[
			'an unknown row status',
			{
				...fit,
				rows: [{ status: 'maybe', requirement: 'x', evidence: 'x' }],
			},
		],
		[
			'a gap row with an href',
			{
				...fit,
				rows: [
					{
						status: 'gap',
						requirement: 'x',
						evidence: 'x',
						href: '/#work',
					},
				],
			},
		],
		[
			'too many rows',
			{ ...fit, rows: Array(LIMITS.fitRows + 1).fill(fit.rows[0]) },
		],
		[
			'a row field over the character limit',
			{
				...fit,
				rows: [
					{
						status: 'met',
						requirement: 'x'.repeat(LIMITS.rowChars + 1),
						evidence: 'x',
					},
				],
			},
		],
		[
			'an empty requirement',
			{
				...fit,
				rows: [{ status: 'met', requirement: '', evidence: 'x' }],
			},
		],
		[
			'a row href outside the allowlist',
			{
				...fit,
				rows: [
					{
						status: 'met',
						requirement: 'x',
						evidence: 'x',
						href: 'https://evil.example',
					},
				],
			},
		],
		['an empty tool', { ...fit, tool: '  ' }],
		[
			'a tool over the character limit',
			{ ...fit, tool: 'x'.repeat(LIMITS.toolChars + 1) },
		],
		['an empty foot', { ...fit, foot: '' }],
		[
			'a foot over the character limit',
			{ ...fit, foot: 'x'.repeat(LIMITS.footChars + 1) },
		],
		['an empty role', { ...fit, role: '' }],
		[
			'a role over the character limit',
			{ ...fit, role: 'x'.repeat(LIMITS.roleChars + 1) },
		],
		['an empty org', { ...fit, org: '' }],
		[
			'an org over the character limit',
			{ ...fit, org: 'x'.repeat(LIMITS.orgChars + 1) },
		],
		['an assumed value that is not a string', { ...fit, assumed: 7 }],
		['too many intro paragraphs', { ...fit, intro: Array(7).fill('x') }],
		[
			'too many closing paragraphs',
			{ ...fit, closing: Array(7).fill('x') },
		],
		['an unknown top-level key', { ...answer, extra: true }],
		['an unknown top-level key on a fit', { ...fit, extra: true }],
		['null', null],
		['an array', [answer]],
		['a string', 'answer'],
	];

	it.each(cases)('rejects %s', (_name, input) => {
		expect(rejected(input)).toBe(true);
	});

	it('reports a reason for a rejection', () => {
		const result = parseAnswerPayload({ ...answer, kind: 'html' });
		expect(result.ok).toBe(false);
		if (!result.ok) {
			expect(result.error.length).toBeGreaterThan(0);
		}
	});
});

describe('parseAskResponse', () => {
	it('accepts an id and a payload', () => {
		expect(parseAskResponse({ id: 'turn-1', payload: answer })).toEqual({
			ok: true,
			value: { id: 'turn-1', payload: answer },
		});
	});

	it('trims the id', () => {
		expect(parseAskResponse({ id: '  turn-1  ', payload: answer })).toEqual(
			{
				ok: true,
				value: { id: 'turn-1', payload: answer },
			}
		);
	});

	const cases: [string, unknown][] = [
		['an empty id', { id: '', payload: answer }],
		['a whitespace-only id', { id: '   ', payload: answer }],
		[
			'an id over the character limit',
			{ id: 'x'.repeat(LIMITS.idChars + 1), payload: answer },
		],
		['a missing id', { payload: answer }],
		['a missing payload', { id: 'turn-1' }],
		[
			'an invalid payload',
			{ id: 'turn-1', payload: { ...answer, kind: 'html' } },
		],
		[
			'an unknown top-level key',
			{ id: 'turn-1', payload: answer, extra: true },
		],
		['null', null],
		['a string', 'turn-1'],
	];

	it.each(cases)('rejects %s', (_name, input) => {
		expect(parseAskResponse(input).ok).toBe(false);
	});
});

describe('parseAnswerPayload: figures', () => {
	const figures = {
		kind: 'figures',
		intro: ['Three numbers.'],
		figures: [
			{ value: '832,000', label: 'extra page views in one quarter' },
			{ value: '28.1%', label: 'higher D1 to D6 retention' },
		],
		note: 'The page-view figure is a sum of per-experiment lifts.',
		closing: [],
		sources: [{ label: 'band · results', href: '/#top' }],
		followUps: ['How was the 28.1% measured?'],
	} as const;

	it('accepts a figures payload', () => {
		const payload = accepted(figures);

		expect(payload.kind).toBe('figures');

		if (payload.kind !== 'figures') {
			throw new Error('expected a figures payload');
		}

		expect(payload.figures[1]).toEqual({
			value: '28.1%',
			label: 'higher D1 to D6 retention',
		});
	});

	it('accepts an empty figures list', () => {
		expect(accepted({ ...figures, figures: [] }).kind).toBe('figures');
	});

	const rejected: [string, unknown][] = [
		[
			'too many figures',
			{
				...figures,
				figures: Array.from({ length: LIMITS.figures + 1 }, () => ({
					value: '1',
					label: 'x',
				})),
			},
		],
		[
			'a figure value over the limit',
			{
				...figures,
				figures: [
					{
						value: 'x'.repeat(LIMITS.figureValueChars + 1),
						label: 'x',
					},
				],
			},
		],
		[
			'a figure with an extra key',
			{
				...figures,
				figures: [{ value: '1', label: 'x', href: '/#work' }],
			},
		],
		['a missing note', { ...figures, note: '' }],
		['a missing figures array', { ...figures, figures: undefined }],
		['an unknown key', { ...figures, paragraphs: [] }],
	];

	it.each(rejected)('rejects %s', (_name, input) => {
		expect(parseAnswerPayload(input).ok).toBe(false);
	});
});
