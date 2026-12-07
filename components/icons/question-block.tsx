import type { SVGProps } from 'react';
import { Icon } from '@/components/icons';

/**
 * The 20px question block: a 1px square outline around a pixel question mark.
 * It is a UI icon, not generated art, so it lives outside the city markup.
 */
export function QuestionBlock(props: SVGProps<SVGSVGElement>) {
	return (
		<Icon
			viewBox="0 0 20 20"
			data-icon="question-block"
			width={20}
			height={20}
			{...props}
		>
			<path
				d="M0 0h20v20H0zm1 1v18h18V1z"
				fill="var(--line-strong)"
				fillRule="evenodd"
			/>
			<path d="M6 4h8v5h-3v3H9V9h3V6H6z" fill="currentColor" />
			<rect x="9" y="15" width="2" height="2" fill="currentColor" />
		</Icon>
	);
}
