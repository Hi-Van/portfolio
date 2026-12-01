# Ask Voice Stage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `/ask/` chat shell with the prototype's voice agent page: a dot-matrix orb, an action status, the answer as captions, a generated panel, and a 44px prompt dock.

**Architecture:** One client controller (`useAnswer`) owns a single answer at a time and a phase machine. `useSpeech` wraps `speechSynthesis` and degrades to a timer, driving a word-by-word caption reveal. Presentational components render the stage, the orb canvas, the status line, the captions, and one of two panel artifacts from a validated `AnswerPayload`.

**Tech Stack:** Next.js 16 App Router (static export), React 19, Tailwind v4 over CSS custom properties, Base UI primitives already vendored, Cloudflare Worker + vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-01-ask-voice-design.md`

## Global Constraints

- The static export stays static: no route handler, no `output: "server"`, no server action.
- `/ask/` sends exactly one `POST` per submitted question, and none on load, reload, or theme change.
- Model output is untrusted: no `dangerouslySetInnerHTML`, no class name built from content, no link outside `ALLOWED_SOURCE_HREFS`.
- Every interactive target is at least 44 by 44. Pixel type is never below 18px and never has negative tracking.
- Radii: controls 8px, the panel 14px. Nothing is a pill.
- Theme is the only stored value. Nothing about the conversation persists.
- Keep the prototype class names on rendered elements: `voice-page`, `stage`, `stage__col`, `stage__side`, `orb`, `status`, `cap`, `starts`, `dock`, `field`, `ctl`, `send`, `fit`, `figs`.
- `npm run check` is the gate. Do not run two builds at once.

## Review Focus

- **No voices in headless Chromium.** A page that waits for `onend` from a synthesiser that never speaks would hang in `speaking` forever. The timer path must run whenever speech is not audibly playing.
- **A long answer.** Six 600-character paragraphs at 62ms per word is over thirty seconds of dead air. The reveal interval must scale so an answer never takes longer than about twelve seconds without audio.
- **Theme flip mid-answer.** A canvas cannot inherit `--ink`; a stale ink draws a near-invisible orb. Every path that changes the theme must repaint, including the OS media query.
- **The panel arriving mid-caption.** If the panel mounts before the last word, the orb and the text are shoved sideways while being read. The last word is the only trigger.
- **A failed request.** The page must never stay in `thinking`. A failure lands in the caption and frees the dock.

---

### Task 1: The figures kind

**Files:**
- Modify: `worker/src/contract.ts`
- Modify: `worker/src/prompt.ts`
- Modify: `worker/src/model.ts`
- Test: `worker/test/contract.test.ts`, `worker/test/model.test.ts`

**Interfaces:**
- Produces: `AnswerPayload` gains `{ kind: 'figures'; intro: string[]; figures: Figure[]; note: string; closing: string[]; sources: Source[]; followUps: string[] }` where `Figure = { value: string; label: string }`.
- Produces: `MODEL_SCHEMA.properties.kind.enum` includes `'figures'`; `properties.figures` is `{ type: 'array', items: { type: 'object', additionalProperties: false, required: ['value', 'label'], properties: { value: { type: 'string' }, label: { type: 'string' } } } }`.

- [ ] **Step 1: Write the failing test**

```ts
// worker/test/contract.test.ts
it('accepts a figures payload and rejects a seventh figure', () => {
  const value = { kind: 'figures', intro: ['Three numbers.'], figures: [{ value: '832,000', label: 'extra page views' }], note: 'Measured.', closing: [], sources: [], followUps: [] };
  expect(parseAnswerPayload(value).ok).toBe(true);
  expect(parseAnswerPayload({ ...value, figures: Array.from({ length: 7 }, () => ({ value: '1', label: 'x' })) }).ok).toBe(false);
});
```

- [ ] **Step 2: Run it and watch it fail**

Run: `npm run worker:test -- contract`
Expected: FAIL, `payload: unknown kind`.

- [ ] **Step 3: Add the kind**

`LIMITS` gains `figures: 6`, `figureValueChars: 24`, `figureLabelChars: 120`, `noteChars: 400`. Add `'figures'` to the `AnswerPayload` union, a `parseFigures` beside `parseRows` that validates each item through `text()`, and a `parseFiguresPayload` branch in `parseAnswerPayload` using the key list `['kind','intro','figures','note','closing','sources','followUps']`. `toAnswerPayload` in `model.ts` maps `raw.figures` through untouched (the contract validates it) and passes `sources`.

- [ ] **Step 4: Add the prompt rules**

In `SYSTEM_CONTENT`: `- Return kind figures when the question asks for numbers, results, or impact, using at most six figures taken from the facts.` and `- The answer is spoken aloud: keep the caption under 90 words. For fit and figures, intro plus closing is under 70 words.` Add `'figures'` to the schema's kind enum and the figures array to its properties.

- [ ] **Step 5: Run the worker tests**

Run: `npm run worker:test`
Expected: PASS.

- [ ] **Step 6: Commit** `feat(worker): add the figures artifact and a spoken-length rule`

---

### Task 2: Stage tokens and the page shell

**Files:**
- Modify: `app/globals.css`
- Modify: `app/ask/page.tsx`

**Interfaces:**
- Produces: tokens `--orb`, `--stage`, `--col`, `--panel`, `--dock`; animation tokens `--animate-status-pulse` and `--animate-eq`.
- Removes: `--chat`, `--chat-pad`, `--compose`, `--chat-leading`, `--t-chat`, `--text-chat`, `--animate-ask-pulse`.

- [ ] **Step 1: Replace the chat tokens**

`--orb: 198px; --stage: 1000px; --col: 560px; --panel: 556px; --dock: 560px;` and at the 520 breakpoint block add `--orb: 132px` under a new `max-width: 860px` media query. Delete the five chat tokens and their `@theme inline` bridge lines.

- [ ] **Step 2: Swap the animation tokens**

Replace the `ask-pulse` block with `--animate-status-pulse: status-pulse 1.1s ease-in-out infinite;` and `--animate-eq: eq 0.9s ease-in-out infinite;` plus both keyframes (`status-pulse` fades 0.25 to 1; `eq` moves `height` 3px to 10px).

- [ ] **Step 3: Update the clipping comment and the page shell**

`html:has(.ask), body:has(.ask)` keeps clipping; the comment now names the stage as the phone scroller. `app/ask/page.tsx` keeps `SiteHeader` and `main#main.ask` with the same height classes, adds `voice-page` to the class list, and updates the metadata description to the prototype's.

- [ ] **Step 4: Verify the token gate**

Run: `node scripts/check-tokens.mjs`
Expected: no output, exit 0.

- [ ] **Step 5: Commit** `feat(ask): swap the chat tokens for the stage tokens`

---

### Task 3: The orb

**Files:**
- Create: `components/ask/orb.tsx`
- Test: manual plus the Task 8 assertions

**Interfaces:**
- Consumes: `useTheme()` from `components/use-theme`.
- Produces: `export function Orb({ state }: { state: 'idle' | 'thinking' | 'speaking' })` rendering `<canvas className="orb" aria-hidden="true" />`.

- [ ] **Step 1: Port the draw loop**

Port `voice.html`'s orb verbatim in behaviour: 22 by 22 cells, `pitch = max(3, round(width / 22))`, `cell = max(2, round(pitch * 0.66))`, backing store at `min(2, devicePixelRatio)`, `fillRect` only, the three alpha formulas, `(0.44·sin(0.35t+1.1), -0.30, 0.86)` light, `ResizeObserver` on the canvas, `visibilitychange` stopping the loop, and one static frame when `prefers-reduced-motion` matches.

- [ ] **Step 2: Wire the theme and state**

`useTheme()` supplies `theme`; a `useEffect` on `theme` re-reads `--ink` with `getComputedStyle` and repaints. A `useEffect` on `state` calls `setState` and repaints when reduced motion is on.

- [ ] **Step 3: Verify in a browser**

Run: `npm run dev`, open `/ask/`, check the orb is a lit sphere with a visible rim in both themes; flip the theme and confirm it repaints.

- [ ] **Step 4: Commit** `feat(ask): the dot-matrix orb`

---

### Task 4: Status and captions

**Files:**
- Create: `components/ask/status-line.tsx`
- Create: `components/ask/captions.tsx`

**Interfaces:**
- Produces: `export type StatusWord = 'idle' | 'thinking' | 'speaking' | 'responding'` and `export function StatusLine({ word, note }: { word: StatusWord; note: string })`.
- Produces: `export function Captions({ text, revealed, media }: { text: string; revealed: number; media: boolean })`.

- [ ] **Step 1: Build the status line**

`<p className="status" data-word={word}>` holding a 5px square, the word, a four-bar meter shown only for `speaking`, and the note. The square is `bg-line-strong` at rest, `bg-data` pulsing for `thinking`, `bg-ink` for `speaking`. Meter bars animate only for `speaking` and are static under reduced motion.

- [ ] **Step 2: Build the captions**

Split `text` on whitespace into spans; the first `revealed` carry `data-on`. The paragraph is `role="status" aria-live="polite"`, 38ch, `max-height: 34vh`, its own scroll. `media` selects 17px and the smaller measure; otherwise 20px. Empty text renders nothing (`:empty` hides).

- [ ] **Step 3: Verify**

Run: `npm run lint`
Expected: clean.

- [ ] **Step 4: Commit** `feat(ask): the status line and the captions`

---

### Task 5: The panel

**Files:**
- Modify: `components/ask/fit-card.tsx`
- Create: `components/ask/figure-card.tsx`
- Create: `components/ask/panel.tsx`

**Interfaces:**
- Consumes: `AnswerPayload`, `FitRow`, `Figure`.
- Produces: `export function Panel({ payload }: { payload: AnswerPayload })` rendering the artifact for `fit` or `figures`, or `null` otherwise, plus the `generated by the agent · sources` row.

- [ ] **Step 1: Resize the fit card for 556px**

Score 30px pixel, `of N requirements met outright`, role and org right-aligned, an 84px status column at every width, the evidence link in the second track under the requirement, the foot at 12px with the assumption in clay. Keep the existing status map and 44px-free layout.

- [ ] **Step 2: Add the figure card**

`<div className="figs">` with one row per figure: the value in pixel type in a 150px column, the label beside it, then the note. Collapse to one column at 860.

- [ ] **Step 3: Add the panel and its sources**

`Panel` picks the card and renders `<div className="side__src"><span className="lbl">generated by the agent · sources</span>` with allowlisted links. Unknown kinds render nothing.

- [ ] **Step 4: Verify**

Run: `npm run typecheck`
Expected: clean.

- [ ] **Step 5: Commit** `feat(ask): the generated panel`

---

### Task 6: Speech and the answer controller

**Files:**
- Create: `lib/ask/use-speech.ts`
- Create: `lib/ask/use-answer.ts`
- Delete: `lib/ask/use-ask.ts`

**Interfaces:**
- Produces: `useSpeech(): { supported: boolean; muted: boolean; audible: boolean; toggleMute(): void; speak(text: string, handlers: { onWord(count: number): void; onEnd(): void }): void; stop(): void }`.
- Produces: `useAnswer(): { phase: StatusWord; stage: 'idle' | 'media'; caption: string; revealed: number; payload: AnswerPayload | null; starters: string[]; asked: string[]; muted: boolean; canSpeak: boolean; toggleMute(): void; ask(question: string): void }`.
- Produces: `export function payloadCaption(payload: AnswerPayload): string` joining paragraphs, or intro then closing.

- [ ] **Step 1: Write the speech hook**

`supported` is `typeof window.speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance === 'function'`. `audible` is `supported && !muted`. `speak` cancels first, sets `lang = 'en-US'`, `rate = 1.04`, reveals from `onboundary` by counting words before `charIndex`, and calls `onEnd` from `onend`. `onerror` and the unsupported/muted path run a timer at `clamp(62, 11000 / words, 20)` ms per word. A token counter invalidates every callback after `stop()` or a new `speak`.

- [ ] **Step 2: Write the answer controller**

`ask(q)` aborts the previous request, calls `stop()`, clears the caption and panel, sets `thinking` with `reading the posting` when `q` contains a URL or a domain, else `reading this site`. It awaits `Promise.all([askAgent({ question, history: lastExchange }), wait(520)])`. On success it sets the caption from `payloadCaption`, `revealed: 0`, and starts `speak` with the reveal handler. On the last word it flips `stage` to `media` when the payload is `fit` or `figures`, clears to `idle`, and sets the clause. On failure it puts `FAILURE_TEXT[failure]` in the caption and returns to `idle`.

- [ ] **Step 3: Verify**

Run: `npm run typecheck`
Expected: clean.

- [ ] **Step 4: Commit** `feat(ask): speech and the single-answer controller`

---

### Task 7: The stage, the dock, and the starters

**Files:**
- Rewrite: `components/ask/ask-page.tsx`
- Create: `components/ask/prompt-dock.tsx`
- Create: `components/ask/starters.tsx`
- Delete: `components/ask/composer.tsx`, `components/ask/message.tsx`, `components/ask/transcript.tsx`

**Interfaces:**
- Consumes: `Orb`, `StatusLine`, `Captions`, `Panel`, `Starters`, `useAnswer()`.
- Produces: `PromptDock({ busy, muted, canSpeak, onToggleMute, onSubmit, asked })`, `Starters({ items, hidden, onAsk })`.

- [ ] **Step 1: Compose the stage**

`ask-page.tsx` renders `<div className="stage" data-state={stage}>` with `stage__col` holding the orb, the `h1` screen-reader heading, the status line, the captions, and the starters, then `aside.stage__side` holding the panel. The stage is a grid capped at `--stage`: `align-content: center`, `align-items: start`, `justify-content: center`, columns `minmax(0,560px) 0` idle and `336px minmax(0,556px)` media with a 44px gap, both transitioned 460ms. At 860 the columns collapse to one and the stage becomes the scroller.

- [ ] **Step 2: Build the dock**

Field, mute, send, gap 10, all 44px, max 560px. `Escape` leaves for `/`. Arrow keys walk `asked`. The input takes focus on mount. The mute control is `aria-pressed` with `Volume2` / `VolumeX` from `pixelarticons/react`. A `<noscript>` line keeps the email fallback.

- [ ] **Step 3: Build the starters**

A bordered list of 44px rows, each with an indigo arrow, hidden when the stage is media or while busy.

- [ ] **Step 4: Delete the chat shell**

Remove the three files and every import of them, including `--chat-*` classes and the channel header.

- [ ] **Step 5: Verify**

Run: `npm run build && npm run serve`, then check the page at 1440 and 390: one answer replaces the last, the panel opens only after the caption finishes, the document does not scroll.

- [ ] **Step 6: Commit** `feat(ask): the voice stage`

---

### Task 8: Browser tests

**Files:**
- Rewrite: `tests/e2e/ask.spec.ts`
- Modify: `tests/e2e/ask-fixtures.ts`

**Interfaces:**
- Consumes: the existing `interceptAsk`, `openAsk`, `expectNoSeriousViolations`, `settleFrames`, `THEMES` helpers.

- [ ] **Step 1: Stub speech at the boundary**

In an init script, replace `window.speechSynthesis` with a recorder: `speak` sets `onstart`, then fires `onboundary` for each word at 0ms and `onend` at 20ms; `cancel` clears. Tests assert the orb state and the revealed count through it, and the muted path through the timer.

- [ ] **Step 2: Cover the acceptance checks**

One test per numbered check in the spec: no page scroll at 1440 and 768; the stage scrolls at 390; no horizontal overflow at 320, 390, 768, 1440; no panel mid-answer; panel top equals orb top after; orb cell count and per-state frames; status never `speaking` when muted; caption reveals progressively and survives; phone order and panel visible; reload and back navigation start fresh.

- [ ] **Step 3: Keep the invariants**

One request per submit and none on load or theme flip; the fit rows and evidence links render; a `figures` payload renders its card; follow-ups send their question; `Escape` leaves; axe is clean in both themes, cold and after a fit; every target clears 44px.

- [ ] **Step 4: Run them**

Run: `npm run test:e2e`
Expected: PASS.

- [ ] **Step 5: Commit** `test(ask): rewrite the suite for the voice stage`

---

### Task 9: Docs and the gate

**Files:**
- Modify: `DESIGN.md`, `AGENTS.md`, `PORTING.md`, `MANIFEST.txt`
- Modify: `scripts/check-artifacts.mjs` if it asserts the removed chat markup

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Rewrite the Agent page section**

Orb, status, captions, panel, dock; the sizes 20/17/18; the tokens; what indigo marks; the 14px radius on the panel; the phone order. Remove the channel header, avatar, tag, and time lines.

- [ ] **Step 2: Update `AGENTS.md`**

The two-document description, the tree rows for the ask components and `lib/ask`, the invariant that names the chat shell, the transcript traps, and the state log.

- [ ] **Step 3: Record the port decision**

`PORTING.md` gains the decision to build `voice.html` and retire the chat shell; append the reasoning to `MANIFEST.txt` without touching the existing record.

- [ ] **Step 4: Run the gate**

Run: `npm run check`
Expected: lint, build, typecheck, worker typecheck, worker tests, tokens, artifacts, and chromium all pass.

- [ ] **Step 5: Commit** `docs: record the voice stage`

- [ ] **Step 6: Whole-branch review, then one fix round if needed**
