import type { AnswerPayload } from '../../worker/src/contract';

/** A response body exactly as `POST /ask` returns it. */
export type AskFixture = { id: string; payload: AnswerPayload };

export const ANSWER_TEXT =
	'Software Engineer II on Growth at Atlassian, in New York, since June 2025.';

export const answerFixture: AskFixture = {
	id: 'ans-role',
	payload: {
		kind: 'answer',
		paragraphs: [ANSWER_TEXT],
		sources: [{ label: 'work · atlassian', href: '/#work' }],
		followUps: [],
	},
};

const LONG_PARAGRAPH =
	`${'The cleanup service merged duplicate marketplace rows before they reached the seller surfaces, and the measured result held at the load the team tested. '.repeat(6)}`.slice(
		0,
		590
	);

export const longAnswerFixture: AskFixture = {
	id: 'ans-long',
	payload: {
		kind: 'answer',
		paragraphs: [1, 2, 3, 4, 5, 6].map(
			(index) => `${index}. ${LONG_PARAGRAPH}`
		),
		sources: [],
		followUps: [],
	},
};

const WIDE_PARAGRAPH = 'A'.repeat(500);

export const wideAnswerFixture: AskFixture = {
	id: 'ans-wide',
	payload: {
		kind: 'answer',
		paragraphs: [`${WIDE_PARAGRAPH} one`, `${WIDE_PARAGRAPH} two`],
		sources: [],
		followUps: [],
	},
};

/**
 * A full fit card: nine rows, seven met, one partial, one gap. `score` is the
 * met count the Worker recomputes from the rows, not a number the model sends.
 */
const FIT_PAYLOAD: Extract<AnswerPayload, { kind: 'fit' }> = {
	kind: 'fit',
	intro: [
		'I read the posting and compared it with the work on the site. Seven of the nine requirements are things I can point at, one is partly there, and one is not on the site at all.',
	],
	tool: 'read 1 page · 9 requirements found · checked against 5 roles',
	score: 7,
	total: 9,
	role: 'Senior Software Engineer, Platform',
	org: 'Linear · remote, US',
	rows: [
		{
			status: 'met',
			requirement: 'TypeScript and React on a product surface',
			evidence: 'work · atlassian',
			href: '/#work',
		},
		{
			status: 'met',
			requirement: 'Backend services in a typed language',
			evidence: 'work · walmart',
			href: '/#work',
		},
		{
			status: 'met',
			requirement: 'High volume data pipelines',
			evidence: 'work · walmart',
			href: '/#work',
		},
		{
			status: 'met',
			requirement: 'Observability and incident response',
			evidence: 'work · synchrony',
			href: '/#work',
		},
		{
			status: 'met',
			requirement: 'API design for other teams',
			evidence: 'work · synchrony',
			href: '/#work',
		},
		{
			status: 'met',
			requirement: 'Reviewing and unblocking other engineers',
			evidence: 'about · experience',
			href: '/#about',
		},
		{
			status: 'met',
			requirement: 'Shipping a design system in code',
			evidence: 'stack · frontend',
			href: '/#stack',
		},
		{
			status: 'partial',
			requirement: 'Event streaming at scale',
			evidence: 'stack · backend',
			href: '/#stack',
		},
		{
			status: 'gap',
			requirement: 'Running a service mesh in production',
			evidence: 'nothing on the site',
		},
	],
	foot: 'the level from their 5+ years line, which the site does not claim as a number.',
	assumed: 'Assumed',
	closing: [
		'If the mesh work is the core of the job, that is a fair reason to pass. If it is one layer among several, the four numbers above are the part worth reading.',
	],
	sources: [
		{ label: 'work · atlassian', href: '/#work' },
		{ label: 'work · walmart', href: '/#work' },
		{ label: 'stack · backend', href: '/#stack' },
	],
	followUps: [
		'What is the strongest system you have built?',
		'Show me the retention numbers.',
	],
};

export const fitFixture: AskFixture = { id: 'ans-fit', payload: FIT_PAYLOAD };

/** The same card with markup in the role and a requirement, which must stay text. */
export const boldFitFixture: AskFixture = {
	id: 'ans-fit-bold',
	payload: {
		...FIT_PAYLOAD,
		role: '<b>bold</b> not markup',
		rows: FIT_PAYLOAD.rows.map((row, index) =>
			index === 0
				? { ...row, requirement: 'types <b>bold</b> as text' }
				: row
		),
	},
};

export const xssFixture: AskFixture = {
	id: 'ans-xss',
	payload: {
		kind: 'answer',
		paragraphs: [
			'An answer containing <img src=x onerror=alert(1)> stays text.',
		],
		sources: [],
		followUps: [],
	},
};

export const figuresFixture: AskFixture = {
	id: 'ans-figures',
	payload: {
		kind: 'figures',
		intro: ['Three numbers, all from measured rollouts.'],
		figures: [
			{ value: '832,000', label: 'extra page views in one quarter' },
			{ value: '28.1%', label: 'higher D1 to D6 retention' },
			{ value: '450,000', label: 'records per second' },
		],
		note: 'The page-view figure is a sum of per-experiment lifts.',
		closing: [],
		sources: [{ label: 'work · walmart', href: '/#work' }],
		followUps: ['How was the 28.1% measured?'],
	},
};
