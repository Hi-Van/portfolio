import { describe, expect, it } from 'vitest';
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
