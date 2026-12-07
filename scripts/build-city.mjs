// Deterministic generator for the city frieze, the checkpoint pennant, and the
// walker. The markup is committed as components/icons/city-markup.ts; the page
// never draws the city at runtime, so there is no randomness in the browser.
//
// One fixed seed feeds one drawCity(width) per composition. The wide art keeps
// the approved 1440 composition in its central 1440 units (x 240..1680) and
// fills the wings with decorative skyline. The narrow art recomposes the same
// nods into 720 units. Every nod sits inside x 640..1300 of the wide art and
// below y 44, so the 1920 top crop, the 1440 and 861 side crops, the 521 wide
// crop, and the 320 narrow crop cannot remove the story.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SEED = 20261203;
const GROUND = 286;
const WIDE = 1920;
const NARROW = 720;
const TALL = 200;
const NODE_BUDGET = 550;

// The wide layout is the approved mock composition with its street marks
// pulled into the x 640..1300 safe area: the figure at 650, the coins at
// 690..734, the bush under its cloud at 748, the pipe at 800, and the tower at
// 726, capped at 200 tall so its pennant can start at y 44. The narrow layout
// keeps the same order of marks inside the 320 crop.
const LAYOUTS = {
	[WIDE]: {
		start: 240,
		end: 1680,
		wings: [
			[0, 230],
			[1680, WIDE],
		],
		landmarks: [
			{ x: 232, w: 86, h: 176, tone: 'c-near', roof: 'tank', lit: 0.2 },
			{ x: 372, w: 54, h: 122, tone: 'c-mid', roof: 'flat', lit: 0.12 },
			{ x: 470, w: 96, h: 192, tone: 'c-near', roof: 'flat', lit: 0.18 },
			{
				x: 618,
				w: 64,
				h: 152,
				tone: 'c-mid',
				roof: 'antenna',
				lit: 0.14,
			},
			{ x: 726, w: 112, h: TALL, tone: 'c-near', roof: 'flat', lit: 0.2 },
			{ x: 878, w: 58, h: 138, tone: 'c-mid', roof: 'tank', lit: 0.12 },
			{ x: 962, w: 92, h: 160, tone: 'c-near', roof: 'spire', lit: 0.18 },
			{ x: 1104, w: 70, h: 164, tone: 'c-mid', roof: 'flat', lit: 0.14 },
			{
				x: 1210,
				w: 104,
				h: 198,
				tone: 'c-near',
				roof: 'flat',
				lit: 0.18,
			},
		],
		figureX: 650,
		coins: [690, 708, 726],
		bushX: 748,
		pipeX: 800,
		cloudX: 748,
		cloudY: 48,
		clouds: [
			[360, 64],
			[1040, 50],
		],
		trees: [
			[96, 1.1],
			[424, 0.9],
			[900, 1.2],
			[1082, 0.8],
			[1352, 1.1],
			[1640, 0.9],
		],
		lampX: 850,
		birds: [
			[300, 70],
			[326, 62],
			[351, 76],
		],
	},
	[NARROW]: {
		start: 0,
		end: NARROW,
		wings: [],
		landmarks: [
			{ x: 44, w: 74, h: 150, tone: 'c-mid', roof: 'tank', lit: 0.14 },
			{ x: 136, w: 52, h: 118, tone: 'c-mid', roof: 'flat', lit: 0.1 },
			{ x: 204, w: 86, h: 182, tone: 'c-near', roof: 'flat', lit: 0.18 },
			{
				x: 306,
				w: 56,
				h: 140,
				tone: 'c-mid',
				roof: 'antenna',
				lit: 0.12,
			},
			{ x: 380, w: 100, h: TALL, tone: 'c-near', roof: 'flat', lit: 0.2 },
			{ x: 500, w: 64, h: 150, tone: 'c-mid', roof: 'tank', lit: 0.12 },
			{ x: 580, w: 90, h: 176, tone: 'c-near', roof: 'flat', lit: 0.18 },
			{ x: 678, w: 42, h: 120, tone: 'c-mid', roof: 'flat', lit: 0.08 },
		],
		figureX: 236,
		coins: [264, 278, 292],
		bushX: 312,
		pipeX: 344,
		cloudX: 312,
		cloudY: 48,
		clouds: [[560, 60]],
		trees: [
			[56, 1],
			[150, 0.8],
			[560, 1.1],
			[650, 0.9],
		],
		lampX: 486,
		birds: [],
	},
};

// mulberry32, seeded once per composition.
function mulberry32(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

let out = [];
let litCells = [];
let warmCells = [];
let rand = mulberry32(SEED);

function rect(x, y, w, h, className) {
	out.push(
		`<rect class="${className}" x="${Math.round(x)}" y="${Math.round(y)}" width="${Math.round(w)}" height="${Math.round(h)}"/>`
	);
}

function path(d, className) {
	out.push(`<path class="${className}" d="${d}"/>`);
}

function collectWindows(building) {
	const inset = 7;
	const cellW = 4;
	const cellH = 6;
	const gapX = 6;
	const gapY = 6;
	const top = GROUND - building.h;

	for (
		let y = top + inset;
		y + cellH <= top + building.h - inset;
		y += cellH + gapY
	) {
		for (
			let x = building.x + inset;
			x + cellW <= building.x + building.w - inset;
			x += cellW + gapX
		) {
			if (rand() < building.lit) {
				const cell = [x, y];
				if (rand() < 0.18) {
					warmCells.push(cell);
				} else {
					litCells.push(cell);
				}
			}
		}
	}
}

function building({ x, w, h, tone, roof, lit = 0 }) {
	const top = GROUND - h;
	rect(x, top, w, h, tone);

	if (roof === 'step') {
		const stepW = Math.round(w * 0.58);
		const stepH = Math.round(h * 0.1);
		rect(x + (w - stepW) / 2, top - stepH, stepW, stepH, tone);
		rect(x + (w - stepW) / 2, top - stepH, stepW, 2, 'c-top');
	} else if (roof === 'antenna') {
		rect(x + w / 2 - 1, top - 34, 2, 34, 'c-top');
		rect(x + w / 2 - 4, top - 36, 8, 2, 'c-top');
	} else if (roof === 'tank') {
		rect(x + w / 2 - 6, top - 12, 12, 12, 'c-far');
		rect(x + w / 2 - 7, top - 13, 14, 3, 'c-top');
	} else if (roof === 'spire') {
		rect(x + w / 2 - 1, top - 26, 2, 26, 'c-top');
	}

	if (lit > 0) {
		collectWindows({ x, w, h, lit });
	}
}

// The cloud and the bush are the same block silhouette, on purpose.
function silhouetteMarkup(x, y, className) {
	return [
		`<rect class="${className}" x="${x}" y="${y + 3}" width="20" height="4"/>`,
		`<rect class="${className}" x="${x + 5}" y="${y}" width="10" height="3"/>`,
		`<rect class="${className}" x="${x + 2}" y="${y + 1}" width="16" height="2"/>`,
	].join('');
}

function coinMarkup(x, y) {
	return [
		`<rect class="c-coin" x="${x + 2}" y="${y}" width="4" height="2"/>`,
		`<rect class="c-coin" x="${x}" y="${y + 2}" width="8" height="7"/>`,
		`<rect class="c-coin" x="${x + 2}" y="${y + 9}" width="4" height="2"/>`,
	].join('');
}

function treeMarkup(x, base, scale) {
	const w = Math.round(10 * scale);
	const h = Math.round(9 * scale);
	return [
		`<rect class="c-top" x="${Math.round(x - 1)}" y="${Math.round(base - 9 * scale)}" width="2" height="${Math.round(9 * scale)}"/>`,
		`<rect class="c-tree" x="${Math.round(x - w / 2)}" y="${Math.round(base - h - 8 * scale)}" width="${w}" height="${h}"/>`,
		`<rect class="c-tree" x="${Math.round(x - w / 2 + 2)}" y="${Math.round(base - h - 11 * scale)}" width="${w - 4}" height="${Math.round(4 * scale)}"/>`,
		`<rect class="c-bush" x="${Math.round(x - w / 2 - 2)}" y="${Math.round(base - h - 5 * scale)}" width="${w + 4}" height="${Math.round(5 * scale)}"/>`,
	].join('');
}

function lampMarkup(x) {
	return [
		`<rect class="c-top" x="${x}" y="${GROUND - 34}" width="2" height="34"/>`,
		`<rect class="c-pipe-dark" x="${x - 2}" y="${GROUND - 38}" width="8" height="4"/>`,
		`<rect class="c-window-warm" x="${x + 1}" y="${GROUND - 37}" width="2" height="2"/>`,
	].join('');
}

function pipeMarkup(x) {
	return [
		`<rect class="c-pipe" x="${x}" y="${GROUND - 24}" width="18" height="24"/>`,
		`<rect class="c-pipe-dark" x="${x - 3}" y="${GROUND - 29}" width="24" height="6"/>`,
		`<rect class="c-figure" x="${x + 4}" y="${GROUND - 28}" width="10" height="4"/>`,
		`<rect class="c-pipe-dark" x="${x + 3}" y="${GROUND - 20}" width="3" height="16"/>`,
	].join('');
}

function windowPathData(cells) {
	return cells.map(([x, y]) => `M${x} ${y}h4v6h-4z`).join('');
}

function drawWalker() {
	out = [];
	rect(6, 4, 8, 7, 'c-figure');
	rect(6, 2, 9, 2, 'c-figure');
	rect(3, 3, 4, 2, 'c-figure');
	rect(4, 11, 10, 11, 'c-figure');
	rect(8, 12, 4, 6, 'c-shirt');
	rect(14, 12, 3, 9, 'c-figure');
	rect(5, 22, 4, 8, 'c-figure');
	rect(10, 22, 4, 8, 'c-figure');
	return out.join('');
}

function drawPennant() {
	out = [];
	rect(9, 0, 4, 4, 'c-top');
	rect(10, 2, 2, 38, 'c-top');
	rect(12, 4, 12, 3, 'c-flag');
	rect(12, 7, 9, 3, 'c-flag');
	rect(12, 10, 6, 3, 'c-flag');
	rect(12, 13, 3, 3, 'c-flag');
	return out.join('');
}

const walkerMarkup = drawWalker();
const pennantMarkup = drawPennant();

function drawCity(width) {
	const layout = LAYOUTS[width];
	rand = mulberry32(SEED);
	out = [];
	litCells = [];
	warmCells = [];

	// Far skyline, all the way across, behind everything.
	let farX = -20;
	while (farX < width + 20) {
		const w = 40 + Math.floor(rand() * 70);
		const h = 50 + Math.floor(rand() * 90);
		const roof = ['flat', 'flat', 'step', 'tank'][Math.floor(rand() * 4)];
		building({ x: farX, w, h, tone: 'c-far', roof });
		farX += w + 6 + Math.floor(rand() * 16);
	}

	// Cloud, drawn behind the skyline. The one above the bush carries the nod.
	for (const [x, y] of layout.clouds) {
		out.push(silhouetteMarkup(x, y, 'c-cloud'));
	}
	out.push(
		`<g data-nod="cloud">${silhouetteMarkup(layout.cloudX, layout.cloudY, 'c-cloud')}</g>`
	);

	// The central composition: landmarks, then infill, then the decorative
	// wings the wide art adds beyond its central 1440 units.
	for (const landmark of layout.landmarks) {
		building(landmark);
	}

	const spans = [[layout.start, layout.landmarks[0].x - 8]];

	for (let index = 0; index < layout.landmarks.length - 1; index += 1) {
		const left = layout.landmarks[index];
		const right = layout.landmarks[index + 1];
		spans.push([left.x + left.w + 8, right.x - 8]);
	}

	const last = layout.landmarks[layout.landmarks.length - 1];
	spans.push([last.x + last.w + 8, layout.end - 8]);

	for (const [from, to] of spans) {
		let x = from;
		while (x < to - 20) {
			const w = Math.min(to - x, 26 + Math.floor(rand() * 34));
			const h = 54 + Math.floor(rand() * 84);
			const tone = ['c-mid', 'c-near', 'c-mid'][Math.floor(rand() * 3)];
			const roof = ['flat', 'flat', 'tank'][Math.floor(rand() * 3)];
			building({ x, w, h, tone, roof, lit: 0.08 });
			x += w + 5 + Math.floor(rand() * 10);
		}
	}

	for (const [from, to] of layout.wings) {
		let x = from;
		while (x < to - 20) {
			const w = Math.min(to - x, 30 + Math.floor(rand() * 44));
			const h = 60 + Math.floor(rand() * 90);
			const tone = ['c-mid', 'c-far', 'c-near'][Math.floor(rand() * 3)];
			building({ x, w, h, tone, roof: 'flat' });
			x += w + 6 + Math.floor(rand() * 12);
		}
	}

	// Windows are batched per tone: one path each for the indigo batch, the
	// warm batch, and the two warm windows that twinkle.
	if (litCells.length > 0) {
		path(windowPathData(litCells), 'c-window');
	}
	if (warmCells.length < 2) {
		throw new Error('city generator: fewer than two warm windows');
	}
	const twinkleCells = warmCells.splice(-2);
	if (warmCells.length > 0) {
		path(windowPathData(warmCells), 'c-window-warm');
	}
	path(windowPathData(twinkleCells), 'c-twinkle');

	// Street: ground line, road, and one dashed-centre path.
	rect(0, GROUND, width, 3, 'c-top');
	rect(0, GROUND + 3, width, 11, 'c-street');
	let dashes = '';
	for (let x = -10; x < width; x += 26) {
		dashes += `M${x} ${GROUND + 8}h12v2h-12z`;
	}
	path(dashes, 'c-dash');

	for (const [x, scale] of layout.trees) {
		out.push(treeMarkup(x, GROUND, scale));
	}

	out.push(lampMarkup(layout.lampX));

	for (const [x, y] of layout.birds) {
		rect(x, y, 6, 1, 'c-top');
		rect(x + 2, y - 2, 2, 1, 'c-top');
	}

	out.push(
		`<g data-nod="bush">${silhouetteMarkup(layout.bushX, GROUND - 7, 'c-bush')}</g>`
	);

	out.push(`<g data-nod="pipe">${pipeMarkup(layout.pipeX)}</g>`);

	const coins = layout.coins
		.map((x, index) => coinMarkup(x, GROUND - 30 - index * 8))
		.join('');
	out.push(`<g data-nod="coins">${coins}</g>`);

	out.push(
		`<g data-nod="figure" transform="translate(${layout.figureX} ${GROUND - 30})">${walkerMarkup}</g>`
	);

	const tower = layout.landmarks.find((landmark) => landmark.h === TALL);
	const pennantX = tower.x + Math.round(tower.w / 2);
	rect(pennantX - 2, GROUND - TALL - 2, 4, 2, 'c-top');
	out.push(
		`<g data-nod="pennant" transform="translate(${pennantX - 11} 44)">${pennantMarkup}</g>`
	);

	return out.join('');
}

const wideMarkup = drawCity(WIDE);
const narrowMarkup = drawCity(NARROW);

function countTag(markup, tag) {
	return (markup.match(new RegExp(`<${tag}\\b`, 'g')) ?? []).length;
}

const RECT =
	/<rect class="[^"]*" x="(-?[\d.]+)" y="(-?[\d.]+)" width="([\d.]+)" height="([\d.]+)"\/>/g;
const NOD_GROUP =
	/<g data-nod="([^"]+)"(?: transform="translate\((-?[\d.]+) (-?[\d.]+)\)")?>([\s\S]*?)<\/g>/g;

// The safe area the composition must keep: every story mark inside the x band
// the crops cannot reach and below y 44, with the pennant's top exactly on 44.
// A nod that drifts out of the band would survive the node budget and the
// class guard and then vanish at a viewport, so this throws before writing.
function inspectSafeArea(label, markup, { minX, maxX }) {
	const seen = new Set();

	for (const match of markup.matchAll(NOD_GROUP)) {
		const nod = match[1];
		const dx = Number(match[2] ?? 0);
		const dy = Number(match[3] ?? 0);
		const body = match[4];

		seen.add(nod);

		let left = Infinity;
		let right = -Infinity;
		let top = Infinity;
		let rects = 0;

		for (const rect of body.matchAll(RECT)) {
			rects += 1;
			const x = Number(rect[1]) + dx;
			const y = Number(rect[2]) + dy;

			left = Math.min(left, x);
			right = Math.max(right, x + Number(rect[3]));
			top = Math.min(top, y);
		}

		if (rects === 0) {
			throw new Error(`${label}: the ${nod} nod holds no rects`);
		}

		if (left < minX || right > maxX) {
			throw new Error(
				`${label}: the ${nod} nod spans x ${left}..${right}, outside ${minX}..${maxX}`
			);
		}

		if (top < 44) {
			throw new Error(
				`${label}: the ${nod} nod starts at y ${top}, above the 44 safe line`
			);
		}

		if (nod === 'pennant' && top !== 44) {
			throw new Error(
				`${label}: the pennant starts at y ${top}, not exactly 44`
			);
		}
	}

	for (const nod of ['figure', 'pennant', 'pipe', 'coins', 'cloud', 'bush']) {
		if (!seen.has(nod)) {
			throw new Error(
				`${label}: the safe-area check never saw the ${nod} nod`
			);
		}
	}
}

function inspect(label, markup) {
	if (/<svg\b|<symbol\b/i.test(markup)) {
		throw new Error(`${label}: inner markup contains an svg or symbol`);
	}

	if (/https?:\/\//i.test(markup)) {
		throw new Error(`${label}: inner markup contains a remote reference`);
	}

	if (/<(?:use|img|image)\b/i.test(markup)) {
		throw new Error(`${label}: inner markup borrows a sprite or image`);
	}

	const nods = new Set(
		[...markup.matchAll(/data-nod="([^"]*)"/g)].map((match) => match[1])
	);

	for (const nod of ['figure', 'pennant', 'pipe', 'coins', 'cloud', 'bush']) {
		if (!nods.has(nod)) {
			throw new Error(`${label}: missing the ${nod} nod`);
		}
	}

	inspectSafeArea(
		label,
		markup,
		label === 'frieze (wide)'
			? { minX: 640, maxX: 1300 }
			: { minX: 0, maxX: NARROW }
	);
}

inspect('frieze (wide)', wideMarkup);
inspect('frieze (narrow)', narrowMarkup);

function exportMarkup(name, markup) {
	return [
		'// biome-ignore format: generated art markup',
		`export const ${name} = ${JSON.stringify(markup)};`,
	].join('\n');
}

const source = [
	'// Generated by scripts/build-city.mjs.',
	'// Do not edit by hand; run `node scripts/build-city.mjs` instead.',
	exportMarkup('CITY_FRIEZE_WIDE', wideMarkup),
	exportMarkup('CITY_FRIEZE_NARROW', narrowMarkup),
	exportMarkup('CITY_WALKER', walkerMarkup),
	exportMarkup('CITY_PENNANT', pennantMarkup),
	'',
].join('\n');

const nodes = countTag(source, 'rect') + countTag(source, 'path');

if (nodes > NODE_BUDGET) {
	console.error(
		`city-markup.ts: ${nodes} rect and path nodes, over ${NODE_BUDGET}`
	);
	process.exit(1);
}

const outputPath = join(root, 'components/icons/city-markup.ts');
mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, source);

console.log(
	`city (wide): ${countTag(wideMarkup, 'rect')} rects, ${countTag(wideMarkup, 'path')} paths`
);
console.log(
	`city (narrow): ${countTag(narrowMarkup, 'rect')} rects, ${countTag(narrowMarkup, 'path')} paths`
);
console.log(
	`city-markup.ts: ${nodes} rect and path nodes, ${source.length} bytes`
);
