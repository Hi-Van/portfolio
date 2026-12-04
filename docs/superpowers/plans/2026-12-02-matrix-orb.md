# Matrix Orb Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `/ask/` page's hand-drawn canvas orb with the rare-ui `matrix-orb` registry component, drawn in ink, with the component's own label replacing the status line.

**Architecture:** The registry file is vendored into `components/ui/matrix-orb.tsx` with one local edit. `components/ask/orb.tsx` survives as a thin wrapper that maps the page phase onto the component's three states, reads `--ink` on both theme paths, and builds the label from `phase` and `note`. `components/ask/status-line.tsx` is deleted; its words move into the label.

**Tech Stack:** Next.js App Router (static export), React 19, Tailwind v4, canvas 2D, Playwright, Biome, shadcn CLI.

**Spec:** `docs/superpowers/specs/2026-12-02-matrix-orb-design.md`

## Global Constraints

- **Ink only.** The orb is drawn in `--ink`. Never `--data`, never `--assume`, never the component's `#F75001` default. Re-read the ink on both a `data-theme` mutation and a `prefers-color-scheme` change.
- **Do not let the CLI touch `lib/utils.ts`.** It replaces the `createCn` font-size registrations with `export { cn } from "cn"`. Revert that file immediately after vendoring.
- **`lib/utils.ts` must keep `createCn` with the ten `text-*` tokens** (`display`, `h2`, `num`, `num-inline`, `lead`, `body`, `nav`, `small`, `micro`, `chat`).
- **Keep the rendered hooks:** the canvas keeps `className="orb"` and the orb root keeps `className="status"` with `data-word={phase}`, because `ask.spec.ts` reads `canvas.orb`, `.orb`, `.status[data-word]`, and `.status` text.
- **The orb box still transitions** 198 → 132 → 88px; `.orb` keeps its `transition` and its `var(--orb)` size.
- **Reduced motion** draws one static frame per state. The component already handles this; do not add a second loop.
- **One live region.** The orb label is the only status readout. Delete `.meter`, the 5px square, and the uppercase treatment with `status-line.tsx`.
- **No new dependency.** The registry item has none.
- **`npm run check` is the gate.** Do not claim a step passed without its output.

## Review Focus

- **A slow or stubbed `speechSynthesis`:** the label must say `speaking` only while audio is really playing, and `responding · sound off` when muted. A label that trusts the phase alone will lie about audio.
- **Theme flip mid-animation:** flipping to dark while the orb is speaking must repaint the dots in the dark ink. A `color` prop captured once will leave a near-invisible orb.
- **Muting mid-answer:** the label must change from `speaking · answer` to `responding · sound off` without the caption stalling.
- **A browser with no voices:** the mute button is disabled and the label must still say `responding · no voice in this browser`.
- **Reduced motion:** the orb must be static between state changes, and must still change once per state. A loop that keeps ticking fails the frame-equality test.

---

### Task 1: Vendor and wire the matrix orb

**Files:**
- Create: `components/ui/matrix-orb.tsx` (vendored, then edited)
- Create (rewrite): `components/ask/orb.tsx`
- Delete: `components/ask/status-line.tsx`
- Modify: `components/ask/ask-page.tsx:7`, `:13-21`, `:88-90`
- Test: `tests/e2e/ask.spec.ts` (the `status` describe block, `:691-760`)

**Interfaces:**
- Consumes: `Phase` from `@/lib/ask/phase`; `note: string` from `useAnswer()`.
- Produces: `export function Orb({ phase, note }: { phase: Phase; note: string })`; it renders the vendored `MatrixOrb` and nothing else. `MatrixOrbState = 'idle' | 'listening' | 'thinking'` is re-exported by the vendored file.

- [ ] **Step 1: Write the failing test**

In `tests/e2e/ask.spec.ts`, inside `test.describe('status', ...)`, add this test before the mute test:

```ts
test('the status is the orb component label', async ({ page }) => {
	await openAsk(page);

	await expect(page.locator('.status')).toHaveAttribute(
		'data-word',
		'idle'
	);
	await expect(page.locator('.status [role="status"]')).toContainText(
		'waiting for a question'
	);
});
```

In the mute test, replace

```ts
await expect(page.locator('.meter')).toBeHidden();
```

with

```ts
await expect(page.locator('.status [role="status"]')).toContainText(
	'responding · sound off'
);
await expect(page.locator('.meter')).toHaveCount(0);
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx playwright test --project=chromium tests/e2e/ask.spec.ts -g "orb component label|never says speaking"`
Expected: both fail; `.status [role="status"]` resolves to no element.

- [ ] **Step 3: Vendor the component**

Run:

```bash
npx shadcn@latest add swamimalode07/rare-ui/matrix-orb --yes
git checkout -- lib/utils.ts
git status --short
```

Expected: `git status --short` shows `?? components/ui/matrix-orb.tsx` and nothing else. If `lib/utils.ts` still differs, restore it again and stop.

- [ ] **Step 4: Apply the one local edit to `components/ui/matrix-orb.tsx`**

Add `canvasClassName?: string` to `MatrixOrbProps`, destructure it beside `className`, and replace the canvas element with:

```tsx
<canvas
  ref={canvasRef}
  aria-hidden
  className={cn('block', canvasClassName)}
  style={canvasClassName ? undefined : { width: size, height: size }}
/>
```

Rationale to keep as a comment above it: the CSS box owns the size so the stage transition can run; the buffer stays at the `size` geometry and is downscaled.

- [ ] **Step 5: Rewrite `components/ask/orb.tsx`**

```tsx
'use client';

import { useEffect, useState } from 'react';
import MatrixOrb, { type MatrixOrbState } from '@/components/ui/matrix-orb';
import type { Phase } from '@/lib/ask/phase';

const STATE: Record<Phase, MatrixOrbState> = {
	idle: 'idle',
	thinking: 'thinking',
	speaking: 'listening',
	responding: 'listening',
};

/** The buffer geometry. The CSS box transitions; this never changes. */
const SIZE = 198;

function readInk(): string {
	const value = getComputedStyle(document.documentElement)
		.getPropertyValue('--ink')
		.trim();

	return value === '' ? 'transparent' : value;
}

export function Orb({ phase, note }: { phase: Phase; note: string }) {
	const [ink, setInk] = useState('transparent');

	useEffect(() => {
		const scheme = window.matchMedia('(prefers-color-scheme: dark)');
		const read = () => setInk(readInk());
		const observer = new MutationObserver(read);

		observer.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ['data-theme'],
		});
		scheme.addEventListener('change', read);
		read();

		return () => {
			observer.disconnect();
			scheme.removeEventListener('change', read);
		};
	}, []);

	return (
		<MatrixOrb
			className="status"
			data-word={phase}
			state={STATE[phase]}
			labels={{ [STATE[phase]]: `${phase} · ${note}` }}
			size={SIZE}
			color={ink}
			canvasClassName="orb"
		/>
	);
}
```

`labels` is keyed by the component's state, so the same key is written with a computed value; that is how four words ride three states. `data-word` and `className` reach the root through `React.ComponentProps<'div'>` and `{...props}`.

- [ ] **Step 6: Update `components/ask/ask-page.tsx`**

- Drop `import { Orb, type OrbState } from './orb'` and `import { StatusLine } from './status-line'`.
- Delete `orbState()` entirely (`:13-21`).
- Replace the two elements with one:

```tsx
<Orb phase={phase} note={note} />
```

- [ ] **Step 7: Delete the status line**

```bash
git rm components/ask/status-line.tsx
```

- [ ] **Step 8: Run the ask suite**

Run: `npx playwright test --project=chromium tests/e2e/ask.spec.ts --reporter=line`
Expected: PASS, with the two changed tests included. Then run
`grep -rn "status__\|animate-eq" components app` and expect no output; `status__dot`, `status__word`,
`status__note` and the meter are gone with the deleted file. The `animate-eq` keyframes in
`app/globals.css` may be deleted if nothing else uses them.

- [ ] **Step 9: Commit**

```bash
git add components/ui/matrix-orb.tsx components/ask/orb.tsx components/ask/ask-page.tsx tests/e2e/ask.spec.ts
git commit -m "feat(ask): draw the orb with the matrix component

The hand-drawn 22-cell canvas is replaced by the rare-ui matrix-orb
registry item, vendored by hand so the shadcn CLI cannot rewrite
lib/utils.ts. The page keeps its ink-only rule: the wrapper reads --ink
on a data-theme mutation and on prefers-color-scheme and passes it as
the component's colour.

The component's own role=status label replaces the status line. Its
label is built from the phase and the note, so idle, thinking, speaking
and responding all survive along with the clause under them."
```

---

### Task 2: Docs

**Files:**
- Modify: `DESIGN.md` (Agent page: the orb and status paragraphs, lines 306-316)
- Modify: `AGENTS.md` (tree row, the orb trap, the state log)

**Interfaces:**
- Consumes: nothing executable.
- Produces: nothing executable.

- [ ] **Step 1: Replace the orb and status paragraphs in `DESIGN.md`**

The orb paragraph must say: a canvas, 198px idle, 132px with the panel, 88px on a phone with the panel; a matrix of round dots on an 11×11 grid, each dot's radius carrying the intensity, inside a circular mask; three orbiting heat sources for `thinking` and a ripple for `speaking`; drawn in `--ink`, never a colour; the ink re-read on a `data-theme` mutation and on a `prefers-color-scheme` change because a canvas cannot inherit a custom property.

The status paragraph must say: the component's own label under the canvas, a `role="status"` live region, 14px ink at 70%, reading `phase · note` — `idle · waiting for a question`, `thinking · reading the posting`, `speaking · answer`, `responding · sound off` or `responding · no voice in this browser`. State that `speaking` means audio is really playing, and that the square, the meter, and the uppercase treatment are gone.

- [ ] **Step 2: Update `AGENTS.md`**

- Tree: add `components/ui/matrix-orb.tsx` as the vendored orb canvas with its local `canvasClassName` edit, and remove `status-line` from the `components/ask/` list.
- Traps: rewrite the orb trap. The orb is a canvas inside a vendored component; it takes `color` as a prop, so the wrapper re-reads `--ink` on the attribute and on the OS scheme, and the component's effect lists `color` in its deps, which is what repaints it. The label is `${phase} · ${note}`, keyed by the component's state, so the four words ride three states.
- State: append a dated paragraph for this change with the verified test counts.

- [ ] **Step 3: Check the docs build cleanly**

Run: `npm run lint:design`
Expected: 0 errors, 0 warnings.

- [ ] **Step 4: Commit**

```bash
git add DESIGN.md AGENTS.md docs/superpowers/specs/2026-12-02-matrix-orb-design.md
git commit -m "docs: describe the matrix orb and its single status label"
```

---

### Task 3: Gate and browsers

**Files:** none.

**Interfaces:** none.

- [ ] **Step 1: Run the gate**

Run: `npm run check`
Expected: `check: passed` — lint, build, site typecheck, worker typecheck, 233 worker tests, tokens, artifacts, 151+ Chromium tests.

- [ ] **Step 2: Run Firefox and WebKit over the ask spec**

Run: `npx playwright test --project=firefox --project=webkit tests/e2e/ask.spec.ts --reporter=line`
Expected: all pass in both engines. Canvas colour comparisons use `expectSameColour`, which allows a channel round-trip of one.

- [ ] **Step 3: Report**

Report the tier, the counts, and anything the gate surfaced. Do not push or open a PR unless asked.
