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
