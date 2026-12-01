---
version: alpha
name: Van Sirisouk Portfolio
description: White paper, ink-blue type, pixel figures, and colour that only ever carries meaning.
colors:
  primary: "#131a2b"
  secondary: "#2b3a8f"
  neutral: "#ffffff"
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
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.primary}"
    rounded: "{rounded.control}"
    height: 44px
    padding: "0 20px"
    typography: "{typography.chat}"
  agent-fit-card:
    backgroundColor: "{colors.neutral}"
    textColor: "{colors.text}"
    rounded: "{rounded.surface}"
    padding: "18px 20px 16px"
---

## Overview

A one-page portfolio for a software engineer, built as a document rather than an app. White paper, ink-blue
type, and measured numbers set in a pixel face. There is no sidebar, no card grid, and no illustration except a
pixel-art footer scene and a 16x16 mark in the nav.

`/ask/` is the second document and the one app-shaped surface: a chat page built from the same paper, type
and tokens. It is recorded under Agent page.

Three constraints decide almost every question here. Type does the work, so the page runs on one interface face
plus one display face. Colour carries meaning, so an accent is never decorative. And the page is judged at
1440 down to 320 with no horizontal overflow in either theme, which is why spacing is measured rather than
eyeballed.

## Colors

Light theme is paper `#ffffff` and ink `#131a2b`. The page never uses a tinted background behind content; the
only off-page surface is `--panel` `#f4f4f1`, and it appears on the hero badge and the inline code chip. On
the badge it makes the stamp read as an object rather than another line of text.

- **Primary (`#131a2b`):** body text at the top of the hierarchy, and the fill of the social cells and the
  skip link.
- **Secondary (`#2b3a8f`):** indigo. It marks measured values (`832,000`, `28.1%`), the initials in the
  name, and the focus ring. On `/ask/` it carries four more marks, listed under Agent page. Nothing else
  may use it.
- **Neutral (`#ffffff`):** the page and the ground under every control.
- **Text (`#303645`):** running copy and nav links, one step off the ink so a heading always outranks it.
- **Muted (`#5b6272`):** footer meta and secondary labels only.
- **Surface (`#f4f4f1`):** the badge fill and the inline code chip.

Two roles live in prose rather than as tokens, because no component addresses them yet.

Clay `#95522c` is reserved for assumptions, the counterpart to indigo's measured values. Nothing on the page
currently makes an assumption explicit, so the value is documented and unused; if a claim ever needs marking as
an estimate, it takes this colour and not a new one.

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

`surface` is the one card radius: 14px, on the fit card alone. A bordered card with 18 to 20px of inner
padding reads tight at 8px, because the corner stops matching the air inside it, while 14px still leaves
two straight sides at that size. Controls and chips keep the smaller steps, so a reader can never mistake
a card for a button.

The five steps cover controls, chips, the island, and the fit card. One more radius sits outside the
scale: the ask page's 26px avatar and its inline code chip use 4px. Both are marks inside a turn rather
than controls, so the 4px radius has no token and no use outside `/ask/`.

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

## Agent page

`/ask/` is the second document. It is a chat shell with no footer: the site header, a channel header,
the transcript, and the composer. The document itself never scrolls at any width. The transcript is the
only scroller, the header pins to the top, and the composer pins to the bottom, so a long answer never
moves the input off screen.

The chat column is 860px with 24px gutters, 18px on phones. The composer narrows to 680px inside it, and
a bot turn's paragraphs cap at 620px. The cap is a reading measure: at 16.5px a line much past 620px
loses the return sweep. The chat size steps to 16px at 520 and below, when the gutters narrow to 18px, so
the column keeps the same measure.

A turn is headed by a 26px avatar, the speaker's name, a `bot` tag, and the time in one row. The channel
header is 56px tall, matching the island's phone height, and the shell clears the fixed top bar by 16px.
The fit score is 40px, the figure step, because it is a measured value rather than a heading.

The fit card's status column is 96px at desktop and 84px at phone widths. 96px holds `not stated` on one
line beside a requirement; 84px is the narrowest that still does at 320, where the evidence link moves to
the second track under the requirement instead of taking a third column.

The card itself is a `--card` surface behind a `--line-strong` edge, the same fill as the composer field.
A cited block that sits inside the transcript needs its own ground, or it reads as one more turn rather
than an object the reader can check row by row.

`--data` carries four marks here, where the portfolio gives it only measured values, the initials, and the
focus ring. On `/ask/` it also colours the fit score, the sources and evidence links, and the follow-up
arrows. The first three are values read from the site; the arrow is the affordance on the row that cites
them. Nothing else on the page may use it, and the status tags keep their own meanings: `met` is `--data`,
`partial` is `--ink`, and `not stated` is `--assume`.

Small labels step down through 9.5, 10, 11.5, 12.5, 13.5, and 14px: the `bot` tag, the status tags, the
time and the evidence, the foot, the follow-ups, and the requirement. They are interface sizes, not pixel
sizes, so the 18px floor does not apply; every one of them is set in Instrument Sans.

Pixel type stays at its 18px floor. The bot avatar's `V` is 18px and inline `code` inside a turn is 18px,
against the concept's 15px and 14px. The floor is a rule of the face, not a preference: below 18px Geist
Pixel stops drawing its grid, so a smaller `V` or code chip would be a geometric impostor rather than
pixel type.

Inline `code` on this page uses `--tint-strong` for its fill and the 4px mark radius, not the hero code
chip's `--panel` fill and `secondary` radius. A turn already sits on paper, so the ink tint keeps the
chip one step from the body without introducing a second surface.

The typing row is `ask-pulse`: three 4px squares at the data colour, one 1s ease-in-out cycle between
0.25 and 1 opacity, offset by 0.16s and 0.32s. A dot's base opacity is 0.25, so one waiting out its delay
rests dim instead of flashing from 1. Under reduced motion the animation is removed and the dots hold
full opacity; a collapsed first frame would read as a stuck row.

## Do's and Don'ts

- Don't round a control to a pill. If a corner looks too soft at 44px, the answer is a smaller radius, not half
  the height.
- Don't use indigo for decoration. If it is not a measured value, the initials, the focus ring, or one of
  the four `/ask/` marks under Agent page, it is the wrong colour.
- Don't set pixel type below 18px, and never with negative tracking. The face has one optical size; below the
  floor it stops being pixel type.
- Don't add a third typeface. Two are in use.
- Don't put a shadow on content. The island is the only elevated thing on the page.
- Don't use a rule to separate two sections. Rules close blocks; air separates them.
- Don't shrink a control below a 44px target to fit a narrow screen. Stack or wrap instead.
- Don't put the surface radius on a control or a chip. 14px belongs to the fit card alone.
