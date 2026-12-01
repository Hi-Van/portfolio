import { describe, expect, it, vi } from 'vitest';
import type { Env } from './env';
import { allowRequest } from './rate-limit';

type Binding = NonNullable<Env['ASK_RATE_LIMIT']>;

function binding(success: boolean): { binding: Binding; keys: string[] } {
	const keys: string[] = [];

	return {
		keys,
		binding: {
			limit: async ({ key }) => {
				keys.push(key);

				return { success };
			},
		},
	};
}

describe('allowRequest', () => {
	// Runs first: the warning is once per isolate, so whoever calls a missing
	// binding first is the one that sees it.
	it('warns once when the binding is missing, without naming the caller', async () => {
		const warn = vi
			.spyOn(console, 'warn')
			.mockImplementation(() => undefined);

		await allowRequest(undefined, '203.0.113.9');
		await allowRequest(undefined, '203.0.113.9');

		expect(warn).toHaveBeenCalledTimes(1);
		expect(warn.mock.calls[0]?.join(' ') ?? '').not.toContain(
			'203.0.113.9'
		);

		warn.mockRestore();
	});

	it('allows the request when the binding is missing', async () => {
		await expect(allowRequest(undefined, '203.0.113.1')).resolves.toBe(
			true
		);
	});

	it('allows the request when the binding succeeds', async () => {
		const fake = binding(true);

		await expect(allowRequest(fake.binding, '203.0.113.1')).resolves.toBe(
			true
		);
	});

	it('denies the request when the binding fails', async () => {
		const fake = binding(false);

		await expect(allowRequest(fake.binding, '203.0.113.1')).resolves.toBe(
			false
		);
	});

	it('passes the key to the binding unchanged', async () => {
		const fake = binding(true);

		await allowRequest(fake.binding, '198.51.100.7');

		expect(fake.keys).toEqual(['198.51.100.7']);
	});
});
