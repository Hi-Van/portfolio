import type { Env } from './env';

/** One warning per isolate, so a fail-open deploy is visible in the logs. */
let warnedMissingBinding = false;

/**
 * Asks the rate-limit binding to spend one unit for `key`. A missing binding
 * allows the request so a local test or a deploy without the binding does not
 * lock the page; production carries the binding from `wrangler.toml`. It says
 * so once per isolate, because a silent fail-open is a limit nobody notices is
 * gone. The warning names no caller and no request data.
 */
export async function allowRequest(
	binding: Env['ASK_RATE_LIMIT'],
	key: string
): Promise<boolean> {
	if (binding === undefined) {
		if (!warnedMissingBinding) {
			warnedMissingBinding = true;
			console.warn(
				'ask: ASK_RATE_LIMIT is not bound, so requests are not rate limited'
			);
		}

		return true;
	}

	const { success } = await binding.limit({ key });

	return success;
}
