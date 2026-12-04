# Matrix orb for `/ask/`

2026-12-02. Short design. Decision already made with the author: the rare-ui `matrix-orb`
component replaces the hand-drawn orb, drawn in ink, and its own label replaces the status line.

## Intent

The `/ask/` orb has been a local canvas: 22 square cells on an integer pitch, lit by a light
fixed in screen space, in `--ink` at varying alpha. The author wants the `matrix-orb` registry
item instead — soft round dots, three orbiting heat sources for `thinking`, and a ripple for
`listening`. The page keeps its ink-only rule, and the component's own `role="status"` label
becomes the status readout.

## What the component is

`swamimalode07/rare-ui/matrix-orb`, resolved by `npx shadcn@latest add`. It is a client canvas
that draws `dots × dots` circles with a gaussian radial falloff inside a `d > 1.12` circle mask.
Intensity is expressed as dot **radius**, not alpha, and one flat `color` is set on the context.
`state` is `idle | listening | thinking`, animated with per-state weight blending and a spring on
the scale. It renders its own `<span role="status" aria-live="polite">` under the canvas, and
handles `prefers-reduced-motion` itself by drawing one frame per state.

## Constraints

- **The CLI would clobber `lib/utils.ts`**, replacing the `createCn` font-size registrations with
  `export { cn } from "cn"`. The component file is therefore vendored by hand from the registry
  payload; `lib/utils.ts` is untouched. This is a named trap in `AGENTS.md`.
- **Ink only.** `--ink` is read with `getComputedStyle` and passed as `color`. A canvas cannot
  inherit a custom property, so the value is re-read on a `data-theme` mutation and on
  `prefers-color-scheme`, and passed as state so the component's effect (which lists `color` in its
  deps) repaints. Never `--data`, never `--assume`.
- **The orb box still transitions** 198 → 132 → 88px over 460ms with the stage. The component sets
  `width`/`height` inline from `size`, which would pin the canvas and defeat the CSS transition. One
  documented local edit adds a `canvasClassName` prop and lets the caller own the box; the buffer
  stays at the 198px geometry and is downscaled by CSS. That is safe here because the drawing is
  arcs and gaussians, not an integer pitch — the reason the prototype avoided scaling its squares
  does not apply.
- **One live region, not two.** The status line is removed. The component's label is the only
  status readout, and `labels` is computed from the page phase so all four words survive.

## Decisions

1. **Vendor the file** at `components/ui/matrix-orb.tsx` with one local edit: a `canvasClassName`
   prop; the inline `width`/`height` style is skipped when it is set.
2. **Keep `components/ask/orb.tsx` as a thin wrapper.** It maps phase to component state, computes
   the labels, reads ink, and renders the component. This keeps `canvas.orb` and a `.status` root
   with `data-word` as the test hooks, so most of `ask.spec.ts` survives unchanged.
3. **State mapping.** `thinking → thinking`; `speaking` and `responding → listening` (the ripple is
   the voice pattern); everything else `idle`.
4. **Labels.** The label is `${phase} · ${note}` for every phase: `idle · waiting for a question`,
   `thinking · reading the posting`, `speaking · answer`, `responding · sound off`,
   `responding · no voice in this browser`. `note` already carries the clause, so all of the status
   line's copy survives and the tests that read it keep passing. The component's state and the label
   are computed separately: the label is a prop read on render, not a key of the component's map.
5. **Delete `components/ask/status-line.tsx`.** The 5px square, the four-bar meter, and the
   11px/0.1em uppercase treatment go with it. The label is the component's own `text-sm
   text-foreground/70`, which resolves to `--ink` at 70%.
6. **`size={198}`** for the buffer geometry; the CSS box transitions.
7. **Docs.** `DESIGN.md` Agent page: the orb paragraph describes dots, radii, ink, the three
   component states and the four words; the status paragraph becomes a sentence about the label and
   what `responding` means. `AGENTS.md`: the tree row for `components/ui/matrix-orb.tsx`, the
   orb trap, and the state log.

## Non-goals

- No audio level is wired to `level`; the component's internal envelope drives amplitude. There is
  no analyser and adding one is out of scope.
- No colour, gradient, or glow. The component's `#F75001` default is never used.
- No change to the Worker, the contract, or the caption.

## Verification

`npm run check` (lint, build, both typechecks, 233 worker tests, tokens, artifacts, Chromium), then
Firefox and WebKit over `ask.spec.ts`. Assertions that read `.meter` or the 5px square are removed;
the rest keep their selectors. New tests pin that muting mid-answer shows `responding · sound off`
and the caption keeps revealing, that a state change draws a different static frame under reduced
motion, and that turning reduced motion on while the page is open stops the animation. The last one
failed before the fix, which is why the vendored component reads the setting through a subscription.
