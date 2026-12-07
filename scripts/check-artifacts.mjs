// Artifact check: generated inline art, the icon shell, and the favicon.
// The nav mark, the footer scene, and the city frieze are the only generated
// inline SVG on the page. Their markup carries no sprite, symbol sheet, or
// remote reference. The nav mark's and footer scene's rendered rect counts are
// asserted in the browser suite; the city frieze's node budget and safe area
// are asserted here, before the browser runs.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hasExecutableMarkup } from './art-guard.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const failures = [];

function check(condition, message) {
	if (condition) {
		console.log(`ok   ${message}`);
		return;
	}
	failures.push(message);
	console.error(`fail ${message}`);
}

function read(relativePath) {
	const absolutePath = join(root, relativePath);
	if (!existsSync(absolutePath)) {
		return null;
	}
	return readFileSync(absolutePath, 'utf8');
}

const NAV_MARKUP = 'components/icons/nav-mark-markup.ts';
const FOOTER_MARKUP = 'components/icons/footer-markup.ts';
const CITY_MARKUP = 'components/icons/city-markup.ts';
const ICONS_DIR = 'components/icons';
const REGISTRY = 'components/icons/index.tsx';
const ART_WRAPPERS = [
	'components/icons/nav-mark.tsx',
	'components/icons/footer-scene.tsx',
	'components/city-frieze.tsx',
	'components/footer.tsx',
	'components/work-row.tsx',
];
const CITY_NODS = ['figure', 'pennant', 'pipe', 'coins', 'cloud', 'bush'];
const CITY_NODE_BUDGET = 550;
// Every class the generated frieze may carry. A fill or a style attribute
// would bypass the token mixes, and a class outside this list would render
// unpainted, so both are checked rather than trusted.
const CITY_CLASSES = new Set([
	'c-far',
	'c-mid',
	'c-near',
	'c-top',
	'c-window',
	'c-window-warm',
	'c-twinkle',
	'c-street',
	'c-dash',
	'c-pipe',
	'c-pipe-dark',
	'c-coin',
	'c-flag',
	'c-figure',
	'c-shirt',
	'c-cloud',
	'c-bush',
	'c-tree',
]);

check(
	!hasExecutableMarkup('<rect x="1" y="2" />'),
	'executable guard allows plain art'
);
check(
	hasExecutableMarkup('<a/onclick="alert(1)">'),
	'executable guard blocks slash-separated handlers'
);
check(
	hasExecutableMarkup('<img/src=x/onerror="alert(1)">'),
	'executable guard blocks img tags'
);
check(
	hasExecutableMarkup('<use href="#mark" />'),
	'executable guard blocks use elements'
);
check(
	hasExecutableMarkup('<a href="java&#115;cript:alert(1)">'),
	'executable guard blocks encoded javascript URLs'
);
check(
	hasExecutableMarkup('<a href="java\tscript:alert(1)">'),
	'executable guard blocks whitespace-split javascript URLs'
);

const navMarkup = read(NAV_MARKUP);
const footerMarkup = read(FOOTER_MARKUP);
const cityMarkup = read(CITY_MARKUP);

check(navMarkup !== null, `${NAV_MARKUP} exists`);
check(footerMarkup !== null, `${FOOTER_MARKUP} exists`);
check(cityMarkup !== null, `${CITY_MARKUP} exists`);

if (navMarkup !== null) {
	check(!/<svg\b/i.test(navMarkup), 'nav mark holds inner markup only');
	check(
		!hasExecutableMarkup(navMarkup),
		'nav mark holds no executable markup'
	);
}

if (footerMarkup !== null) {
	check(
		!/<svg\b/i.test(footerMarkup),
		'footer scene holds inner markup only'
	);
	check(
		!hasExecutableMarkup(footerMarkup),
		'footer scene holds no executable markup'
	);
}

if (cityMarkup !== null) {
	// The generated module is TypeScript, so the attribute quotes arrive
	// backslash-escaped. Unescape for the semantic scans.
	const markup = cityMarkup.replaceAll('\\"', '"');

	check(!/<svg\b/i.test(markup), 'city frieze holds inner markup only');
	check(
		!hasExecutableMarkup(markup),
		'city frieze holds no executable markup'
	);
	check(
		!/https?:\/\//i.test(markup),
		'city frieze makes no remote reference'
	);

	const nods = new Set(
		[...markup.matchAll(/data-nod="([^"]*)"/g)].map((match) => match[1])
	);

	for (const nod of CITY_NODS) {
		check(nods.has(nod), `city frieze carries the ${nod} nod`);
	}

	const classes = [
		...new Set(
			[...markup.matchAll(/class="([^"]*)"/g)].flatMap((match) =>
				match[1].split(/\s+/).filter(Boolean)
			)
		),
	];

	for (const className of classes) {
		check(
			CITY_CLASSES.has(className),
			`city frieze class ${className} is allowlisted`
		);
	}

	check(!/\bfill\s*=/.test(markup), 'city frieze sets no fill attribute');
	check(!/\bstyle\s*=/.test(markup), 'city frieze sets no style attribute');

	const cityNodes = (cityMarkup.match(/<(?:rect|path)\b/g) ?? []).length;
	check(
		cityNodes <= CITY_NODE_BUDGET,
		`city frieze holds at most ${CITY_NODE_BUDGET} rect and path nodes (found ${cityNodes})`
	);
}

const iconFiles = existsSync(join(root, ICONS_DIR))
	? readdirSync(join(root, ICONS_DIR)).filter((file) =>
			/\.(ts|tsx)$/.test(file)
		)
	: [];

check(iconFiles.length > 0, `${ICONS_DIR} holds the icon components`);

for (const file of iconFiles) {
	const source = readFileSync(join(root, ICONS_DIR, file), 'utf8');
	check(!/<symbol\b/i.test(source), `${file} has no symbol element`);
	check(!/sprite/i.test(source), `${file} has no sprite sheet reference`);
}

if (navMarkup !== null && footerMarkup !== null) {
	check(
		!/https?:\/\//i.test(navMarkup) && !/https?:\/\//i.test(footerMarkup),
		'generated art makes no remote reference'
	);
}

function importsIn(source) {
	const modules = [];
	for (const match of source.matchAll(
		/(?:from\s+|import\s+)['"]([^'"]+)['"]/g
	)) {
		modules.push(match[1]);
	}
	return modules;
}

const DISALLOWED_ICON_MODULES =
	/^(?:lucide-react|react-icons(?:\/.*)?|@heroicons\/.*|@tabler\/icons.*|@phosphor-icons\/.*|@radix-ui\/react-icons)$/;

function sourceFiles(dir) {
	const absolute = join(root, dir);
	if (!existsSync(absolute)) {
		return [];
	}

	return readdirSync(absolute, { withFileTypes: true }).flatMap((entry) => {
		const relative = join(dir, entry.name);

		if (entry.isDirectory()) {
			return sourceFiles(relative);
		}

		return /\.(ts|tsx)$/.test(entry.name) ? [relative] : [];
	});
}

for (const file of [...sourceFiles('components'), ...sourceFiles('content')]) {
	const source = read(file);

	if (source === null) {
		continue;
	}

	for (const moduleName of importsIn(source)) {
		check(
			!DISALLOWED_ICON_MODULES.test(moduleName),
			`${file} does not import ${moduleName}`
		);
	}
}

for (const file of [REGISTRY, ...ART_WRAPPERS]) {
	const source = read(file);
	if (source === null) {
		continue;
	}
	check(
		!/<(?:rect|path)\b/i.test(source),
		`${file} has no hand-inlined rect or path`
	);
}

const favicon = join(root, 'app/icon.png');
check(
	existsSync(favicon) && statSync(favicon).size > 0,
	'app/icon.png exists and is not empty'
);

// The built document. These are the runtime half of the port contract: the
// theme is chosen before paint, the language and colour-scheme are declared,
// the metadata is exact, and no font host is named anywhere.
const BUILT_HTML = 'out/index.html';
const BUILT_TITLE = 'Van Sirisouk, software engineer';
const BUILT_DESCRIPTION =
	'Van Sirisouk is a software engineer in New York. Product data, catalogs, pipelines, and the forms that keep supplier data usable at scale.';
const builtHtml = read(BUILT_HTML);

check(builtHtml !== null, `${BUILT_HTML} exists (run npm run build)`);

if (builtHtml !== null) {
	check(builtHtml.includes('vs-theme'), `${BUILT_HTML} names the theme key`);
	check(
		/<html\b[^>]*\blang="en"/.test(builtHtml),
		`${BUILT_HTML} sets html lang to en`
	);
	check(
		/<meta name="color-scheme" content="light dark"/.test(builtHtml),
		`${BUILT_HTML} declares color-scheme light dark`
	);
	check(
		builtHtml.includes(`<title>${BUILT_TITLE}</title>`),
		`${BUILT_HTML} has the exact title`
	);
	check(
		builtHtml.includes(`content="${BUILT_DESCRIPTION}"`),
		`${BUILT_HTML} has the exact description`
	);

	const themeScript = builtHtml.match(
		/<script\b([^>]*)>([^<]*vs-theme[^<]*)<\/script>/
	);

	check(themeScript !== null, `${BUILT_HTML} has an inline theme script`);

	if (themeScript) {
		const attributes = themeScript[1];
		const scriptIndex = themeScript.index ?? -1;
		const headOpen = builtHtml.indexOf('<head');
		const headClose = builtHtml.indexOf('</head>');
		const bodyOpen = builtHtml.indexOf('<body');

		check(
			!/\bsrc\s*=/.test(attributes),
			'theme script has no src attribute'
		);
		check(!/\bdefer\b/.test(attributes), 'theme script is not deferred');
		check(!/\basync\b/.test(attributes), 'theme script is not async');
		check(
			scriptIndex > headOpen && headOpen !== -1,
			'theme script sits inside head'
		);
		check(
			scriptIndex < headClose && headClose !== -1,
			'theme script sits before head closes'
		);
		check(
			scriptIndex < bodyOpen && bodyOpen !== -1,
			'theme script sits before body opens'
		);
	}

	check(
		!/fonts\.(googleapis|gstatic)\.com/.test(builtHtml),
		`${BUILT_HTML} names no Google Fonts host`
	);
}

// The ask document. It is a second static route and must stay a local
// document: no font host, with the voice stage's prompt and orb in the export
// as the trace that the stage, not a blank page, was exported.
const BUILT_ASK_HTML = 'out/ask/index.html';
const builtAskHtml = read(BUILT_ASK_HTML);

check(builtAskHtml !== null, `${BUILT_ASK_HTML} exists (run npm run build)`);

if (builtAskHtml !== null) {
	check(
		builtAskHtml.includes('ask, or paste a job link'),
		`${BUILT_ASK_HTML} carries the prompt`
	);
	check(
		builtAskHtml.includes('voice-page') && builtAskHtml.includes('orb'),
		`${BUILT_ASK_HTML} carries the stage`
	);
	check(
		!/fonts\.(googleapis|gstatic)\.com/.test(builtAskHtml),
		`${BUILT_ASK_HTML} names no Google Fonts host`
	);
}

if (failures.length > 0) {
	console.error(`\nartifacts: ${failures.length} failed`);
	process.exit(1);
}

console.log('\nartifacts: passed');
