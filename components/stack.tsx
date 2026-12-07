import { Tools } from 'pixelarticons/react';
import { PIXEL_ICON_PROPS } from '@/components/icons';
import { SectionHead } from '@/components/primitives/section-head';
import { Shell } from '@/components/primitives/shell';
import { STACK_GROUPS, STACK_NOTE } from '@/content/stack';

export function Stack() {
	return (
		<Shell
			as="section"
			id="stack"
			aria-labelledby="stack-title"
			className="section scroll-mt-[112px] pt-section"
		>
			<SectionHead
				id="stack-title"
				index="02"
				icon={<Tools {...PIXEL_ICON_PROPS} className="text-subtle" />}
				label="Stack"
				note={STACK_NOTE}
			/>
			<dl className="stack border-b border-line-strong">
				{STACK_GROUPS.map((group) => {
					const Glyph = group.icon;

					return (
						<div
							key={group.label}
							className="stack__group grid grid-cols-[200px_1fr] gap-x-10 gap-y-1.5 border-t border-line py-5 first:border-t-0 max-[861px]:grid-cols-1 max-[861px]:gap-0 max-[861px]:py-4"
						>
							<dt className="inline-flex items-center gap-2 pt-[3px] text-small font-medium tracking-[-0.01em] text-subtle">
								<Glyph
									{...PIXEL_ICON_PROPS}
									className="shrink-0 text-subtle"
								/>
								{group.label}
							</dt>
							<dd className="m-0 max-w-[600px] text-[15px] leading-[1.7] text-ink">
								{group.items.join(', ')}
							</dd>
						</div>
					);
				})}
			</dl>
		</Shell>
	);
}
