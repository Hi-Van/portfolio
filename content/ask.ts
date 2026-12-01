/** The three openers a reader sees before the first question. */
export const ASK_STARTERS = [
	'What did you ship at Walmart?',
	'Show me the retention numbers.',
	'How is this site built?',
] as const;

/** What the caption says when the Worker cannot answer. */
export const ASK_FAILURE = {
	offline: 'I could not reach the agent. Check the connection and ask again.',
	'rate-limited': 'That is a lot of questions at once. Give it a minute.',
	timeout: 'The agent took too long to answer. Ask again.',
	server: 'The agent could not answer that. Ask again.',
	'bad-response': 'The agent sent something I could not read. Ask again.',
} as const;
