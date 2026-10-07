# Anchor and placement fields

The fields `@sigfried/in-app-anchor` reads: what a popover points at, how hard
it points, where it sits and how wide it is, and which alerts may be dismissed.
They are written in a content file whose structure and prose are specified by
[in-app-markdown](../in-app-markdown/FORMAT.md); a tour reads them per step and
per beat ([in-app-tour](../in-app-tour/FORMAT.md)).

Examples use a made-up project tracker, with projects and their tasks.

- [Anchors](#anchors) — `Anchor:` and the host's target attribute
- [Highlight](#highlight) — `ring`, `dim`, `none`
  - [Spotlight](#spotlight) — ring something other than the anchor
- [Placement](#placement) — `Position:`, `OffsetX:`, no anchor, `Width:`
  - [The default width is automatic](#the-default-width-is-automatic)
- [`Once:` — an alert you can put away](#once--an-alert-you-can-put-away)
- [Font size is CSS, not a field](#font-size-is-css-not-a-field)
- [What the host provides](#what-the-host-provides)

## Anchors

`Anchor:` says which element the popover points at and rings. It is separate
from the entry's `### id`, which is only identity.

An anchor is matched against an **attribute the host writes** on the element.
The host names the attribute (`targetAttr` on `<AnchoredPopover>` and
`<TourProvider>`); the examples here use `data-tracker-id`. There are two ways
a host writes one:

- **Hand-written landmarks.** `data-tracker-id="project-board"` on the dozen or
  so regions worth explaining.
- **Generated tags, `<kind>:<argument>`.** A row in a list is not worth
  hand-writing a tag for, so the host interpolates it at the render site —
  `data-tracker-id={`task-row:${project}.${task}`}` — and the anchor
  `task-row:Apollo.design` finds whatever is wearing exactly that string, right
  now.

| Written | Means |
|---|---|
| *(omitted)* | `help-id:<the entry id>` — the common case, when the entry explains a tagged element and shares its name |
| `<bare-id>` | `help-id:<bare-id>` — a tagged element under another name |
| `<kind>:<argument>` | the element tagged `data-tracker-id="<kind>:<argument>"` |
| `none` | point at nothing; the popover is centred and nothing is ringed |

Only `help-id` and `none` are built in. **Every other kind belongs to the
host**, and this package never interprets one: it splits `kind:argument`,
matches the whole string, and stops. The host decides what each kind means by
choosing which elements to tag with it. So a checkbox inside a row gets its
own tag rather than being found as "the input inside the row", which would put
knowledge of rows into the package.

**Why an attribute rather than a CSS selector or a plain `id`.** A selector
breaks silently on any restyle, and nothing in the styled file hints that help
depends on it. A named attribute greps, survives refactors, and is visible at the
point of use; a plain `id` is a page-wide namespace shared with anything else.

- **A tag need not be unique.** When several elements match, the first one
  with a non-zero height wins, so a copy inside a collapsed section loses to
  one on screen.
- **An anchor that does not resolve** — a collapsed row, an element not
  rendered yet — degrades to an unringed, centred popover rather than failing.
  The popover re-resolves as the DOM changes, so an element that appears a
  moment later is picked up.
- **A kind that takes no argument cannot be written bare**: a name with no
  `:` is read as `help-id:<name>`.
- **The first time an anchor resolves it is scrolled into view**, once, so a
  relayout does not keep yanking the page back.

## Highlight

By default an anchored popover draws a blue ring around its anchor **and** dims
everything else.

| `Highlight:` | effect |
|---|---|
| (omitted) or `dim` | ring + dimming |
| `ring` | the ring alone, nothing dimmed |
| `none` | draw nothing |

Use `ring` when the anchor is one control among several the reader is meant to
compare — dimming the rest hides the context. **`none` still resolves the
anchor**, so it still positions the popover: aim at something without seizing
it. (`Anchor: none` is the different thing — no anchor at all.)

Unrecognised values are ignored, so a typo costs the override and not the
popover.

### Spotlight

**`Spotlight:` moves the ring without moving the popover.** Same grammar as
`Anchor:`:

```markdown
- **Anchor:** project-card:Apollo
- **Highlight:** ring
- **Spotlight:** task-row:Apollo.design
```

The popover stays on the Apollo card; the ring surrounds one task row. If the
spotlit element is not on screen the ring falls back to the anchor.
`Highlight:` still decides how hard to draw it.

**Several at once**, separated by `,` or `~`:
`task-row:Apollo.design, task-row:Apollo.build`. **Each carries its own
`kind:`** — a bare name is `help-id:<name>`, so `task-row:Apollo.design, build`
rings one row and looks for a `help-id` nothing wears. At most eight resolve.

Without `Highlight: ring`, each ring carries its own full-page dimming, so N
rings give N layers and each hole is darkened by the others. That reads as
depth and is a legitimate look; `ring` is the choice for no dimming at all.

## Placement

With an anchor, the popover sits **beside** it, on whichever side has room,
and flips rather than hanging off the screen. The host can prefer **below**
for anchors inside a container marked `data-graph-direction="RIGHT"` — a
diagram that grows rightwards, where "beside" is where the next box will go.

Two fields override it:

```markdown
- **Position:** bottom
- **OffsetX:** anchor.width * 1.3
```

`Position:` is a CSS
[`position-area`](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/position-area),
passed through verbatim: usually `left`, `right`, `top` or `bottom`, but
anything the property takes works (`center`, `span-all`,
`block-end span-inline-start`). A bare keyword spans the cross axis, so
`bottom` centres the popover along the anchor's width.

**A corner or `center` cell is only as big as the space it names**, and a
popover that does not fit falls back somewhere else: `bottom left` is the space
below AND entirely left of the anchor, and `bottom center` is only the anchor's
own width. For a wide popover use a `span-*` value (`span-right bottom` starts
at the anchor's left edge and grows right) and nudge it with `OffsetX:`.

A value CSS rejects is dropped by the browser and placement falls back to
automatic — a typo costs the override. A host's content test can check every
authored value with `CSS.supports('position-area', value)`.

`OffsetX:` shifts the popover horizontally after placing it: a pixel count
(`260`, `-40`) or a multiple of the anchor's own size (`anchor.width * 1.3`,
`anchor.height`, `-anchor.width`; `parentBox` is a synonym for `anchor`).
**Prefer the relative form**: it stays right when the anchor's size changes.
It is a closed grammar, not an expression — `anchor.width + 10` does not parse.

An override can pick a bad side; placement's fallbacks still keep the popover
on screen, and none of them covers the anchor itself.

**Anchor something short.** A popover beside an element taller than the
screen is placed against whatever part is in view, which can leave it off
screen. Anchor a heading inside it.

**With no anchor** the popover is centred on its real height; one taller than
the screen scrolls its body. `Position: bottom` on an unanchored popover pins
it to the bottom of the viewport instead, still centred horizontally; any other
`Position:` is ignored there. A host can centre unanchored popovers
horizontally over a **region** instead of the whole window (`centerOn`, in the
same grammar as `Anchor:`). Vertically they stay on the viewport's midline, so
a region-centred popover is off-centre on one axis — which can read worse than
the overlap it fixes.

`Width:` sets the popover's width in pixels:

```markdown
- **Width:** 480
```

Values under 240 are ignored — not a fallback to a fixed default, but no width
at all, so the automatic one applies. The width is capped to the viewport.

### The default width is automatic

With no `Width:`, the width is picked from how much text is showing: 320 for
short text, widening smoothly to 800. The popover's real failure mode is
HEIGHT, and width is the only lever that trades height away, so the width is
chosen from the AREA the text needs rather than from its length in buckets.
The estimate counts the text after any dismissed alerts are stripped.

**Author a `Width:` whenever the width is making a point.** The automatic
width only knows how much text there is. A caller can also set a floor under
it — the tour does, so its nav row always fits.

## `Once:` — an alert you can put away

A `>` alert ([in-app-markdown](../in-app-markdown/FORMAT.md#alerts)) is
permanent by default, which is right for a caution that is true every time.
For the orientation note a returning visitor should not have to dismiss again,
give the entry a `Once:` key:

```markdown
- **Once:** first-visit
```

Every alert in that entry then carries a **Don't show this again** checkbox;
ticking it stores `help-once-first-visit` in `localStorage`, and on later
visits those alerts are stripped before the popover renders.

An explicit checkbox rather than a silent show-once counter: with a counter a
reader who wanted the note back cannot get it, and one who never looked has
already spent their one showing. **The key is authored, not derived from the
entry id**, so two entries can share one and a renamed entry does not
resurrect a dismissed note.

## Font size is CSS, not a field

Everything inside the popover is sized in `em` off `--help-font-size`, so one
value scales the whole popover. **Set it in the host's stylesheet, loaded
after the package's**; the package default is `13px`.

```css
.help-popover { --help-font-size: 15px; }
```

## What the host provides

- A target attribute on every element content may point at, and its name
  (`targetAttr`).
- Optionally, **mount points**: `registerMountPoint(scope, into)` marks a
  container (a zoomable, scrollable canvas, say) so that a popover anchored
  inside it renders into `into` and shares its coordinate system. The host sets
  `--help-vh` on such a container to the viewport height in its own
  coordinates, so the popover's height cap survives a zoom.
- Optionally, `data-graph-direction="RIGHT"` on a container whose anchors
  should prefer a popover below.
- Optionally, its own dimming: while a dimming ring is up the package sets
  `data-help-scrim` on `<html>`; a host that dims its own content instead sets
  `.help-spotlight { --help-scrim: transparent }`.
