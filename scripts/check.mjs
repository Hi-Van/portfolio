import { spawnSync } from 'node:child_process';

// CI runs the static steps here and the browser suite in a parallel matrix, so
// it skips the one e2e step rather than paying for a second Chromium run.
const skipE2e = process.argv.includes('--no-e2e');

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
