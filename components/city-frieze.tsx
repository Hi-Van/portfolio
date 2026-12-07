import { Fragment } from 'react';
import {
	CITY_FRIEZE_NARROW,
	CITY_FRIEZE_WIDE,
} from '@/components/icons/city-markup';
import { CITY_ARIA_LABEL, CITY_LABEL, CITY_YEARS } from '@/content/site';
import { cn } from '@/lib/utils';

// The fold's city: the wide art above 520, the narrow art at and below it. The
// strip under the art is real text, so the timeline survives with no art and
// with no script. At the docked sizes the strip is visually above the art (see
// the phone block in app/globals.css); the source order stays art then text.
export function CityFrieze() {
	return (
		<section className="city mt-auto" aria-label={CITY_ARIA_LABEL}>
			<svg
				aria-hidden="true"
				className="city__art city__art--wide print:hidden"
				dangerouslySetInnerHTML={{ __html: CITY_FRIEZE_WIDE }}
				focusable="false"
				preserveAspectRatio="xMidYMax slice"
				shapeRendering="crispEdges"
				viewBox="0 0 1920 300"
				xmlns="http://www.w3.org/2000/svg"
			/>
			<svg
				aria-hidden="true"
				className="city__art city__art--narrow print:hidden"
				dangerouslySetInnerHTML={{ __html: CITY_FRIEZE_NARROW }}
				focusable="false"
				preserveAspectRatio="xMidYMax slice"
				shapeRendering="crispEdges"
				viewBox="0 0 720 300"
				xmlns="http://www.w3.org/2000/svg"
			/>

			<div className="city__meta">
				<span className="city__label">{CITY_LABEL}</span>
				<span className="city__years">
					{CITY_YEARS.map((year, index) => {
						const last = index === CITY_YEARS.length - 1;
						// The middle years and the rule after each one are dropped
						// at 520, so the trail reads `2021 — now`.
						const middle = index > 0 && !last;

						return (
							<Fragment key={year}>
								<span
									className={cn(
										'city__year',
										middle && 'city__year--mid',
										last && 'city__year--now'
									)}
								>
									{year}
								</span>
								{last ? null : (
									<i
										className={cn(
											'city__rule',
											index > 0 && 'city__rule--mid'
										)}
										aria-hidden="true"
									/>
								)}
							</Fragment>
						);
					})}
				</span>
			</div>
		</section>
	);
}
