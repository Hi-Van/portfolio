---
version: alpha
name: Van Sirisouk Portfolio
description: Warm paper, ink-blue type, pixel figures, and colour that only ever carries meaning.
colors:
  primary: "#131a2b"
  secondary: "#2b3a8f"
  neutral: "#fbfaf6"
  card: "#ffffff"
  text: "#303645"
  muted: "#5b6272"
  surface: "#f4f4f1"
typography:
  display:
    fontFamily: Geist Pixel
    fontSize: 68px
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: 0
  figure:
    fontFamily: Geist Pixel
    fontSize: 40px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: 0
  figure-inline:
    fontFamily: Geist Pixel
    fontSize: 22px
    fontWeight: 400
    lineHeight: 1.25
    letterSpacing: 0
  label:
    fontFamily: Instrument Sans
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.62
    letterSpacing: 1.1px
  lead:
    fontFamily: Instrument Sans
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.56
  body:
    fontFamily: Instrument Sans
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.62
  chat:
    fontFamily: Instrument Sans
    fontSize: 16.5px
    fontWeight: 400
    lineHeight: 1.62
  nav:
    fontFamily: Instrument Sans
    fontSize: 15px
    fontWeight: 500
    lineHeight: 1.62
    letterSpacing: "-0.15px"
  small:
    fontFamily: Instrument Sans
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.62
    letterSpacing: "-0.13px"
  micro:
    fontFamily: Instrument Sans
    fontSize: 11px
    fontWeight: 400
    lineHeight: 1.62
  footer:
    fontFamily: Instrument Sans
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.62
rounded:
  island: 10px
  control: 8px
  chip: 7px
  secondary: 6px
  surface: 14px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  xxl: 32px
  row: 68px
  section: 124px
components:
  nav-island:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.primary}"
    rounded: "{rounded.island}"
    height: 60px
    padding: "0 7px 0 22px"
  nav-link:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.text}"
    rounded: "{rounded.control}"
    height: 44px
    padding: "0 14px"
    typography: "{typography.nav}"
  menu-sheet:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.primary}"
    rounded: "{rounded.island}"
    padding: "4px 12px 12px"
  button-outline:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.primary}"
    rounded: "{rounded.control}"
    height: 44px
    padding: "0 20px"
    typography: "{typography.nav}"
  social-cell:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.neutral}"
    rounded: "{rounded.control}"
    size: 44px
  badge:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.chip}"
    height: 32px
    padding: "0 13px 0 10px"
    typography: "{typography.small}"
  metric-figure:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.secondary}"
    typography: "{typography.figure}"
  metric-inline:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.secondary}"
    typography: "{typography.figure-inline}"
  name-mark:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.secondary}"
    typography: "{typography.display}"
  footer-meta:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.muted}"
    typography: "{typography.footer}"
  agent-composer:
    backgroundColor: "{colors.card}"
    textColor: "{colors.primary}"
    rounded: "{rounded.control}"
    height: 44px
    padding: "0 20px"
    typography: "{typography.chat}"
  agent-fit-card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.text}"
    rounded: "{rounded.surface}"
    padding: "18px 20px 16px"
---

## Overview

A one-page portfolio for a software engineer, built as a document rather than an app. Warm paper `#fbfaf6`,
ink-blue type, and measured numbers set in a pixel face. There is no sidebar and no card grid. The only
illustrations are the pixel city frieze that closes the fold and the pixel footer scene; the nav carries
a 16x16 mark, and every other glyph is a package icon.

`/ask/` is the second document and the one app-shaped surface: a chat page built from the same paper, type
and tokens. It is recorded under Agent page.

Three constraints decide almost every question here. Type does the work, so the page runs on one interface face
plus one display face. Colour carries meaning, so an accent is never decorative. And the page is judged at
1440 down to 320 with no horizontal overflow in either theme, which is why spacing is measured rather than
eyeballed.

## Colors

Light theme is warm paper `#fbfaf6` and ink `#131a2b`. Content sits directly on that paper; the one off-page
surface is `--panel` `#f4f4f1`, and it appears on the hero badge and the inline code chip. On the badge it
makes the stamp read as an object rather than another line of text.

- **Primary (`#131a2b`):** body text at the top of the hierarchy, and the fill of the social cells and the
  skip link.
- **Secondary (`#2b3a8f`):** indigo. It marks measured values (`832,000`, `28.1%`), the initials in the
  name, and the focus ring. On `/ask/` it carries the marks listed under Agent page. On the portfolio the
  city frieze is the one scoped exception: `--data` lights the windows and the pennant, and the work row
  repeats that pennant beside the current role; the coins take `--assume` instead. Nothing else may use
  it.
- **Neutral (`#fbfaf6`):** the page ground. Most controls sit on it; the `/ask/` composer and fit card take
  Card.
- **Card (`#ffffff`):** the raised ground of the `/ask/` composer and fit card, one step above the warm
  paper.
- **Text (`#303645`):** running copy and nav links, one step off the ink so a heading always outranks it.
- **Muted (`#5b6272`):** footer meta and secondary labels only.
- **Surface (`#f4f4f1`):** the badge fill and the inline code chip.

Clay `#95522c` is the assumption colour, the counterpart to indigo's measured values. It is `--assume`,
reserved for a claim that is an estimate rather than a datum: the `/ask/` assumption note and its `not
stated` tag, and in the frieze the warm windows and the coins.

Hairlines are `#e6e6e2` for resting rules and `#d3d3cc` for the stronger edge under a block, on a control border,
and on the island. Rules close a block, they never divide one section from the next.

Dark theme is a separate ramp, not an inversion: paper `#101114`, panel `#202329`, card `#1f2126`, ink
`#f1f2f5`, body `#c3c9d6`, muted `#99a1b2`, data `#a9b3ff`. It is deliberately near neutral, so the dark page
reads charcoal and not blue-black, with the cool cast carried by the text instead of the ground.

## Typography

Two faces are in use.

Instrument Sans carries the interface: nav, buttons, labels, body copy, footer. It is set at 15px/500 for
controls and 17px/400 for reading, with a single negative tracking value (`-0.01em`) on the interface sizes and
none on body.

Geist Pixel carries the name, every measured figure, and inline `code`. It has one weight and one optical size,
so three rules bind it: no negative tracking, line height between 1.06 and 1.08, and never below 18px. Under
about 20px the face stops drawing its grid and resolves to a plain geometric, so a figure set at 16px is no
longer pixel type at all. Inline metrics sit at 22px to clear that floor without shouting over 17px body copy.

The display token is 68px, the base of the scale, and it is not stepped at 1080, 860 or 520. The name in
the hero overrides it with `clamp(58px, 7.1vw, 100px)` at a 1.06 line height, wrapped at 16ch so it sets as
two lines. That override is the only display size in the build: poster scale at 1440 and still fitting the
1000 by 670 fold. When the fold compacts under `max-height: 760px` the name is capped at 84px.

The two faces are the whole type system. There is no third typeface in the build.

## Layout

The content column is 1080px with a 32px gutter, 24px on phones. Type sizes step down at 1080, 860 and 520,
alongside the layout.

Sections are separated by air, not rules: 124px between blocks on desktop and 92px on mobile, against 68px
between work rows on desktop and 46px on mobile. The ratio is what does the grouping. Each
block closes itself with a rule, so the reading order is content, closing rule, air, next label, label rule.

Anything interactive holds a 44px target. That number is the floor for a nav row, a button, a social cell and
the skip link, and it survives at 320. The agent page sets its own columns; see Agent page.

## Elevation & Depth

One surface is elevated: the nav island. It floats over the page with a translucent fill (paper at 28.5%), an
8px backdrop blur, a 1px hairline, and a two-layer shadow that grows when the page scrolls. Everything else sits
flat on the paper. On phones the island is docked, and the sheet is the one surface that covers it, separated
by a flat scrim rather than a shadow.

Depth inside the footer scene and inside the swords mark comes from silhouette and tone, never from a drop
shadow on a shape. An outline applied per step was tried on the hills and read as horizontal stripes.

## Shapes

Rounded rectangles, never pills. Radius is a five-step scale:

| token | value | where |
| --- | --- | --- |
| control | 8px | buttons, icon buttons, social cells, desktop nav rows |
| chip | 7px | the hero badge |
| secondary | 6px | the theme switch track, menu rows, the inline code chip |
| island | 10px | the nav island and the phone menu panel |
| surface | 14px | the fit card on `/ask/`, and nothing else |

8px on a 44px control keeps two parallel sides, which is what separates a rounded rectangle from a capsule.
12px was tried and still read as a soft pill at that height; 6px went square.

`surface` is the one card radius: 14px, on the fit and figures cards alone. A bordered card with 18 to 20px of inner
padding reads tight at 8px, because the corner stops matching the air inside it, while 14px still leaves
two straight sides at that size. Controls and chips keep the smaller steps, so a reader can never mistake
a card for a button.

The five steps cover controls, chips, the island, and the panel card. One more radius sits outside the
scale: the 4px mark on a source link keeps its own value. It is a mark inside a block rather than a
control, so it has no token.

## Components

`nav-island` is the only fixed surface on the page at rest. It is 60px tall on desktop, 56px on phones,
with a hairline edge and a blur that the background can be seen through but not read through. The skip
link is fixed off-screen until it receives focus, and the drawer is fixed while it is open.

On phones the island docks to the bottom edge with the same fill, hairline, and blur, clearing the
home indicator. The phone menu is a bottom sheet: paper fill, 10px top corners, a `line-strong`
hairline on its top edge, a 36 by 4 handle, no shadow, and a black 28% scrim that covers the dock.

`nav-link` is a ghost row on the 44px target, with 14px side padding and the control radius.

`button-outline` is the single control weight: 44px with 20px side padding on the control radius. On hover the
border moves to ink and a faint tint fills the control.

`social-cell` is a 44px square: a 24px icon with 10px either side. The group is sized to the content and never
stretched, on desktop or on a phone.

`badge` is the hero stamp. It shares the `--panel` fill with the inline code chip, and it stays one line down
to 360 before wrapping to two centred lines.

`metric-figure` and `metric-inline` are the numbers. Both are pixel type in the indigo; the size difference is
the only thing separating a headline figure from a per-role figure.

`name-mark` is the highlighted part of the name: `Van`, the `S`, and the closing full stop, in indigo, in the nav
and in the hero. It is the one place the accent marks the person rather than a datum, and the name still reads
with the colour removed.

### City frieze

The fold closes on a pixel city drawn in ink. It is generated, not hand-authored, and it is the one
illustration on the portfolio besides the footer scene. The section is labelled "A pixel city timeline,
2021 to now" and both SVGs are `aria-hidden`; nothing in the drawing is a control.

- **Two compositions, one generator.** `scripts/build-city.mjs` writes
  `components/icons/city-markup.ts`: the wide art (`0 0 1920 300`) and the narrow art (`0 0 720 300`).
  `components/city-frieze.tsx` renders both with `preserveAspectRatio="xMidYMax slice"` and
  `shapeRendering="crispEdges"`. CSS shows the wide art at 521 and up and the narrow art at 520 and
  below, inclusive at the boundary. The wide art keeps the approved 1440 composition in its central
  units and fills the wings with decorative skyline, so a 1920 screen reveals more city instead of
  cropping the story.
- **Safe area.** In the wide art every story mark sits inside `x 640–1300` and below `y 44`; the
  tallest tower stops at `y 86` so the pennant can start at 44. In the narrow art the same marks are
  recomposed into 720 units. Skyline may crop; the figure, coins, bush and cloud, pipe and pennant may
  not.
- **Structure is ink mixed into paper**, so the drawing follows either ramp with no second asset: far
  `8%`, mid `18%`, near `30%`, top `46%`, street `22%`, pipe `34%`, pipe shadow `54%`, bush `24%`,
  tree `32%`, cloud `8%`. The street dash is `--paper`; unlit windows are left undrawn, so the facade
  shows through. The figure is `--ink` and `--body`.
- **The one scoped colour exception.** Lit windows are `--data` at 55%; the warm windows and the two
  that twinkle are `--assume` at 60%; the pennant flag is `--data`; the coins are `--assume` solid.
  These are the only accent colours in the art, and they mean what indigo and clay mean elsewhere:
  shipped work, and an assumption or a warm pickup. Nothing in the city uses `--data` as decoration.
- **The meta strip** under the art is real text, not part of the image: `Level 01 · New York` on the
  left; `2021`, `2023`, `2025`, `now` on the right, each pair joined by a 14 by 1 `--line-strong` rule
  and the last item marked with a 5px `--data` square. It is at least 34px tall, set at 10.5px
  uppercase with 0.12em tracking in `--muted`, and separated from the art by a `--line` hairline:
  above the strip on desktop, and on its lower edge on phones, where the strip moves above the art. At
  520 and below the middle years and their rules are dropped, so the trail reads `2021 — now`.
- **Height.** Above 861 the box is `max(clamp(210px, 30vh, 300px), 100vw * 300 / 1920)`: never
  shorter than the wide art's own aspect, so `slice` cannot crop the pennant off the top on a wide or
  short-wide screen. When the viewport is 760 or shorter it is `max(200px, 100vw * 300 / 1920)`. At
  860 and below the width-preserving height gives way to the phone ramp:
  `clamp(190px, 26vh, 220px)`, 190px at 520 and below, 180px at 360 and below, and 150px on a screen
  `700px` or shorter.
- **The phone dock.** At 860 and below the island docks and the hero reserves
  `calc(66px + env(safe-area-inset-bottom))`, so the city's bottom edge meets the dock's top edge
  wherever the fold fits; on a `700px`-or-shorter screen the name, deck and art step down to make it
  fit. 320×568 is the exception: the copy and the 44px actions leave the fold taller than the viewport,
  so the city scrolls under the dock. The meta strip moves above the art with flex `order` while the
  source order stays art, then text.
- **Motion.** One entrance and three loops. The frieze rises 8px over 500ms, 300ms after paint so the
  copy's 300ms fade lands first; the coins bob 1px on a 7s loop; the pennant sways 1 degree on a 6s
  loop about its pole; two windows twinkle between 0.45 and 1 on a 10s loop. No loop changes layout,
  and `prefers-reduced-motion` holds the final frame with no delay.
- **Print.** The art and the footer scene leave the page; their geometry is drawing, not copy. The
  meta strip and the footer text print.

## Agent page

`/ask/` is the second document. It is a voice stage with no footer: the site header, the stage, and the
prompt dock. One question, one answer, one artifact. There is no transcript and no scrollback; every
prompt replaces the last entirely.

The document never scrolls on desktop. The stage is a grid capped at 1000px on a 32px gutter (16px on a
phone) and centred on the page: `align-content: center` centres the pair of columns while
`align-items: start` puts both on one top line, so the panel's top edge equals the orb's top edge. The
idle track is `minmax(0, 560px)` with a zero-width panel beside it; the media track is `336px` and
`minmax(0, 556px)` across a 44px gap. Both tracks transition over 460ms, and that transition is the only
motion in the layout.

At 861 and below the stage becomes one column and is the only scroller. The order is orb, its label,
captions, then the panel as the next grid row; the panel's top edge is scrolled into the foot of the
screen, never to the top, which would take the orb and the words away at the moment they finish.

The orb is a canvas, 198px idle, 132px once the panel is open, 88px on a phone with the panel. It is a
matrix of round dots on an 11 by 11 grid inside a circular mask, each dot's radius carrying its
intensity, drawn in `--ink` and never in a colour. `thinking` sends three orbiting heat sources across
the dots and `speaking` sends a ripple through them. Indigo and clay keep their jobs, and a glowing
decoration would compete with both. The ink is re-read on a `data-theme` mutation and on a
`prefers-color-scheme` change, because a canvas cannot inherit a custom property.

The label under it sits 12px below the canvas, the component's own `<output>`, a live region at 14px in
`--ink` at 70%. It reads
the status word, a middot, and the clause: `idle · waiting for a question`, `thinking · reading the
posting`, `speaking · answer`, `responding · sound off`, and `responding · no voice in this browser`.
`speaking` means audio is really playing. There is no separate status line, no square, and no meter.

Captions are the answer, and the accessible equivalent of the voice: one `output` with `aria-live`, all
words in the DOM from the first frame at zero opacity, revealed by flipping that opacity. 38ch, `34vh`
with its own scroll on desktop, 20px idle and 17px once the panel is open, 18px and 17px on a phone. On
the phone the caption's own scroll is removed, so the stage stays the only scroller. On desktop the box
takes a tab stop, because a long answer overflows it and a keyboard reader has to be able to scroll it.

The panel is data, never markdown. It renders one of two artifacts at most 556px wide. A fit card opens
with the tool line, a 5px indigo square and what the agent did, because the page it read and the
requirements it found are what the rows below rest on. Then the met count as a 30px pixel figure, the
role and org, one row per requirement on an 84px status column with the evidence link under the
requirement, and the assumption note in clay. A figures card puts each number in 26px pixel type in a
150px column beside its label. Below either sits `generated by the agent · sources` and the allowlisted
links.

The prompt dock is centred at 560px: field, mute, and send, all 44px across a 10px gap. The field draws
its 1px edge as an inset shadow, because a border would make it 46.

`--data` carries four marks here, where the portfolio gives it only measured values, the initials, and the
focus ring. On `/ask/` it also colours the fit score, the sources and evidence links, the follow-up
arrows, and the thinking dot. The first three are values read from the site; the arrow is the affordance
on the row that cites them. Nothing else on the page may use it, and the status tags keep their own
meanings: `met` is `--data`, `partial` is `--ink`, and `not stated` is `--assume`.

Small labels step down through 9.5, 11, 11.5, 12, 12.5, 13, 13.5, and 14px: the status tags, the evidence,
the foot, the sources label, the role, the follow-ups, and the requirement. They are interface sizes, not
pixel sizes, so the 18px floor does not apply; every one of them is set in Instrument Sans.

Pixel type stays at its 18px floor. The fit score at 30px and the figure at 26px are the only pixel type
on the page, because each is the one number being compared. The floor is a rule of the face, not a
preference: below 18px Geist Pixel stops drawing its grid, so a smaller figure would be a geometric
impostor rather than pixel type.

## Do's and Don'ts

- Don't round a control to a pill. If a corner looks too soft at 44px, the answer is a smaller radius, not half
  the height.
- Don't use indigo for decoration. If it is not a measured value, the initials, the focus ring, one of
  the `/ask/` marks under Agent page, or the scoped frieze light under City frieze, it is the wrong
  colour.
- Don't set pixel type below 18px, and never with negative tracking. The face has one optical size; below the
  floor it stops being pixel type.
- Don't add a third typeface. Two are in use.
- Don't put a shadow on content. The island is the only elevated thing on the page.
- Don't use a rule to separate two sections. Rules close blocks; air separates them.
- Don't shrink a control below a 44px target to fit a narrow screen. Stack or wrap instead.
- Don't put the surface radius on a control or a chip. 14px belongs to the panel card alone.

### Whimsy

The game vocabulary is environmental: it rewards a second look and never interrupts reading. There are
seven nods on the page.

| nod | where | what it is |
| --- | --- | --- |
| pipe | frieze | a stone pipe at the kerb |
| coins | frieze | three coins rising above the sidewalk |
| cloud and bush | frieze | one silhouette used twice, in the sky and at street level |
| cap | frieze | the walker's cap brim, at 2021 |
| pennant | frieze | a checkpoint flag on the tall tower, at now |
| `?` block | About head | the section icon: a 20px pixel question mark in a hairline square |
| "Level 01" | frieze meta strip | the fold's closing label, set as real text |

- **Environmental.** A nod is part of the drawing or the label, never a caption, a tooltip, or a
  standalone decoration.
- **Palette-native.** A nod is drawn from the ink mixes or the two meaning colours. It never imports
  a new hue.
- **One whimsy family per region.** The fold has the city; About has the `?` block; Work has the
  current-role pennant; the footer has the walker and its own flag. Stack has none. Do not scatter
  marks between regions or add a second family to one.
- **Never labelled.** No "easter egg", no arrow pointing at a coin, no legend. "Level 01" is the only
  nod that is also copy, and it reads as a level label, not as an explanation of the joke.
- **No borrowed sprites.** Every nod is generated here or drawn in the icon shell. Do not paste a
  game asset, an emoji, or a third-party sprite into the scene.
