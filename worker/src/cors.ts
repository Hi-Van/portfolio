/**
 * CORS is an exact match against a comma-separated list. No suffix match and no
 * wildcard: the page is the only browser client this worker serves, and a
 * wildcard would let any site spend the rate limit on a reader's address.
 */

function entries(allowed: string): string[] {
	return allowed
		.split(',')
		.map((entry) => entry.trim())
		.filter((entry) => entry.length > 0);
}

/**
 * A request without an `Origin` header is not a browser request, so it is
 * allowed through. The response carries no allow-origin header for it because
 * there is no origin to echo.
 */
export function isAllowedOrigin(
	origin: string | null,
	allowed: string
): boolean {
	if (origin === null) {
		return true;
	}

	return entries(allowed).includes(origin);
}

/** Always varies on the origin; echoes the exact origin only when it matches. */
export function corsHeaders(origin: string | null, allowed: string): Headers {
	const headers = new Headers();
	headers.set('vary', 'Origin');

	if (origin !== null && isAllowedOrigin(origin, allowed)) {
		headers.set('access-control-allow-origin', origin);
	}

	return headers;
}
