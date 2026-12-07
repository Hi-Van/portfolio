import { Briefcase } from 'pixelarticons/react';
import { PIXEL_ICON_PROPS } from '@/components/icons';
import { SectionHead } from '@/components/primitives/section-head';
import { Shell } from '@/components/primitives/shell';
import { WorkRow } from '@/components/work-row';
import { WORK_NOTE, WORK_ROWS } from '@/content/work';

export function Work() {
	return (
		<Shell
			as="section"
			id="work"
			aria-labelledby="work-title"
			className="section scroll-mt-[112px] pt-section"
		>
			<SectionHead
				id="work-title"
				index="03"
				icon={
					<Briefcase {...PIXEL_ICON_PROPS} className="text-subtle" />
				}
				label="Work"
				note={WORK_NOTE}
			/>
			<div className="rows mt-6 flex flex-col gap-[68px] max-[861px]:gap-[46px]">
				{WORK_ROWS.map((row) => (
					<WorkRow key={row.org} row={row} />
				))}
			</div>
		</Shell>
	);
}
