import type { AllowedHref, Source } from './contract';
import { LIMITS } from './contract';

export type Fact = {
	id: string;
	label: string;
	href: AllowedHref;
	text: string;
};

/**
 * The fixed corpus the model may answer from. Every value is copied from the
 * rendered site in `content/` and the components that print it, not from the
 * concept's mock answer table, which uses employers and numbers this port does
 * not have. Keep each string a plain sentence: no markdown, no HTML, no URLs.
 *
 * The copy is duplicated here rather than imported because the worker bundles
 * on its own and `content/` pulls in React and the icon packages.
 */
export const FACTS = [
	{
		id: 'about-who',
		label: 'about',
		href: '/#about',
		text: 'Software Engineer II, Growth at Atlassian since June 2025. Four years across consumer goods, payments, retail data, and developer tools. Focus: product data, authoring platforms, growth engineering. New York, Eastern. B.S. Computer Science, UConn, 2023.',
	},
	{
		id: 'about-how',
		label: 'about · how this is built',
		href: '/#about',
		text: 'A static Next export with self-hosted fonts, no runtime, pixel figures, and a hand-drawn footer scene.',
	},
	{
		id: 'contact',
		label: 'contact',
		href: 'mailto:contact@vansiriso.uk',
		text: 'contact@vansiriso.uk is the reliable path.',
	},
	{
		id: 'work-atlassian',
		label: 'work · atlassian',
		href: '/#work',
		text: 'Software Engineer II, Growth, New York, Jun 2025 to now. 28.1% D1 to D6 retention, 10% more sign-ups, 832k page views, 40+ charts, and the frontend for AI recommendations on Atlassian.com.',
	},
	{
		id: 'work-walmart',
		label: 'work · walmart',
		href: '/#work',
		text: 'Software Engineer, Merchant Tools, Bentonville, Aug 2023 to May 2025. 390k submissions a day, 22% shorter sessions, 450k records a second, 30% faster queries, and $1,200 a year saved in storage.',
	},
	{
		id: 'work-synchrony',
		label: 'work · synchrony',
		href: '/#work',
		text: 'Software Engineer Intern, Account Services, Stamford, Sep 2022 to May 2023. Alerts service for 1M+ accounts, Kafka messages, 30% less alert work.',
	},
	{
		id: 'work-meta',
		label: 'work · meta',
		href: '/#work',
		text: 'Software Engineer Intern, AI T&C, New York, May 2022 to Aug 2022. 600k queries a second, 350% platform speed, 67% smaller build.',
	},
	{
		id: 'work-edgewell',
		label: 'work · edgewell',
		href: '/#work',
		text: 'System Engineer Intern, Milford, May 2021 to Jul 2021. $14k a year saved, 17% more test coverage, 20k queries a second.',
	},
	{
		id: 'work-note',
		label: 'work · summary',
		href: '/#work',
		text: 'Two roles and three internships, 2021 to now.',
	},
	{
		id: 'stack-frontend',
		label: 'stack · frontend',
		href: '/#stack',
		text: 'React, TypeScript, JavaScript, NodeJS, Express, HTML/CSS.',
	},
	{
		id: 'stack-backend',
		label: 'stack · backend',
		href: '/#stack',
		text: 'Java, Spring Boot, Python, C#, SQL, Kafka, GCP Pub/Sub, gRPC, AWS, GCP, Kubernetes, Docker, Postgres, Redis, MongoDB.',
	},
	{
		id: 'ask-limits',
		label: 'about · how this agent works',
		href: '/#about',
		text: 'The agent reads this site only. It does not guess. If a link cannot be opened, it says so and asks for the text instead.',
	},
] as const satisfies readonly Fact[];

export const FACT_IDS = FACTS.map((fact) => fact.id);

const FACTS_BY_ID = new Map<string, Fact>(FACTS.map((fact) => [fact.id, fact]));

/**
 * Maps model-chosen fact ids to the links the page may render. Unknown ids are
 * dropped, repeats collapse, and the list stops at the source cap.
 */
export function resolveSources(ids: string[]): Source[] {
	const seen = new Set<string>();
	const sources: Source[] = [];

	for (const id of ids) {
		if (sources.length >= LIMITS.sources) {
			break;
		}

		const fact = FACTS_BY_ID.get(id);

		if (fact === undefined || seen.has(id)) {
			continue;
		}

		seen.add(id);
		sources.push({ label: fact.label, href: fact.href });
	}

	return sources;
}

export function evidenceHref(id: string): AllowedHref | undefined {
	return FACTS_BY_ID.get(id)?.href;
}
