import { describe, expect, it } from 'vitest';
import { corsHeaders, isAllowedOrigin } from './cors';

const ALLOWED = 'https://vansiriso.uk, http://localhost:3100';
const ORIGIN = 'https://vansiriso.uk';

describe('isAllowedOrigin', () => {
	it('accepts an entry from the comma-separated list', () => {
		expect(isAllowedOrigin(ORIGIN, ALLOWED)).toBe(true);
		expect(isAllowedOrigin('http://localhost:3100', ALLOWED)).toBe(true);
	});

	it('rejects a trailing slash', () => {
		expect(isAllowedOrigin(`${ORIGIN}/`, ALLOWED)).toBe(false);
	});

	it('rejects a different port', () => {
		expect(isAllowedOrigin('http://localhost:3101', ALLOWED)).toBe(false);
	});

	it('rejects a different scheme', () => {
		expect(isAllowedOrigin('http://vansiriso.uk', ALLOWED)).toBe(false);
	});

	it('rejects an unknown origin', () => {
		expect(isAllowedOrigin('https://evil.example', ALLOWED)).toBe(false);
	});

	it('accepts a null origin for a non-browser request', () => {
		expect(isAllowedOrigin(null, ALLOWED)).toBe(true);
	});

	it('rejects every origin when the list is empty', () => {
		expect(isAllowedOrigin(ORIGIN, '')).toBe(false);
	});
});

describe('corsHeaders', () => {
	it('echoes the exact origin', () => {
		const headers = corsHeaders(ORIGIN, ALLOWED);

		expect(headers.get('access-control-allow-origin')).toBe(ORIGIN);
	});

	it('never returns a wildcard', () => {
		const headers = corsHeaders(ORIGIN, ALLOWED);

		expect(headers.get('access-control-allow-origin')).not.toBe('*');
	});

	it('always varies on the origin', () => {
		expect(corsHeaders(ORIGIN, ALLOWED).get('vary')).toBe('Origin');
		expect(corsHeaders('https://evil.example', ALLOWED).get('vary')).toBe(
			'Origin'
		);
	});

	it('omits the allow-origin header for an unknown origin', () => {
		const headers = corsHeaders('https://evil.example', ALLOWED);

		expect(headers.get('access-control-allow-origin')).toBeNull();
	});

	it('omits the allow-origin header when the request has no origin', () => {
		const headers = corsHeaders(null, ALLOWED);

		expect(headers.get('access-control-allow-origin')).toBeNull();
	});
});
