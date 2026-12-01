# Ask page: the voice stage, ported wholesale

2026-12-01. Design for replacing the `/ask/` chat shell with the prototype's agent page
(`van-sirisouk-concept-2/voice.html`). Approved by the owner: "I want the prototype wholesale."

## Intent

`/ask/` today is the prototype's *previous* agent page (`ask.html`): a channel header, a
transcript of avatar heads, and a composer. The prototype's `AGENTS.md` calls `voice.html` the
shipped mode and `ask.html` "previous... do not extend it". The rebuild adopts the shipped page:
one question, one spoken answer, one artifact — no transcript, no scrollback.

The argument the page makes is the argument the site makes: it says only what it can back up.
The orb is an instrument, not decoration; the status never claims to speak when it is silent;
the panel is data the reader can check row by row.

## Goals

- The page looks and behaves like `voice.html`: orb, status line, captions, generated panel,
  prompt dock, at 1440 down to 320.
- Speech on by default through the browser's `speechSynthesis`, with a 44px mute toggle.
- A real answer replaces the previous one entirely. Reload and back navigation start fresh.
- The Worker keeps producing structured data; the page renders artifacts, never markdown.
- `DESIGN.md` and `AGENTS.md` describe the page that exists when this lands.

## Non-goals

- No microphone, no voice input, no recording. Text in, text plus optional speech out.
- No transcript, history pane, scrollback, retry row, or conversation storage.
- No change to the portfolio page, the Worker's URL guard, corpus, CORS, or rate limit.
- No new runtime dependency.

## Anti-goals

- An orb that reads as a loading spinner. If the dots are not a lit sphere on a 22 cell grid,
  the page has failed at its one piece of visual identity.
- A status that says `speaking` while the page is muted, or in a browser without
  `speechSynthesis`.
- A panel that appears mid-caption, shoving the orb and the words sideways while they are being
  read.
- A second scrollbar. The document clips; exactly one thing scrolls at any width.

## Constraints that do not move

From `AGENTS.md` and `DESIGN.md`:

- The static export stays static. No route handler, no `output: "server"`.
- `/ask/` sends one `POST` per submitted question and nothing on load, reload, or theme change.
  `speechSynthesis` makes no requests, so speech does not break this.
- Model output and fetched page text are untrusted. No `dangerouslySetInnerHTML`, no class name
  built from content, no link that is not in `ALLOWED_SOURCE_HREFS`.
- 44 by 44 on every interactive target. Pixel type never below 18px. Indigo `#2b3a8f` is for
  measured values, the initials, and the focus ring — plus the documented `/ask/` marks.
- Radii: controls 8px, the panel 14px. Nothing is a pill.
- Theme is the only stored value. Two ramps plus the pre-paint script stay as they are.

## Approaches considered

1. **Reskin the transcript.** Keep the chat shell, restyle it with the orb above the transcript.
   Cheapest by far, and wrong: the screenshot has no transcript, and the prototype's whole
   sequencing argument (the layout does not move until the answer finishes) only exists because
   there is one answer.
2. **Port `voice.html` wholesale, mock engine and all.** Faithful look, but it throws away the
   real Worker that already returns `answer` / `fit` / `refusal` with validated sources and
   follow-ups. It also drops the accessibility work the current page has.
3. **Port `voice.html` wholesale onto the existing Worker.** The page, its CSS, its orb and its
   sequencing are the prototype's. The data path stays ours: one validated payload per submit,
   rendered as captions plus a panel. **(Chosen.)**

## The page

`app/ask/page.tsx` keeps its shell (`SiteHeader` plus `main.ask`). Everything inside `main.ask`
is new.

### Layout

Two tokens replace the chat shell's `--chat`, `--chat-pad`, `--compose`, `--t-chat` and
`--chat-leading`:

```
--orb: 198px          /* idle; 132px with the panel open; 88px on a phone with the panel */
--stage: 1000px       /* the stage's max width; the idle column caps at 560px */
```

- `html:has(.ask)` and `body:has(.ask)` clip and take `height: 100%`, as today.
- `main.ask` is `100dvh` minus `--bar-top`, `--bar-h`, and 32px, offset below the bar. It is a
  column: stage, then dock.
- The stage is a grid capped at 1000px: `align-content: center`, `align-items: start`,
  `justify-content: center`. Idle track is `minmax(0, 560px) 0`; media is
  `336px minmax(0, 556px)` with a 44px gap, transitioned over 460ms
  `cubic-bezier(0.2, 0.8, 0.2, 1)`.
- The dock is centred at 560px: field, mute, send, gap 10, all 44px. The field draws its edge as
  an inset shadow so it stays 44px.
- At 860px and below the stage becomes one column and is the only scroller; the media state puts
  the panel as the next grid row, not a second track.

### The orb

A React client component wrapping one `<canvas>`, ported from the prototype, not reinvented:

- 22 by 22 cells. `pitch = Math.round(width / 22)`, `cell = Math.round(pitch * 0.66)`; both
  integers so every dot is a whole square. Backing store resampled at
  `min(2, devicePixelRatio)`. Never scaled by CSS.
- A cell survives the circle test `nx² + ny² <= 1` and stores `nz = sqrt(1 - nx² - ny²)`.
  Drawn with `fillRect`, never arcs.
- Light is fixed in screen space and drifts: `L = (0.44·sin(0.35t + 1.1), -0.30, 0.86)`,
  `front = max(0, N·L)²`.
- Alpha of `--ink`: idle `0.28 + 0.60·front·(0.75 + 0.25·breathe)`, thinking
  `0.22 + 0.10·front + 0.58·band`, speaking `0.26 + 0.30·front + (0.10 + 0.40·amp)·ring`.
- `ResizeObserver` re-runs sizing when the state changes the box, because the CSS transition
  animates the width. The loop stops on `visibilitychange`. `prefers-reduced-motion` gets one
  static frame per state.
- The ink colour is re-read from `--ink` on any theme change. A canvas cannot inherit a custom
  property; a stale ink draws an invisible orb on the new ground. The page's `useTheme` hook is
  the trigger, so the OS media-query path is covered too.

### Status

`<p class="status" data-word>`, one row under the orb: a 5px square, the word, the level meter,
and a clause.

- Words: `idle`, `thinking`, `speaking`, `responding`. Clauses: "waiting for a question",
  "reading this site" / "reading the posting", the answer's own short clause, "sound off",
  "fit check on the right".
- The square's colour, the pulse, and the four-bar meter are driven by `data-word`, not by the
  layout state, because the panel can be open while the answer is still arriving.
- `speaking` only while audio is actually playing. Muted, or no `speechSynthesis`, is
  `responding` with "sound off" and no meter.

### Captions

The caption block is the answer, and the accessible equivalent of the voice.

- One `<p role="status" aria-live="polite">`, 38ch, `34vh` with its own scroll. 20px idle,
  17px with the panel open; 18px and 17px on a phone.
- Every word is in the DOM from the first frame as a `<span>`, revealed by flipping a class that
  changes opacity only. A screen reader therefore has the complete answer immediately, and there
  is no per-word `aria-live` storm.
- With audio, the reveal follows `SpeechSynthesisUtterance.onboundary`. Without audio — muted,
  unsupported, or a test browser with no voices — a 62ms-per-word timer (40ms under reduced
  motion) keeps the rhythm.
- The full answer survives until the next prompt replaces it.

### The panel

The panel is data. It renders one of two artifacts, both built from the validated payload:

- `fit`: pixel score at 30px, `of N requirements met outright`, role and org, one row per
  requirement on an 84px status column with the evidence link under the requirement, and the
  assumption note in clay.
- `figures`: one row per figure, the number in pixel type in a 150px column beside its label,
  then a note.

Below either: `generated by the agent · sources` and the allowlisted anchor links. The panel is
at most 556px wide; it is not a full-width table.

### Prompt dock

Field, mute, send. Placeholder `ask, or paste a job link...`. The mute control is a 44px
`aria-pressed` toggle, labelled by its state ("Turn the voice off" / "Turn the voice on"), with a
speaker glyph from `pixelarticons`. Sound is on by default; the first submit is the gesture that
lets the browser speak.

`Enter` sends. `Escape` leaves for `/`. `ArrowUp` / `ArrowDown` walk the questions asked this
session. Nothing is stored.

### Sequencing

1. Submit: cancel any speech, remove the panel, clear the caption, hide the starters, set
   `thinking`. The request goes out now.
2. `thinking` holds for at least 520ms, so a fast answer never flickers the status.
3. Response arrives: status `speaking` (or `responding` when silent), the caption reveals, the
   orb draws rings, and the layout does not move.
4. On the last word only: insert the panel if the payload has one, flip the stage to media, and
   let the orb resize and the columns shift. The panel is never visible while the caption is
   still revealing.
5. Completion: `idle`, with a clause naming what is on the right. A payload with no artifact
   returns the stage to `idle` and never splits.

The starters come back after a plain answer, and hold the payload's follow-ups when it has them.

### Phones

One column, in this order: orb, status, captions, then the panel as the next grid row. The orb
drops to 88px with the panel open. Only the stage scrolls. When the panel opens below the fold,
scroll about 160px so its top edge shows — not to the top, which would take the orb and captions
away at the moment they finish.

## Speech

A `use-speech` hook owns the browser's speech queue:

- Picks an `en-US` voice when one exists, else the default.
- `cancel()` before every new utterance, on mute, and on unmount.
- Reports `onstart`, `onboundary`, `onend`, `onerror` upward; an `error` falls back to the timer
  rather than leaving the page stuck in `speaking`.
- Reports `supported: false` when `speechSynthesis` is missing, so the status never claims to
  speak.

Mute is in-memory state only. It resets on reload, like everything else on this page.

## Contract

`worker/src/contract.ts` gains one kind:

```ts
{ kind: 'figures'; intro: string[]; figures: { value: string; label: string }[];
  note: string; closing: string[]; sources: Source[]; followUps: string[] }
```

Limits: 6 figures, value 24 chars, label 120 chars, note 400 chars; `value` is text, validated
like every other string, never parsed as a number and never used to build a class.

`worker/src/prompt.ts` adds one rule: return `kind: figures` when the question asks for numbers or
results, with at most six figures taken from the facts.

Nothing else in the Worker changes. The handler, URL guard, corpus, CORS, and rate limit are
untouched.

## Client state

`lib/ask/use-ask.ts` is rewritten as a single-answer controller:

```ts
type Answer = { payload: AnswerPayload; text: string } | { failure: AskFailure };
```

It owns `phase` (`idle` / `thinking` / `speaking` / `responding`), the current answer, the
question history for the arrow keys, the caption reveal progress, and the abort on unmount. It
sends the previous exchange as `history` so "show me the numbers" resolves, which the Worker
already supports; the previous answer is still gone from the screen.

## Tests

`tests/e2e/ask.spec.ts` is rewritten around the prototype's acceptance checks:

1. `scrollHeight === innerHeight` at 1440 and 768; the stage scrolls on a phone; no horizontal
   overflow at 320, 390, 768, 1440.
2. Mid-answer: no panel in the DOM, the orb at full size.
3. After the answer: the panel exists, its top edge equals the orb's top edge, the group is
   centred.
4. Orb: 22 cells across, integer pitch, whole squares, a readable rim, a distinct pattern per
   state, one static frame under reduced motion, correct ink in both themes.
5. The status never says `speaking` while muted or unsupported.
6. The caption reveals progressively and the full text survives until the next prompt.
7. On a phone the order is orb, captions, panel, and the panel's top is visible.
8. Reload and back navigation start a fresh session.

Plus the invariants the current suite already guards: one request per submit and none on load,
the fit rows and evidence links render from the payload, follow-ups send their question, Escape
leaves, every target is 44px, axe reports no violations, and `/ask/` still has no footer.

Speech is stubbed at the `window.speechSynthesis` boundary in the browser tests; headless
Chromium has no voices, so the tests assert the muted/`responding` path and the timer reveal.

## What is deleted

`components/ask/message.tsx` and `components/ask/transcript.tsx` go. `ask-page.tsx`,
`composer.tsx` and `fit-card.tsx` are rewritten in place. The channel header and the
`--chat-*` / `--compose` / `--t-chat` tokens go.

## Docs

- `DESIGN.md`: the Agent page section is rewritten — orb, status, captions, panel, prompt dock,
  the type steps 20/17/18, the tokens, and what indigo marks on this page.
- `AGENTS.md`: the two-document description, the tree, the invariants that name the chat shell,
  the traps that describe the transcript scroller, and the state log.
- `PORTING.md`: the port contract plus a decision recording the move from `ask.html` to
  `voice.html`.
- `MANIFEST.txt`: appended, never rewritten.

## Calls I made

- Speech uses the built-in `speechSynthesis`, no TTS service: zero requests, zero dependencies,
  and the caption reveal already degrades to a timer.
- The caption keeps all words in the DOM at opacity 0 rather than appending spans as it speaks.
  Same visual result, honest for a screen reader.
- The previous exchange is sent as `history`, so a follow-up resolves, even though the previous
  answer leaves the screen. This is the one place the real build does more than the prototype's
  mock.
- The header keeps its current behaviour, where the island's pill reads `Site` on `/ask/` and
  returns you to the portfolio. The prototype's pressed `Ask` label is a header change, not a
  page change, and the header is not part of this work.
- Figures is included rather than deferred: the panel is half the page, and a panel with one
  artifact would be a different page.

## Rulings from the builder check

- **The caption** is `intro + closing` for `fit` and `figures`, and `paragraphs` for `answer` and
  `refusal`. The artifact is never read aloud. A payload with no prose opens the panel immediately and
  never enters `speaking`.
- **Length.** The prompt caps the spoken answer at 90 words; the timer interval scales to an eleven
  second budget, and speech is chunked on sentence ends so a dropped `onend` cannot strand the page.
  There is no skip affordance — the answer is short by contract instead.
- **A failure** puts its message in the caption, removes the panel, returns the starters, and sets the
  status to `idle` with `ask again`. The dock is never left busy.
- **On a phone** the caption drops its own scroll box, so the stage stays the only scroller. On desktop
  the caption takes a tab stop, because a long answer overflows it and a keyboard reader has to reach
  the rest.
- **A new question always wins.** It aborts the in-flight request and cancels speech, at any phase.
- **Muting mid-answer** continues the reveal on the timer from the current word. Unmuting does not
  resume; the next answer uses the new setting.
- **The starters** are fixed copy in `content/ask.ts` and never submit a live third-party URL.
- **Follow-ups stay visible** when the panel is open, where the prototype hides the starters. This is a
  deliberate deviation: the payload carries them, and hiding them wastes the model's work.
- **The Worker changes more than one rule:** the schema gains `figures`, and the adapter maps it.
- **History is the whole session**, capped at six turns, with the caption text as the assistant content.
- **The orb observes the theme itself**, with a `MutationObserver` on `data-theme` and a listener on
  `prefers-color-scheme`. A separate `useTheme` instance does not re-render when the header toggles the
  attribute, and the OS ramp arrives with no attribute at all.
- **A plain answer shows its sources** under the caption, so the page's claim holds without an artifact.

## Size

T3. More than 200 changed lines across more than five files, a contract change, and more than
six tasks. Full subagent-driven development: one review per task, then one whole-branch review.
