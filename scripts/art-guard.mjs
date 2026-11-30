// Fixed-list guard for the generated inline SVG art. It blocks the constructs
// that must never reach `dangerouslySetInnerHTML`; it is not a full SVG
// sanitiser.
const EXECUTABLE_TAG =
	/<(?:script|foreignObject|image|img|use|iframe|object|embed)\b/i;
const EVENT_HANDLER = /(?:^|[\s/])on[a-z]+\s*=/i;
const SCRIPT_URL = /(?:javascript|vbscript)\s*:/i;
const HTML_DATA_URL = /data\s*:\s*text\/html/i;

const NAMED_ENTITIES = {
	colon: ':',
	newline: '\n',
	semi: ';',
	tab: '\t',
};

function decodeEntities(value) {
	return value
		.replace(/&#x([0-9a-f]+);?/gi, (_, hex) =>
			String.fromCodePoint(Number.parseInt(hex, 16))
		)
		.replace(/&#([0-9]+);?/g, (_, dec) =>
			String.fromCodePoint(Number.parseInt(dec, 10))
		)
		.replace(/&(tab|newline|colon|semi);/gi, (_, name) => {
			return NAMED_ENTITIES[name.toLowerCase()];
		});
}

export function hasExecutableMarkup(markup) {
	if (EXECUTABLE_TAG.test(markup) || EVENT_HANDLER.test(markup)) {
		return true;
	}

	const flattened = decodeEntities(markup).replace(/\s+/g, '').toLowerCase();

	return SCRIPT_URL.test(flattened) || HTML_DATA_URL.test(flattened);
}
