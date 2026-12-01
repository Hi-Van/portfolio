import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// CI runs the static steps here and the browser suite in a parallel matrix, so
// it skips the one e2e step rather than paying for a second Chromium run.
const skipE2e = process.argv.includes('--no-e2e');

/**
 * The e2e jobs run inside a Playwright image pinned by tag, and Playwright
 * looks in that image for the browser build matching the installed runner. A
 * `@playwright/test` bump that leaves the tag behind fails every browser job
 * with "Executable doesn't exist", which reads like a missing browser. Fail
 * here instead, with the fix.
 */
function checkPlaywrightImage() {
	const { version } = JSON.parse(
		readFileSync(
			new URL(
				'../node_modules/@playwright/test/package.json',
				import.meta.url
			),
			'utf8'
		)
	);
	const workflow = readFileSync(
		new URL('../.github/workflows/check.yml', import.meta.url),
		'utf8'
	);
	const tag = workflow.match(
		/mcr\.microsoft\.com\/playwright:(v\d+\.\d+\.\d+)-/
	)?.[1];

	if (tag !== `v${version}`) {
		console.error(
			`ci: check.yml pins the Playwright image at ${tag ?? '(no tag found)'} but @playwright/test is ${version}.`
		);
		console.error(
			`    Set it to mcr.microsoft.com/playwright:v${version}-<ubuntu> in .github/workflows/check.yml.`
		);
		process.exit(1);
	}

	console.log(`\n== ci ==\nplaywright image ${tag} matches @playwright/test`);
}

checkPlaywrightImage();

const steps = [
	[
		'lint',
		process.execPath,
		['node_modules/@biomejs/biome/bin/biome', 'check'],
	],
	['build', process.execPath, ['node_modules/next/dist/bin/next', 'build']],
	[
		'typecheck',
		process.execPath,
		[
			'node_modules/typescript/bin/tsc',
			'--noEmit',
			'--incremental',
			'false',
		],
	],
	[
		'worker',
		process.execPath,
		['node_modules/typescript/bin/tsc', '-p', 'worker/tsconfig.json'],
	],
	[
		'worker:test',
		process.execPath,
		[
			'node_modules/vitest/vitest.mjs',
			'run',
			'--config',
			'worker/vitest.config.ts',
		],
	],
	['tokens', process.execPath, ['scripts/check-tokens.mjs']],
	['artifacts', process.execPath, ['scripts/check-artifacts.mjs']],
];

if (!skipE2e) {
	steps.push([
		'e2e',
		process.execPath,
		['node_modules/@playwright/test/cli.js', 'test', '--project=chromium'],
	]);
}

for (const [name, command, args] of steps) {
	console.log(`\n== ${name} ==`);
	const result = spawnSync(command, args, { stdio: 'inherit' });

	if (result.error) {
		console.error(`${name}: ${result.error.message}`);
		process.exit(1);
	}

	if (result.status !== 0) {
		console.error(`${name}: failed with exit code ${result.status}`);
		process.exit(1);
	}
}

console.log('\ncheck: passed');
