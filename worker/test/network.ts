import { setupNetwork } from '@msw/cloudflare';

/**
 * Outbound request mocks for the worker tests. MSW replaces `fetch` in the
 * isolate, and the worker under test shares that isolate, so a handler here
 * covers a request the handler makes as well as one a test makes.
 *
 * An unhandled frame is an error rather than a passthrough: a test that forgets
 * to mock the model or a page must fail loudly, not reach the network.
 */
export const network = setupNetwork();

network.configure({ onUnhandledFrame: 'error' });
