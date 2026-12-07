import { About } from '@/components/about';
import { Footer } from '@/components/footer';
import { Hero } from '@/components/hero';
import { Shell } from '@/components/primitives/shell';
import { ProofBand } from '@/components/proof-band';
import { SiteHeader } from '@/components/site-header';
import { Stack } from '@/components/stack';
import { Work } from '@/components/work';

export default function Page() {
	return (
		<>
			<SiteHeader />
			<main id="main" tabIndex={-1}>
				<Hero />
				<Shell>
					<ProofBand />
				</Shell>
				<About />
				<Stack />
				<Work />
			</main>
			<Footer />
		</>
	);
}
