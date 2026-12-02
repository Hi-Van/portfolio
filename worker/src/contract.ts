export const ALLOWED_SOURCE_HREFS = [
	'/#about',
	'/#stack',
	'/#work',
	'/#top',
	'mailto:contact@vansiriso.uk',
] as const;

export type AllowedHref = (typeof ALLOWED_SOURCE_HREFS)[number];
export type FitStatus = 'met' | 'partial' | 'gap';
export type Source = { label: string; href: AllowedHref };
export type Figure = { value: string; label: string };
export type FitRow = {
	status: FitStatus;
	requirement: string;
	evidence: string;
	href?: AllowedHref;
};
export type ChatTurn = { role: 'user' | 'assistant'; content: string };

export type AnswerPayload =
	| {
			kind: 'answer';
			paragraphs: string[];
			sources: Source[];
			followUps: string[];
	  }
	| {
			kind: 'fit';
			intro: string[];
			tool: string;
			score: number;
			total: number;
			role: string;
			org: string;
			rows: FitRow[];
			foot: string;
			assumed: string | null;
			closing: string[];
			sources: Source[];
			followUps: string[];
	  }
	| {
			kind: 'figures';
			intro: string[];
			figures: Figure[];
			note: string;
			closing: string[];
			sources: Source[];
			followUps: string[];
	  }
	| {
			kind: 'refusal';
			paragraphs: string[];
			sources: Source[];
			followUps: string[];
	  };

export type AskResponse = { id: string; payload: AnswerPayload };
export type ParseResult<T> =
	| { ok: true; value: T }
	| { ok: false; error: string };

export const LIMITS = {
	paragraphs: 6,
	paragraphChars: 600,
	sources: 4,
	followUps: 3,
	followUpChars: 120,
	fitRows: 12,
	rowChars: 160,
	figures: 6,
	figureValueChars: 14,
	figureLabelChars: 120,
	noteChars: 400,
	toolChars: 160,
	footChars: 400,
	roleChars: 120,
	orgChars: 120,
	score: 20,
	idChars: 64,
} as const;

const ALLOWED_HREFS = new Set<string>(ALLOWED_SOURCE_HREFS);

const REJECTED_RANGES: readonly (readonly [number, number])[] = [
	[0x00, 0x08],
	[0x0e, 0x1f],
	[0x7f, 0x9f],
	[0x200b, 0x200f],
	[0x202a, 0x202e],
	[0x2066, 0x2069],
];

function isRejectedCodeUnit(code: number): boolean {
	return REJECTED_RANGES.some(([min, max]) => code >= min && code <= max);
}

/**
 * Reject control, bidi, zero-width, and unpaired-surrogate characters.
 * Whitespace controls (\t, \n, \r, \f, \v) are already collapsed to a space by
 * `normalizeText`, so anything left in these ranges is unexpected input.
 * Surrogate pairs are kept, so emoji and other astral characters pass.
 */
function hasUnsafeChar(value: string): boolean {
	for (let index = 0; index < value.length; index += 1) {
		const code = value.charCodeAt(index);

		if (isRejectedCodeUnit(code)) {
			return true;
		}

		if (code >= 0xd800 && code <= 0xdbff) {
			const low = value.charCodeAt(index + 1);

			if (!(low >= 0xdc00 && low <= 0xdfff)) {
				return true;
			}

			index += 1;
			continue;
		}

		if (code >= 0xdc00 && code <= 0xdfff) {
			return true;
		}
	}

	return false;
}

const ANSWER_KEYS = ['kind', 'paragraphs', 'sources', 'followUps'] as const;

const FIT_KEYS = [
	'kind',
	'intro',
	'tool',
	'score',
	'total',
	'role',
	'org',
	'rows',
	'foot',
	'assumed',
	'closing',
	'sources',
	'followUps',
] as const;

const FIGURE_KEYS = ['value', 'label'] as const;

const FIGURES_KEYS = [
	'kind',
	'intro',
	'figures',
	'note',
	'closing',
	'sources',
	'followUps',
] as const;

const RESPONSE_KEYS = ['id', 'payload'] as const;

function fail(error: string): { ok: false; error: string } {
	return { ok: false, error };
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(
	value: Record<string, unknown>,
	keys: readonly string[]
): boolean {
	return Object.keys(value).every((key) => keys.includes(key));
}

/**
 * Collapse whitespace runs to one space and trim. Empty strings and control
 * characters other than a space are rejected by `text`.
 */
function normalizeText(value: string): string {
	return value.replace(/\s+/g, ' ').trim();
}

function text(value: unknown, maxChars: number): string | null {
	if (typeof value !== 'string') {
		return null;
	}

	const clean = normalizeText(value);

	if (clean.length === 0 || clean.length > maxChars) {
		return null;
	}

	if (hasUnsafeChar(clean)) {
		return null;
	}

	return clean;
}

function textList(
	value: unknown,
	maxItems: number,
	maxChars: number,
	minItems: number
): string[] | null {
	if (!Array.isArray(value)) {
		return null;
	}

	if (value.length < minItems || value.length > maxItems) {
		return null;
	}

	const items: string[] = [];

	for (const item of value) {
		const clean = text(item, maxChars);

		if (clean === null) {
			return null;
		}

		items.push(clean);
	}

	return items;
}

function href(value: unknown): AllowedHref | null {
	if (typeof value !== 'string' || !ALLOWED_HREFS.has(value)) {
		return null;
	}

	return value as AllowedHref;
}

function parseSource(value: unknown): Source | null {
	if (!isRecord(value)) {
		return null;
	}

	const label = text(value.label, LIMITS.paragraphChars);
	const sourceHref = href(value.href);

	if (label === null || sourceHref === null) {
		return null;
	}

	return { label, href: sourceHref };
}

function parseSources(value: unknown): Source[] | null {
	if (!Array.isArray(value) || value.length > LIMITS.sources) {
		return null;
	}

	const sources: Source[] = [];

	for (const item of value) {
		const source = parseSource(item);

		if (source === null) {
			return null;
		}

		sources.push(source);
	}

	return sources;
}

function parseRow(value: unknown): FitRow | null {
	if (!isRecord(value)) {
		return null;
	}

	const status = value.status;

	if (status !== 'met' && status !== 'partial' && status !== 'gap') {
		return null;
	}

	const requirement = text(value.requirement, LIMITS.rowChars);
	const evidence = text(value.evidence, LIMITS.rowChars);

	if (requirement === null || evidence === null) {
		return null;
	}

	if (value.href !== undefined && value.href !== null) {
		const rowHref = href(value.href);

		if (rowHref === null || status === 'gap') {
			return null;
		}

		return { status, requirement, evidence, href: rowHref };
	}

	return { status, requirement, evidence };
}

function parseRows(value: unknown): FitRow[] | null {
	if (!Array.isArray(value) || value.length > LIMITS.fitRows) {
		return null;
	}

	const rows: FitRow[] = [];

	for (const item of value) {
		const row = parseRow(item);

		if (row === null) {
			return null;
		}

		rows.push(row);
	}

	return rows;
}

function parseFigure(value: unknown): Figure | null {
	if (!isRecord(value) || !hasOnlyKeys(value, FIGURE_KEYS)) {
		return null;
	}

	const figureValue = text(value.value, LIMITS.figureValueChars);
	const label = text(value.label, LIMITS.figureLabelChars);

	if (figureValue === null || label === null) {
		return null;
	}

	return { value: figureValue, label };
}

function parseFigures(value: unknown): Figure[] | null {
	// A card with no rows is a 556px empty box, so zero figures is a rejection,
	// not a payload the panel can render.
	if (
		!Array.isArray(value) ||
		value.length < 1 ||
		value.length > LIMITS.figures
	) {
		return null;
	}

	const figures: Figure[] = [];

	for (const item of value) {
		const figure = parseFigure(item);

		if (figure === null) {
			return null;
		}

		figures.push(figure);
	}

	return figures;
}

function integer(value: unknown, min: number, max: number): number | null {
	if (
		typeof value !== 'number' ||
		!Number.isInteger(value) ||
		value < min ||
		value > max
	) {
		return null;
	}

	return value;
}

/**
 * `undefined` signals a rejected value. A trimmed empty string is not a
 * rejection: `assumed` is optional, so it becomes `null`.
 */
function parseAssumed(value: unknown): string | null | undefined {
	if (value === undefined || value === null) {
		return null;
	}

	if (typeof value !== 'string') {
		return undefined;
	}

	const clean = normalizeText(value);

	if (clean.length === 0) {
		return null;
	}

	if (clean.length > LIMITS.paragraphChars || hasUnsafeChar(clean)) {
		return undefined;
	}

	return clean;
}

function parseAnswer(
	input: Record<string, unknown>
): ParseResult<AnswerPayload> {
	const paragraphs = textList(
		input.paragraphs,
		LIMITS.paragraphs,
		LIMITS.paragraphChars,
		1
	);
	const sources = parseSources(input.sources);
	const followUps = textList(
		input.followUps,
		LIMITS.followUps,
		LIMITS.followUpChars,
		0
	);

	if (paragraphs === null) {
		return fail('payload: invalid paragraphs');
	}

	if (sources === null) {
		return fail('payload: invalid sources');
	}

	if (followUps === null) {
		return fail('payload: invalid follow-ups');
	}

	return {
		ok: true,
		value: { kind: 'answer', paragraphs, sources, followUps },
	};
}

function parseRefusal(
	input: Record<string, unknown>
): ParseResult<AnswerPayload> {
	const paragraphs = textList(
		input.paragraphs,
		LIMITS.paragraphs,
		LIMITS.paragraphChars,
		1
	);
	const sources = parseSources(input.sources);
	const followUps = textList(
		input.followUps,
		LIMITS.followUps,
		LIMITS.followUpChars,
		0
	);

	if (paragraphs === null) {
		return fail('payload: invalid paragraphs');
	}

	if (sources === null) {
		return fail('payload: invalid sources');
	}

	if (followUps === null) {
		return fail('payload: invalid follow-ups');
	}

	return {
		ok: true,
		value: { kind: 'refusal', paragraphs, sources, followUps },
	};
}

function parseFit(input: Record<string, unknown>): ParseResult<AnswerPayload> {
	const intro = textList(
		input.intro,
		LIMITS.paragraphs,
		LIMITS.paragraphChars,
		0
	);
	const tool = text(input.tool, LIMITS.toolChars);
	const score = integer(input.score, 0, LIMITS.score);
	const total = integer(input.total, 1, LIMITS.score);
	const role = text(input.role, LIMITS.roleChars);
	const org = text(input.org, LIMITS.orgChars);
	const rows = parseRows(input.rows);
	const foot = text(input.foot, LIMITS.footChars);
	const assumed = parseAssumed(input.assumed);
	const closing = textList(
		input.closing,
		LIMITS.paragraphs,
		LIMITS.paragraphChars,
		0
	);
	const sources = parseSources(input.sources);
	const followUps = textList(
		input.followUps,
		LIMITS.followUps,
		LIMITS.followUpChars,
		0
	);

	if (intro === null) {
		return fail('payload: invalid intro');
	}

	if (tool === null) {
		return fail('payload: invalid tool');
	}

	if (score === null || total === null) {
		return fail('payload: invalid score');
	}

	if (score > total) {
		return fail('payload: score exceeds total');
	}

	if (role === null) {
		return fail('payload: invalid role');
	}

	if (org === null) {
		return fail('payload: invalid org');
	}

	if (rows === null) {
		return fail('payload: invalid rows');
	}

	if (foot === null) {
		return fail('payload: invalid foot');
	}

	if (assumed === undefined) {
		return fail('payload: invalid assumed');
	}

	if (closing === null) {
		return fail('payload: invalid closing');
	}

	if (sources === null) {
		return fail('payload: invalid sources');
	}

	if (followUps === null) {
		return fail('payload: invalid follow-ups');
	}

	return {
		ok: true,
		value: {
			kind: 'fit',
			intro,
			tool,
			score,
			total,
			role,
			org,
			rows,
			foot,
			assumed,
			closing,
			sources,
			followUps,
		},
	};
}

function parseFiguresPayload(
	input: Record<string, unknown>
): ParseResult<AnswerPayload> {
	const intro = textList(
		input.intro,
		LIMITS.paragraphs,
		LIMITS.paragraphChars,
		0
	);
	const figures = parseFigures(input.figures);
	const note = text(input.note, LIMITS.noteChars);
	const closing = textList(
		input.closing,
		LIMITS.paragraphs,
		LIMITS.paragraphChars,
		0
	);
	const sources = parseSources(input.sources);
	const followUps = textList(
		input.followUps,
		LIMITS.followUps,
		LIMITS.followUpChars,
		0
	);

	if (intro === null) {
		return fail('payload: invalid intro');
	}

	if (figures === null) {
		return fail('payload: invalid figures');
	}

	if (note === null) {
		return fail('payload: invalid note');
	}

	if (closing === null) {
		return fail('payload: invalid closing');
	}

	if (sources === null) {
		return fail('payload: invalid sources');
	}

	if (followUps === null) {
		return fail('payload: invalid follow-ups');
	}

	return {
		ok: true,
		value: {
			kind: 'figures',
			intro,
			figures,
			note,
			closing,
			sources,
			followUps,
		},
	};
}

export function parseAnswerPayload(input: unknown): ParseResult<AnswerPayload> {
	if (!isRecord(input)) {
		return fail('payload: expected an object');
	}

	if (input.kind === 'answer') {
		if (!hasOnlyKeys(input, ANSWER_KEYS)) {
			return fail('payload: unknown key');
		}

		return parseAnswer(input);
	}

	if (input.kind === 'refusal') {
		if (!hasOnlyKeys(input, ANSWER_KEYS)) {
			return fail('payload: unknown key');
		}

		return parseRefusal(input);
	}

	if (input.kind === 'figures') {
		if (!hasOnlyKeys(input, FIGURES_KEYS)) {
			return fail('payload: unknown key');
		}

		return parseFiguresPayload(input);
	}

	if (input.kind === 'fit') {
		if (!hasOnlyKeys(input, FIT_KEYS)) {
			return fail('payload: unknown key');
		}

		return parseFit(input);
	}

	return fail('payload: unknown kind');
}

export function parseAskResponse(input: unknown): ParseResult<AskResponse> {
	if (!isRecord(input)) {
		return fail('response: expected an object');
	}

	if (!hasOnlyKeys(input, RESPONSE_KEYS)) {
		return fail('response: unknown key');
	}

	const id = text(input.id, LIMITS.idChars);

	if (id === null) {
		return fail('response: invalid id');
	}

	const payload = parseAnswerPayload(input.payload);

	if (!payload.ok) {
		return payload;
	}

	return { ok: true, value: { id, payload: payload.value } };
}
