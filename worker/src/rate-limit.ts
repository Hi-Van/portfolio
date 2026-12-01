import type { Env } from './env';

/**
 * Asks the rate-limit binding to spend one unit for `key`. A missing binding
 * allows the request so a local test or a deploy without the binding does not
 * lock the page; production carries the binding from `wrangler.toml`.
 */
export async function allowRequest(
	binding: Env['ASK_RATE_LIMIT'],
	key: string
): Promise<boolean> {
	if (binding === undefined) {
		return true;
	}

	const { success } = await binding.limit({ key });

	return success;
}
