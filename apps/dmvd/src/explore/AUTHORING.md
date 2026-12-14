# Authoring dmvd's tours and help

How to write [`help-content.md`](help-content.md), dmvd's tour and help content.
The FORMAT is specified by the packages that parse and render it, and none of
that is repeated here:

- [in-app-markdown](../../../../packages/in-app-markdown/FORMAT.md) — the file's structure,
  fields, parking, and everything that can go inside prose;
- [in-app-anchor](../../../../packages/in-app-anchor/FORMAT.md) — `Anchor:`, `Highlight:`,
  `Spotlight:`, placement, `Width:`, `Once:`;
- [in-app-tour](../../../../packages/in-app-tour/FORMAT.md) — `Tour:`, tour metadata,
  `Change:`/`Only:`/`Action:`, beats.

This file is what is dmvd's: the placeholder kinds, widgets, colour names and
anchor kinds dmvd registers, the URL vocabulary a `Change:` is written in, and
how to test a tour here.

<!-- Keep the table of contents below current when a heading changes. -->

- [The content file here](#the-content-file-here)
- [Who the tour is for](#who-the-tour-is-for)
- [Placeholders dmvd registers](#placeholders-dmvd-registers)
- [Widgets dmvd registers](#widgets-dmvd-registers)
- [Colour names](#colour-names)
- [Anchor kinds](#anchor-kinds)
- [Placement here](#placement-here)
- [Changing the app](#changing-the-app)
  - [The params you can set](#the-params-you-can-set)
  - [`cat=<id>` — a whole category, like the ⊞ button](#catid--a-whole-category-like-the--button)
  - [`panels=0` — clear the screen](#panels0--clear-the-screen)
  - [`Only:` here](#only-here)
- [Linking into a tour](#linking-into-a-tour)
- [Choosing a tour, and finding a step](#choosing-a-tour-and-finding-a-step)
- [Font size](#font-size)
- [Testing a tour](#testing-a-tour)
  - [What the content tests catch](#what-the-content-tests-catch)
  - [What only the browser shows](#what-only-the-browser-shows)
  - [Measuring placement](#measuring-placement)

## The content file here

Each `## ` section is wrapped in `<details>` so the file folds on GitHub.
**Content sections are `<details open>`; a prose section is not**: collapsing
the tour while you edit it would hide the work, and long reference material is
what benefits from folding.

The `## TODO` section at the top is an authoring scratchpad the parser skips.
The skipped names are `HELP_SKIP_SECTIONS` in
[`parseHelpContent.ts`](../help/parseHelpContent.ts); add a name there for
another prose section.

## Who the tour is for

Someone who arrives from a **link** with no one explaining it — the program
manager case. So step 1 assumes nothing, and any step that needs a selection
brings its own via `Change:` rather than asking the visitor to click first.

## Placeholders dmvd registers

Registered in [`helpTextResolvers.tsx`](helpTextResolvers.tsx) once the model
has loaded (`setTextResolvers`, from `ExploreApp.tsx`).

| Kind | Fills with |
|---|---|
| `{{model-description:<Class>}}` | that class's `description` from the schema |
| `{{enum-description:<Enum>}}` | that enumeration's `description` |
| `{{category-label:<id>}}` | a category's display label (`admin` → "Admin / Study") |
| `{{edge:<kind>}}` | the arrow for `own-fwd`, `own-bkwd` or `association`, drawn inline exactly as the canvas and legend draw it — see [Inline widgets](#widgets-dmvd-registers) |
| `{{relation:<kind>:<Left>:<Right>}}` | a whole relation on one line, as the relation popover writes a row: `` `Left` `` arrow `` `Right` ``, never wrapped, slightly smaller — e.g. `{{relation:own-fwd:Condition.affected_body_site:BodySite}}` |
| `{{loop}}` | the self-loop mark a row carries when an attribute points at its own entity — see [Inline widgets](#widgets-dmvd-registers); no argument |
| `{{ownership-count:<key>}}` | a live count of classified attributes: `declared`, `forward`, `backward`, or `<rule-id>.<owners\|attrs\|owned\|total>` |
| `{{schema-count:<key>}}` | a live whole-schema total: `classes`, `concreteClasses`, `slots`, `enums`, `types`, `classRangedSlots` |

⚠️ **Never hand-type a number a schema sync can move.** Both count kinds exist
because hand-typed ones had already rotted — see the note under "An unresolved
name stays visible" below, and the `SchemaCounts`/`getOwnershipCounts` doc
comments for the specific numbers that were wrong and for how long.

## Widgets dmvd registers

Each draws the same component the app itself draws, so a mark in the prose
cannot drift from the mark on the canvas:

 | widget | drawn by | authored as |
 |---|---|---|
 | `edge` | `EdgeSample`, as the legend and relation popover draw it | `{{edge:own-fwd}}` |
 | `relation` | a whole relation on one line | `{{relation:own-fwd:Condition.affected_body_site:BodySite}}` |
 | `loop` | `LoopIcon`, the self-loop mark a row carries | `{{loop}}` |

Write the `{{…}}` form and let the resolver produce the image, rather than
hand-writing a `widget:` URL. The widgets are handed to `<ProseProvider
widgets={...}>` in `ExploreApp.tsx`.

**A widget needing no argument** is written `{{loop}}`, with no colon — its
resolver receives `''`. `loop` is the case: on the canvas the mark names the
entity and attribute of the row it sits on, and in prose there is no row, so it
carries a generic title instead.

## Colour names

For `:s[…]{color=…}` and `{bg=…}`, registered in
[`helpTextResolvers.tsx`](helpTextResolvers.tsx):

| name | colour of |
|---|---|
| `own-fwd`, `own-bkwd`, `association` | the three edge kinds, as the canvas draws them (`EDGE_COLORS`) |
| `entity`, `enum`, `data-type`, `variable`, `slot` | the range kinds (`RANGE_COLORS`) |
| `sibling-<n>`, `sibling-<n>-fill` | a merged sibling's ink and band, `n` from 0 (`SIBLING_COLORS`) |

```markdown
An :s[owner]{color=own-fwd} declares the slot; the :s[owned]{color=own-bkwd} thing stores the key.
```

## Anchor kinds

**Tagged elements — `data-help-id`.** Dmvd hand-writes
`data-help-id="<name>"` on the dozen or so landmarks worth explaining (the
title, the left panel, the graph canvas, the toolbar toggles). The attribute is
not only for anchoring: in help mode a click anywhere inside a tagged element
opens that element's entry, so the tag is what makes a region clickable-for-help
in the first place. Anchoring reuses it. Grep for `data-help-id=` to see every
one.

The generated kinds are interpolated at their render sites and listed in
[`helpAnchors.ts`](helpAnchors.ts):

| Kind | Points at |
|---|---|
| `help-id:<id>` | the element tagged `data-help-id="<id>"` |
| `entity-row:<Entity>` | that entity's row in the selection panel |
| `entity-checkbox:<Entity>` | that row's checkbox |
| `category-row:<id>` | a category's header bar in the selection panel |
| `slot-row:<DeclaringClass>.<slot>` | one attribute row inside a diagram box |
| `node-box:<Entity>` | a whole entity box on the diagram — **not** a merged child |
| `child-header:<Entity>` | a merged child's header strip inside its parent's box |
| `relation-bar:<Entity>` | the `← N … M →` band at the top of that entity's box |
| `legend-panel` | the whole Legend panel — needs `legend=1` |
| `legend-section:<id>` | one Legend section (`arrow-direction`, `ownership-rules`, `cardinality`, `colors`, `toolbar`) — needs `legend=1` |
| `legend-rule:<rule-id>` | one rule's block in the Ownership legend — needs `legend=1` |

Some kinds have an edge worth knowing when you author:

- **`entity-row` / `entity-checkbox`** resolve in the panel's **list mode only**,
  which is the default. Tree mode hands its rows to the DagBrowser widget, and
  the full-width row rect there is the widget's own element, which dmvd does not
  render and cannot tag — so a step anchored this way shows an unringed popover in
  tree mode.
- **`node-box:<E>` does NOT resolve for a merged child.** Merged siblings share
  one box, titled by their parent, and a child has no box of its own — only a
  header strip inside the parent's. Address it `child-header:<E>` instead. (There
  is deliberately no fallback to the PARENT's box: under the child's name it
  would look like it worked.)
- **A kind that takes no argument cannot be written bare.** A name with no
  `:` parses as `help-id:<name>`, so `Anchor: legend-panel` looks for a
  hand-written `data-help-id="legend-panel"` and the content test fails. Anchor
  something inside it instead — `legend-section:<id>`.
- **`relation-bar:<E>` needs its entity.** Every box on the canvas has a
  relation bar, so a bare `relation-bar` names all of them; the resolver takes
  the first visible match in document order, which is whichever box the layout
  happened to put first. The content test rejects the argless form rather than
  letting it ring an arbitrary box (Siggie, 2026-09-18). `relation-bar:E` and
  `node-box:E` always name the same box, including for a merged box, where `E`
  is the parent that titles it.
- **`slot-row:<E>.<slot>`** splits on the LAST dot, and `<E>` is the class that
  DECLARES the row — for a child that narrows an inherited slot, the child, not
  the parent. That is what picks between the several rows a merged box can hold
  under one slot name. Verified against the live merged `ObservationSet` box,
  which holds four rows named `observations`:
  `slot-row:ObservationSet.observations` finds the shared one (→ `Observation`)
  and `slot-row:MeasurementObservationSet.observations` the child's override
  (→ `MeasurementObservation`).
- **`category-row:<id>`** takes the category's **id**, not its label:
  `category-row:admin`, not `category-row:admin-study` for "Admin / Study". The
  ids are the short slugs in `config/entityCategories.ts` (`admin`, `clinical`,
  `observation`, `lab`, `survey`, `other`). It also resolves in LIST MODE ONLY
  — the tree renders the ownership DAG, where every row is a class and no
  category exists to ring — so in tree mode such a step shows an unringed
  popover.

## Placement here

The popover normally places itself: **below** the anchor when the anchor is a
box on the diagram and the layout is LR, **beside** it (on whichever side has
more room) otherwise. That rule is about the diagram's growth axis — in LR the
graph grows rightwards, so a popover on the right is standing where the next
box will be laid out.
dmvd marks its canvas `data-graph-direction`, and its `preferBelow`
([helpContext.ts](../help/helpContext.ts)) reads that for the anchor
package.

Measured on a box anchored at the canvas's left, `span-right bottom` with
`OffsetX: anchor.width * .5` lands halfway between where `bottom` and
`bottom right` put it.

**Prefer `anchor.width * …` for `OffsetX:`.** Every entity box is the same
width, so `anchor.width * 1.3` clears one box plus a gutter — which is how you
leave room for a box the step is about to add.

**dmvd passes no `centerOn`.** It used `centerOn="graph-canvas"` until
2026-08-29 and dropped it: a region-centred popover is off-centre on one axis,
and that read worse than the overlap it fixed (Siggie: *"the off-window-center
placement is bugging me more"*).

Several steps author a `Width:` because the width is making a point the text
length does not; that is why the field stays.

## Changing the app

`Change:` is a **delta**, in the same vocabulary as a share link: it says what
the step ADDS to the app state, and a param it does not name is a param it does
not touch.

```markdown
- **Change:** sel=BodySite~Participant
```

**Entering a position pushes its change; `back` pops it.**

A tour that starts with an empty canvas leaves the current diagram in place
on exit. With a nonempty starting selection, the viewer keeps their selection
and edits, and the tour's own additions disappear.

**A value already present is pushed anyway.** The second copy is a reference
count: if the viewer had `Participant` ticked and a step also wants it, popping
removes the tour's copy and leaves theirs. You never author this; it is what the
mechanism does with a change you wrote.

| Written | Means |
|---|---|
| `- **Change:** sel=Participant` | add Participant to whatever is drawn |
| `- **Change:** dir=DOWN` | set the direction; leave the selection alone |
| `- **Change:**` (no value) | change nothing, but occupy a slot on the stack |
| *(field absent)* | push nothing at all — see the beats note below |

The empty form is what an exposition step wants. It is not the same as omitting
the field: an empty `Change:` pushes an empty frame, so stepping back into it
pops the step after it; omitting the field pushes nothing, so back through the
position is a plain move.

**Scalars overwrite, and step back with the step.** A step that sets `dir=DOWN`
over a viewer's `dir=RIGHT` shows `DOWN`, and `back` out of that step puts
`RIGHT` back. A panel a step opened — or swept away with `panels=0` — is
likewise the step's, so stepping off it takes it away. Backing out of the first
recorded step restores the state the tour STARTED in, not a blank screen: a
legend the viewer opened before starting is theirs.

Scalars are still not refcounted the way `sel` is; each frame simply carries
the merged value, and the pop reads the previous frame's.

**Beats: only the first pushes the step's change.** Pushing the same delta once
per beat would stack four frames on a four-beat step, and `back` would crawl
out of them one useless pop at a time. So a step's `Change:` belongs to its
first beat, and a later beat pushes only a change it declares itself.

### The params you can set

The full vocabulary, shared with share links. Anything not listed is not
settable from a step.

| Param | Values | Sets |
|---|---|---|
| `sel` | ids joined by `~` | what is on the canvas |
| `detail` | an id, or empty to close | the detail drawer |
| `roots` | `1` / `0` | path-to-root |
| `sibs` | `1` / `0` | sibling merge — still parsed, but there is no UI for it since 2026-09-10 and siblings always merge; pending removal (TASKS `drop-sibs`) |
| `dir` | `RIGHT` / `DOWN` | layout direction |
| `merge` | `near` / `far` / `bend` / `off` | edge merge mode |
| `legend` | `1` / `0` | the ownership legend panel |
| `cases` | `1` / `0` | the example-cases panel |
| `panels` | `0` only | **closes every overlay** — see below |
| `cat` | a category id | **a whole category on the canvas** — see below |

An invalid value is dropped rather than applied, so an authoring typo
(`dir=SIDEWAYS`) leaves the setting alone instead of reaching the renderer.

### `cat=<id>` — a whole category, like the ⊞ button

`cat=admin` puts every entity in a category on the canvas: exactly what
pressing that category's ⊞ control draws, which is its members **plus its
pins** — the borrowed classes that make the view make sense.

```markdown
- **Only:** cat=admin
```

Pair it with `Only:` rather than `Change:` unless you mean to add a category to
what is already drawn: ⊞ replaces the canvas, so `Only:` is the verb that
matches it.

- Takes the category's **id**, not its label: `admin`, `clinical`,
  `observation`, `lab`, `survey`, `other` (see `config/entityCategories.ts`).
- Name several with a comma or a `~`: `cat=lab,survey`.
- An explicit `sel` wins over it, the way `legend=1` wins over `panels=0`.
- Like `panels`, it is an INSTRUCTION: it expands into `sel` on read and is
  stripped from the URL, so a link the viewer copies afterwards names the
  classes. That keeps an old link right even if the category is later
  redefined.
- An unknown id draws nothing rather than failing.

### `panels=0` — clear the screen

`panels=0` closes the legend, the example cases and the detail drawer together.
It is the one param that is not a delta: every other absent param means "leave
it alone", and `panels` has no form that opens anything.

```markdown
- **Only:** sel=Visit~TimePeriod&panels=0        <- two boxes, nothing else up
- **Change:** panels=0&legend=1                  <- clear, then open the legend
```

**The sweep runs first, so explicit keys override it.** That ordering is the
point: name the sweep, then name the exception. Writing `legend=1&panels=0`
means the same thing as the second line above — the position in the query does
not matter, only that `panels` is a sweep and the named keys are exceptions.

It is safe as a delta because it can only ever CLOSE things. A step that sweeps
and a step that says nothing are both still deltas; neither snaps a setting back
to a default.

### `Only:` here

`Change:` adds. `Only:` **replaces**: the selection becomes exactly what the
query names, whatever was drawn before.

```markdown
- **Change:** sel=TimePeriod     <- TimePeriod joins what is already there
- **Only:**   sel=Visit~TimePeriod   <- the canvas IS Visit and TimePeriod
```

Use it for a step whose copy describes a specific picture — "this is the
Clinical category", "here are two boxes and one edge". Under an additive
`Change:` those steps piled onto each other, so a step captioned *Clinical*
drew Clinical on top of everything before it, and a two-box example was a
two-box caption over a twelve-box diagram.

Three things bound what it replaces:

- **It replaces the SELECTION only.** `Only: sel=A&dir=DOWN` sets `dir` exactly
  as `Change:` would, and a scalar set by an earlier step stays set. Nothing a
  step does not name snaps back to a default.
- **It hides rather than deletes.** The steps below it are still on the stack;
  `back` restores what the replace displaced, including the viewer's own
  selection, so the two directions are still inverses.
- **It gives up its claim like any other frame.** A class the viewer unticks
  during a replaced step is theirs, and the pop does not hand it back.

An `Only:` that names no `sel` replaces nothing, so the step keeps the previous
step's canvas — a silent way to anchor at something that is not there.

A following `Change:` adds to the replaced canvas rather than reviving what was
displaced — which is how a step names a clean picture and its next beat grows
it.

**`Only:` needs an `Action:`** for the same reason `Change:` does, and the same
test enforces it. A step that silently swaps the whole canvas is worse than one
that silently adds to it.

## Linking into a tour

`?tour=<slug>` opens a tour on arrival, for a link that drops someone straight
into it. The slug is the tour's name lowercased with every run of
non-alphanumerics replaced by `-`:

| tour | link |
|---|---|
| A first look | `?tour=a-first-look` |
| Ownership | `?tour=ownership` |
| Using the Explorer | `?tour=using-the-explorer` |
| The BioData Catalyst Harmonized Model | `?tour=the-biodata-catalyst-harmonized-model` |

A valueless `?tour` opens whichever tour comes first in the file.

`?step=<n>` opens the tour at its nth step, counting from 1 the way the
popover's `n / N` counter does. It lands on the step's opening position, before
any beat is revealed, and is ignored without a `tour`.

```
?tour=ownership&step=4
?tour=using-the-explorer&sel=Person~Visit
```

Both params are **one-shot**: they are consumed at load and stripped from the
URL, so a reload does not restart the tour and neither rides along into a link
the viewer copies afterwards.

The slug is DERIVED from the tour name, not authored, so there is no third
spelling to keep in agreement — but **renaming a tour invalidates links to
it**. An unrecognised slug opens the first tour rather than guessing at a near
match. If tour names start churning, the fix is an authored `TourSlug:` field.

It is a label, not a second name: the chooser and the map still show the full
name. A test keeps it under 16 characters.

The name ties the description to the walk: it must match the `Tour:` field on
the steps. **A test enforces both directions** — metadata naming a tour with no
steps, and a tour with steps and no metadata. Without it a renamed tour parses
cleanly and the chooser silently shows no description, which is the same shape
of failure as the unreachable second tour below.

A section with no `TourMetadata:` is an ordinary grouping section.

## Choosing a tour, and finding a step

The **Guided tours** button ([`TourChooser.tsx`](TourChooser.tsx)) lists
`tours` and opens the all-tours overview; `?` opens the same overview.

The content-id tag is **dev-only, and on by default there**: toggle it with
`Show content ids` at the bottom of the Help menu, or per-link with `?ids=1` /
`?ids=0`. dmvd passes `authoringAids={DEV_EXTRAS}` (a dev build that is not an
e2e run), so a deployed build has no way to show it.

## Font size

dmvd sets `--ia-font-size` in [`helpTheme.css`](helpTheme.css), imported by
`ExploreApp.tsx` after the package and `HelpLayer` imports — same specificity,
so source order decides.

Popovers anchored to diagram elements scale with the diagram. For a wide
diagram, use `Anchor: none` and `Position: bottom` to keep the prose at its
normal size. Check that the card leaves the relevant boxes visible.

## Testing a tour

### What the content tests catch

`make test-help-content` (or `npx vitest run src/test/helpContent.test.ts`,
under a second) checks the content file against the format: typo'd anchor kinds
and arguments (checked against the live schema and category config), untagged
`help-id` anchors, a `Change:` or `Only:` without an `Action:`, unknown field
names, empty beats, duplicate entry ids and unresolved `{{placeholders}}`.
Every diagram anchor is also checked against the tags its own step's
`Change:` would draw ([`helpAnchors.test.tsx`](../test/helpAnchors.test.tsx)).
A beat's `Change:` or `Only:` moves the canvas, so anchors are checked per
position, not per step.

A green run means the content is structurally sound. It says nothing about
whether the copy reads well or the popover lands where it should.

### What only the browser shows

jsdom does no layout and no CSS anchor positioning. In vitest only the
selection-panel anchors (`entity-row:`, `entity-checkbox:`, `category-row:`)
resolve; `node-box:`, `slot-row:` and the rest need the ELK layout.
[`tourStack.integration.test.tsx`](../test/tourStack.integration.test.tsx)
walks a tour to a panel-anchored position for that reason.

Two gaps no unit test closes: a step with no `Change:` inherits whatever is on
screen, so there is no canvas to check its anchor against; and an element that
is simply not in the DOM at that moment (a collapsed row) resolves to nothing
exactly as a real bug would.

### Measuring placement

Measure before changing a `Position:`. Setting up the probe browser and
`make e2e-probe` is in
[TESTING.md](../../docs/TESTING.md#two-suites-and-only-one-of-them-needs-you).
A throwaway spec using `openStep`, `goToAddress` and `placement` from
[`e2e/helpers/tour.ts`](../../e2e/helpers/tour.ts) prints the popover and
anchor rects for any position in seconds. Navigate by `data-step-address`
(see [Choosing a tour, and finding a step](#choosing-a-tour-and-finding-a-step)),
not by counting clicks.

A popover sitting at the top-left of the canvas means its anchor resolved to
nothing — `placement().anchor` comes back `null`.
