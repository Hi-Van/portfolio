import { PxlKitIcon } from '@pxlkit/core';
import { Arrow } from '@pxlkit/gamification';
import { CityFrieze } from '@/components/city-frieze';
import { Clock } from '@/components/clock';
import { PIXEL_ICON_PROPS } from '@/components/icons';
import { WavingFlagIcon } from '@/components/icons/waving-flag';
import { Shell } from '@/components/primitives/shell';
import { buttonVariants } from '@/components/ui/button';
import { SITE } from '@/content/site';
import { formatNow } from '@/lib/clock';
import { cn } from '@/lib/utils';

export function Hero() {
	// ponytail: the static export bakes the build time. No-JS readers see that
	// time until the next build. Upgrade: render the clock only after hydration
	// if exact time without JS ever matters.
	const initial = formatNow(new Date());

	return (
		<section
			className="hero relative flex min-h-[100dvh] flex-col pt-[116px] text-center max-[861px]:pt-[92px] [@media(max-height:760px)]:pt-5"
			aria-labelledby="hero-title"
		>
			<Shell as="div">
				<div className="eyebrow inline-flex h-8 items-center gap-[10px] rounded-chip border border-line-strong bg-panel pr-[13px] pl-[10px] text-small font-medium tracking-[-0.01em] text-copy max-[521px]:h-auto max-[521px]:min-h-[34px] max-[521px]:flex-wrap max-[521px]:justify-center max-[521px]:gap-y-px max-[521px]:px-[13px] max-[521px]:py-[7px] max-[521px]:text-center max-[521px]:text-[clamp(11px,calc((100vw_-_48px)/28.5),13px)] starting:opacity-0 starting:translate-y-2 transition-[opacity,translate] duration-300 ease-strong delay-0">
					<div className="inline-flex items-center gap-0.5">
						<WavingFlagIcon />
						<span>{SITE.location}</span>
					</div>
					<span
						className="eyebrow__sep h-3.5 w-px bg-line-strong"
						aria-hidden="true"
					/>
					<Clock initial={initial} />
				</div>

				<h1
					id="hero-title"
					className="mx-auto mt-[26px] max-w-[16ch] font-pixel text-[clamp(58px,7.1vw,100px)] leading-[1.06] font-normal tracking-normal [font-variation-settings:normal] [@media(max-height:760px)]:text-[min(84px,clamp(58px,7.1vw,100px))]"
				>
					{SITE.nameSegments.map((segment) =>
						segment.mark ? (
							<span
								className="hero__mark text-data"
								key={segment.text}
							>
								{segment.text}
							</span>
						) : (
							segment.text
						)
					)}
				</h1>

				{/* ponytail: "Right now" is editorial. Edit it when the role changes. */}
				<p className="hero__deck mx-auto mt-6 max-w-[54ch] text-lead text-copy max-[861px]:max-w-[46ch] [@media(max-height:760px)]:text-[17px] starting:opacity-0 starting:translate-y-2 transition-[opacity,translate] duration-300 ease-strong delay-[60ms]">
					{'Human visualizing '}
					<code className="rounded-secondary border border-line-strong bg-panel px-1.5 py-px font-pixel text-ink max-[861px]:text-[18px] max-[861px]:leading-[26.5px]">
						1&amp;0
					</code>
					{
						" for other humans. Right now I'm a software engineer on the growth team at "
					}
					<b className="font-medium text-ink">Atlassian</b>
					{'.'}
				</p>

				<div className="hero__actions mt-[30px] flex flex-wrap items-center justify-center gap-x-[14px] gap-y-3 max-[521px]:gap-x-3 max-[521px]:gap-y-2.5 print:hidden starting:opacity-0 starting:translate-y-2 transition-[opacity,translate] duration-300 ease-strong delay-[120ms]">
					{/* biome-ignore lint/a11y/useSemanticElements: the prototype's labelled link strip is a group, not a form fieldset */}
					<div
						className="socials socials--fill inline-flex rounded-control"
						role="group"
						aria-label="Elsewhere"
					>
						{SITE.socials.map((social, index) => {
							const Glyph = social.icon;

							return (
								<a
									className={cn(
										'inline-flex size-11 items-center justify-center border border-chip-line bg-ink text-paper transition-colors duration-[160ms] ease-out hover:relative hover:bg-[var(--social-hover)] focus-visible:relative focus-visible:outline-paper focus-visible:outline-offset-[-3px] first:rounded-l-control last:rounded-r-control',
										index > 0 && '-ml-px'
									)}
									href={social.href}
									key={social.label}
									rel={social.rel}
									aria-label={social.label}
								>
									<Glyph {...PIXEL_ICON_PROPS} />
								</a>
							);
						})}
					</div>

					<a
						className={buttonVariants({
							variant: 'line',
							size: 'control',
							className: 'btn btn--line',
						})}
						href={SITE.workLink}
					>
						See the work
						<PxlKitIcon icon={Arrow} size={24} decorative />
					</a>
				</div>
			</Shell>

			<CityFrieze />
		</section>
	);
}
