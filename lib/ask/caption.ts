import type { AnswerPayload } from '@/worker/src/contract';

export type PanelPayload = Extract<AnswerPayload, { kind: 'fit' | 'figures' }>;

/** The spoken and captioned answer. The artifact is never read aloud. */
export function payloadCaption(payload: AnswerPayload): string {
	if (payload.kind === 'answer' || payload.kind === 'refusal') {
		return payload.paragraphs.join(' ');
	}

	return [...payload.intro, ...payload.closing].join(' ');
}

/** True when a payload has an artifact for the panel. */
export function hasPanel(payload: AnswerPayload): payload is PanelPayload {
	return payload.kind === 'fit' || payload.kind === 'figures';
}
