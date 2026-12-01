import { describe, expect, it } from 'vitest';
import { ALLOWED_SOURCE_HREFS, LIMITS } from './contract';
import { evidenceHref, FACT_IDS, FACTS, resolveSources } from './corpus';

const ALLOWED = new Set<string>(ALLOWED_SOURCE_HREFS);
const ALL_TEXT = FACTS.map((fact) => fact.text).join(' ');
const ALL_NAMES = FACTS.map((fact) => `${fact.label} ${fact.text}`)
	.join(' ')
	.toLowerCase();

describe('FACTS', () => {
	it('links every fact to an allowed href', () => {
		for (const fact of FACTS) {
			expect(ALLOWED.has(fact.href)).toBe(true);
		}
	});

	it('keeps ids unique and kebab-case', () => {
		const ids = FACTS.map((fact) => fact.id);

		expect(new Set(ids).size).toBe(ids.length);

		for (const id of ids) {
			expect(id).toMatch(/^[a-z0-9-]+$/);
		}
	});

	it('derives FACT_IDS from FACTS in order', () => {
		expect(FACT_IDS).toEqual(FACTS.map((fact) => fact.id));
	});

	it('writes plain text with no links, markup, or markdown', () => {
		for (const fact of FACTS) {
			expect(fact.text).not.toMatch(/https?:\/\//);
			expect(fact.text).not.toMatch(/<[a-z/]/i);
			expect(fact.text).not.toMatch(/\*\*|__|\[[^\]]*\]\(/);
			expect(fact.text.length).toBeGreaterThan(0);
		}
	});

	it('carries the current work figures from content/work.ts', () => {
		for (const figure of [
			'28.1%',
			'832k',
			'390k',
			'450k',
			'30%',
			'600k',
			'$14k',
		]) {
			expect(ALL_TEXT).toContain(figure);
		}
	});

	it('names every employer in the work history', () => {
		for (const employer of [
			'Atlassian',
			'Walmart',
			'Synchrony',
			'Meta',
			'Edgewell',
		]) {
			expect(ALL_NAMES).toContain(employer.toLowerCase());
		}
	});
});

describe('resolveSources', () => {
	it('maps known ids, drops unknown ids, and de-duplicates', () => {
		const sources = resolveSources([
			'work-atlassian',
			'missing',
			'work-atlassian',
		]);

		expect(sources).toEqual([
			{ label: 'work · atlassian', href: '/#work' },
		]);
	});

	it('caps at LIMITS.sources', () => {
		expect(
			resolveSources(Array(6).fill('work-atlassian')).length
		).toBeLessThanOrEqual(LIMITS.sources);
		expect(resolveSources(FACT_IDS.slice(0, 6))).toHaveLength(
			LIMITS.sources
		);
	});

	it('returns no sources for an empty list', () => {
		expect(resolveSources([])).toEqual([]);
	});
});

describe('evidenceHref', () => {
	it('returns the href for a known id', () => {
		expect(evidenceHref('work-walmart')).toBe('/#work');
	});

	it('returns undefined for an unknown id', () => {
		expect(evidenceHref('missing')).toBeUndefined();
	});
});
