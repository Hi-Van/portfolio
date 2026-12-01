# Worker

The Cloudflare Worker behind `/ask/`. It accepts one posted question, optionally
reads a linked job posting, asks an OpenAI-compatible chat model for a structured
answer, and returns JSON the page renders.

No secret is committed. The model key lives in Cloudflare as a secret.

## Endpoint

`POST https://ask.vansiriso.uk/ask`

The Worker only answers `POST /ask` and `OPTIONS /ask`. Any other path returns
404, any other method 405, and a non-JSON content type 415.

Request body:

```json
{
  "question": "Which systems have you owned end to end?",
  "history": [{ "role": "user", "content": "…" }]
}
```

## One-time setup

Run these once per Cloudflare account. `npm ci` must have run, and wrangler must
be authenticated (`npx wrangler login`, or a `CLOUDFLARE_API_TOKEN` in the shell).

The token needs **Workers Scripts: Edit** to upload the script and set its
secrets, and, scoped to `vansiriso.uk`, **Workers Routes: Edit** and **DNS:
Edit** so the custom domain and its record can be created. The "Edit Cloudflare
Workers" template covers the account-level half; add the two zone permissions to
it. A token without the zone permissions fails at the `custom_domain` step, not
at `secret put`.

`vansiriso.uk` must already be an active zone on the same account, with its
nameservers delegated to Cloudflare. Check it under Websites in the dashboard:
the zone has to read Active, not Pending. A zone on another account, or one
still waiting on delegation, makes the first deploy fail when it tries to create
the domain.

```sh
npx wrangler secret put OPENAI_API_KEY --config worker/wrangler.toml
```

`OPENAI_BASE_URL` and `OPENAI_MODEL` are in `[vars]` in `wrangler.toml` because
neither is sensitive. If a private gateway or a private model name is used, set
them as secrets instead; a secret wins over the `[vars]` value:

```sh
npx wrangler secret put OPENAI_BASE_URL --config worker/wrangler.toml
npx wrangler secret put OPENAI_MODEL --config worker/wrangler.toml
```

## Local development

Copy the example and fill in a real key. `worker/.dev.vars` is gitignored.

```sh
cp worker/.dev.vars.example worker/.dev.vars
npm run worker:dev
```

Wrangler serves the Worker on `http://localhost:8787`. The site dev server runs
on `http://localhost:3100`, which is already in the example's `ALLOWED_ORIGINS`
and in `[vars]` for a deployed Worker.

## Tests

```sh
npm run worker:typecheck
npm run worker:test
```

The vitest config runs the Worker in workerd with fixed test bindings, so the
model is never called and the rate-limit binding is the local one.

## Behaviour

**Rate limit.** `[[ratelimits]]` sets `ASK_RATE_LIMIT` to 6 requests per 60
seconds, keyed by the caller's `cf-connecting-ip`. A refused request gets a 429
with `retry-after: 60`. Local tests carry the same binding.

**CORS.** `ALLOWED_ORIGINS` is a comma-separated exact-match list, currently
`https://vansiriso.uk`, `https://www.vansiriso.uk`, and
`http://localhost:3100`. There is no wildcard and no suffix match. CORS decides
which origins can read a response, not which can send a request: a client that
is not a browser is not bound by it, and a request with no `Origin` header is
allowed and gets no allow-origin header back. The rate limit is what bounds
spending, at 6 requests per 60 seconds per address.

**Caps.** Every cap is enforced here, whatever the page does:

| Limit | Value |
| --- | --- |
| Question length | 2,000 characters |
| Request body | 8 KB |
| Fetched page | 512 KB |
| Extracted page text | 20,000 characters |
| History | 6 messages, 1,000 characters each |
| Model response | 1,200 tokens, 64,000 characters of content |
| Link redirects | 3 |
| Page fetch and model call | 8 s per hop and 25 s |
| Client request ceiling | 60 s |

The body is read in chunks and the reader is cancelled as soon as the byte count
passes 8 KB, so a chunked request without `content-length` costs no more than
the cap. A declared `content-length` over the cap is refused before the read.

The client ceiling is 60 seconds and the Worker's worst case is near 57: up to
four page hops at 8 seconds each (the first request plus three redirects) and 25
seconds for the model call. The ceiling therefore sits above the Worker's own
budget, so a slow request ends on the Worker's terms, not on a client timeout
that fires first and shows a network failure for a request still in flight.

A pasted link must be public `https` with no credentials and no port other than
443. Anything else is refused before a request leaves the Worker, and a fetch
failure returns a refusal payload instead of an error, so the page can tell the
reader to paste the text.

The link guard is a hostname-string check and never resolves the host. That
leaves one known residual: a custom DNS name that points at a private address
passes the string check. Known wildcard-DNS services that encode an address in
the name (`nip.io`, `sslip.io`, `xip.io`, `localtest.me`, `lvh.me`, `vcap.me`,
`traefik.me`) are denied by suffix, which covers `127.0.0.1.nip.io` and
`169.254.169.254.nip.io`. Beyond that, a private address behind a custom name is
prevented by the Cloudflare runtime, which cannot reach a private network from a
Worker, not by this guard.

## Model provider

The Worker calls `<OPENAI_BASE_URL>/chat/completions` with an
OpenAI-compatible body: `model`, `messages`, `max_tokens`, and a
`response_format` of `{ "type": "json_schema", "json_schema": { "strict": true,
… } }`. The reply must be the usual `choices[0].message.content` envelope, and
that content must parse as JSON matching the schema. Not every compatible
provider supports `response_format`; a 400 that names the field gets one retry
without it, and the system prompt carries the shape description in that case.

## Deploy

`.github/workflows/ask-worker.yml` deploys on a push to `master` that touches
`worker/**`, `package.json`, `package-lock.json`, or the workflow itself, and
runs by hand through `workflow_dispatch`. A dispatch from another branch runs
the typecheck and the tests but does not publish: the deploy step is gated on
`refs/heads/master`. The job then runs
`npx --no-install wrangler deploy --config worker/wrangler.toml`, authenticated
with the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` repository secrets.
The model key is not passed: it is already stored in Cloudflare.

This work landed on `develop`. It does not push `master` and does not deploy the Worker; the first
deploy is a separate production decision.

The custom domain is a route in `wrangler.toml`:

```toml
[[routes]]
pattern = "ask.vansiriso.uk"
custom_domain = true
```

On the first deploy Wrangler creates the DNS record and the certificate for
`ask.vansiriso.uk`, provided the `vansiriso.uk` zone is active on that account.
Beyond an active zone and a token with the scopes above, no dashboard change is
needed.

The site reads the endpoint from `NEXT_PUBLIC_ASK_URL`, defaulting to
`https://ask.vansiriso.uk`. The `check` job in `check.yml` sets it for the build,
and a repository variable of the same name overrides the default.
