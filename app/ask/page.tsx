import type { Metadata } from 'next';
import { AskPage } from '@/components/ask/ask-page';
import { SiteHeader } from '@/components/site-header';

export const metadata: Metadata = {
	title: 'Ask · Vanouphon Sirisouk',
	description:
		'Ask my site a question. It answers out loud, captions what it says, and checks a job posting against what is written here.',
};

export default function Page() {
	return (
		<>
			<SiteHeader />
			<main
				id="main"
				tabIndex={-1}
				className="ask voice-page mt-[calc(var(--bar-top)_+_var(--bar-h)_+_16px)] flex h-[calc(100dvh_-_var(--bar-top)_-_var(--bar-h)_-_32px)] flex-col"
			>
				<AskPage />
			</main>
		</>
	);
}
