# Tour format

The fields `@sigfried/in-app-tour` reads, and what a tour does with them. A tour
is a sequence of entries in a content file whose structure and prose are
specified by [in-app-markdown](../in-app-markdown/FORMAT.md); where each step
points and how it is placed is [in-app-anchor](../in-app-anchor/FORMAT.md).

Examples use a made-up project tracker, with projects and their tasks.

- [Entry fields](#entry-fields)
- [Tours and order](#tours-and-order) — `Tour:`; order comes from the file
- [`TourMetadata:` — describing a tour](#tourmetadata--describing-a-tour)
- [Changing the app](#changing-the-app)
  - [`Change:` — a delta the host applies](#change--a-delta-the-host-applies)
  - [`Only:` — replace instead of add](#only--replace-instead-of-add)
  - [`Action:` — say what the step did](#action--say-what-the-step-did)
- [Steps with several screens](#steps-with-several-screens)
  - [Beats](#beats)
  - [A beat's numbered line is a label](#a-beats-numbered-line-is-a-label)
  - [What a beat inherits](#what-a-beat-inherits) — and why `Width:` is sticky
- [Finding a step you can see on screen](#finding-a-step-you-can-see-on-screen)
- [The host's side](#the-hosts-side) — provider props, callbacks, keys, deep links

## Entry fields

| Field | Meaning |
|---|---|
| `Title:` | the popover heading; defaults to the entry id |
| `Description:` | the step's prose, a block field |
| `Interactions:` | a bullet list of what the reader can do here |
| `Shortcut:` | a key hint, rendered as `<kbd>` |
| `Context:` | smaller footnote text |
| `Tour:` | which tour this is a step of; omit for an entry that is only context help |
| `Change:` / `Only:` | what the step does to the app — see [Changing the app](#changing-the-app) |
| `Action:` | one sentence saying what the step just did |
| `Beats:` | sub-steps within the step — see [Beats](#beats) |
| `Anchor:`, `Spotlight:`, `Highlight:`, `Position:`, `OffsetX:`, `Width:`, `Once:` | [in-app-anchor](../in-app-anchor/FORMAT.md) |

Section-body fields: `TourMetadata:`, `TourAbbr:`, `Description:`. Beat
fields: `Description:`, `Anchor:`, `Spotlight:`, `Highlight:`, `Position:`,
`OffsetX:`, `Width:`, `Action:`, `Change:`, `Only:`, `Keep:`. Any other name at
one of those levels is reported in `TourContent.problems`.

`Interactions:`, `Shortcut:` and `Context:` render in a tour step's popover as
well as a help popover: a tour is where a reader learns what they can do.

## Tours and order

`Tour:` marks an entry as a step and names **which tour** it belongs to:

```markdown
- **Tour:** Onboarding    <- a step of the Onboarding tour
- **Tour:**               <- bare: joins the default tour, "Walkthrough"
  (field absent)          <- not a step
```

**Order comes from the file, not from a field.** A tour's steps run in the
order their entries appear, counting across sections:

- **Inserting a step is a paste**; nothing else changes.
- **Moving a step is moving its block.**
- **There is no number to get wrong** — no duplicates, no gaps, no renumbering.

The counter the reader sees (`4 / 6`) is the step's rank, computed when the
file is parsed. Parking a step's `Tour:` (strike it through) drops it from the
tour and leaves it available as context help.

**Several tours can share a file.** Entries with different `Tour:` names are
different walks; they interleave freely and each tour sees only its own steps,
in file order. An entry belongs to at most one tour.

⚠️ **Two entries with the same id**: the second silently replaces the first
everywhere it is looked up. A host's content test should fail on a duplicate.

## `TourMetadata:` — describing a tour

A tour's name and a sentence about it, for a chooser, belong to the tour as a
whole, which has no entry of its own. They are written in a **section body**:

```markdown
## Onboarding
- **TourMetadata:**
- **TourAbbr:** Start
- **Description:** The five things you need on your first day

### boards
...
```

**Leave `TourMetadata:` empty and the section's `## ` heading is the name.**
Write a value only when the tour's name differs from its heading. It must match
the `Tour:` field on the steps; a host's content test should check both
directions (metadata for a tour with no steps, and a tour with no metadata).

`Description:` is a block, like an entry's. **Every step's popover names its
tour above the title**; `TourAbbr:` replaces the full name there when the name
is too long to sit over a title. On a step's beats the tour name and the step
title share one line; the step's opening position keeps the title stacked and
prominent.

## Changing the app

### `Change:` — a delta the host applies

`Change:` says what the step ADDS to the app's state, as a URL query in
whatever vocabulary the host defines (usually its share-link parameters):

```markdown
- **Change:** sel=Apollo~Zephyr&view=board
```

The tour **never interprets the query**. It hands it to the host's
`onPushChange` on the way in and calls `onPopChange` on the way back, so it
counts frames and never learns what a selection is. **Entering a position
pushes its change; `back` pops it** — which makes `back` exact without each
step describing the whole world, and means leaving the tour needs no snapshot:
the host unwinds only what the tour added (`onTourEnd`), so anything the reader
did meanwhile survives.

| Written | Means |
|---|---|
| `- **Change:** <query>` | push the query |
| `- **Change:**` (no value) | push an empty frame: change nothing, but occupy a slot, so `back` into the step is symmetric |
| *(field absent)* | push nothing; `back` through the position is a plain move |

**Beats: only the step's opening position pushes the step's change.** A later
beat pushes only a change it declares itself, so a four-beat step does not
stack four frames.

### `Only:` — replace instead of add

`Only:` carries the same query and says it REPLACES rather than adds; the tour
passes it to the host as `replace: true` and the host decides what replacing
means (typically: the named selection is exactly what is shown). Use it for a
step whose copy describes one specific picture. Writing both fields keeps the
`Change:` — decided by which field is present, since an empty `Change:` is
meaningful.

### `Action:` — say what the step did

When a step changes the app, it should say so, in the tour's own voice:

```markdown
- **Action:** Opened the Apollo board for you.
```

It renders in its own tinted band above the prose, because a step that
silently changes the screen reads as a description of whatever appeared.
**Rule of thumb:** a `Change:` or `Only:` that actually changes something needs
an `Action:`; a host's content test can enforce it.

## Steps with several screens

### Beats

A step can advance through several **beats** without moving on. Use them for
sub-steps of one idea, and for revealing a list one item at a time.

**The step opens on its `Description:` alone, and each beat REPLACES what is
showing.** A step with N beats has N+1 positions: the opening, then one per
beat. (A step with an empty `Description:` has no opening position and starts
on beat 1.)

```markdown
- **Description:** The setup, shown alone first.
- **Beats:**
  1. the board
     - Description: Every project is a card.
     - Anchor: project-board
  2. one card
     - Description: This one is Apollo.
     - Anchor: project-card:Apollo
     - Change: sel=Apollo
     - Action: Selected Apollo for you.
  3. its tasks
     - Description: And these are its tasks.
     - Keep: true
```

**`Keep:` accumulates instead**: the beat keeps what is showing and adds below
it, and everything but the newest block is dimmed. A bare `- Keep:` counts as
true; `Keep: false` does not. The next beat without `Keep:` clears the
accumulation.

A beat's fields are indented `- Field: value` lines under it, with the same
spelling rules as entry fields. **Indent is what separates them** from the
entry's fields: a field at the margin ends the beats block. `Beats:` should be
the entry's last field.

**The counter counts STEPS** — `2 / 6` for the whole of step 2 — and beat
progress is shown beside it as reveal dots. ⚠️ "Beat" is authoring vocabulary:
the UI says **screens**, and counts the opening position, so a step with two
beats is three screens.

### A beat's numbered line is a label

The numbered line names the beat **in the file** and is never rendered. Write
it for whoever is editing. Everything the reader sees is the beat's
`Description:`, which may run to several lines (continuation by indent). **A
beat with no `Description:` shows no text** — a beat that only moves the anchor
or pushes a change is legitimate, and the label does not leak in.

### What a beat inherits

A beat that omits `Anchor:`, `Spotlight:`, `Highlight:`, `Position:` or
`OffsetX:` inherits its step's. It does NOT inherit the step's `Change:` or
`Action:` — those belong to the opening position.

**`Width:` is sticky**: a beat that sets it governs every LATER beat too, until
another changes it.

```markdown
- **Width:** 800
- **Beats:**
  1. …            <- 800, from the step
     - Width: 300
  2. …            <- still 300
  3. …
     - Width: 800 <- back to 800 from here on
```

A width belongs to the PICTURE a run of beats is building; an anchor belongs to
one popover, and a stale one would strand it. Stickiness governs authored
widths only: with no `Width:` anywhere, every position gets the automatic
width. An authored `Width:` is never raised to fit the nav row, so **a
`Width:` well under 400 on a tour step will mangle its own nav row**.

## Finding a step you can see on screen

The counter moves when a step is inserted above, so it cannot say *which block
produced this popover*. The entry id can. With authoring aids on, every popover
shows its address — the entry id, plus the 1-based beat ordinal on a beat:

```
card-basics        <- the step's own text (its opening position)
card-basics ▸2     <- the second item under its Beats:
```

**Clicking the tag copies `### card-basics`**, the one string that matches
exactly one line in the file.

The machine-readable twin, `data-step-address` (`card-basics~2`), is on the
popover in every build, for tests to navigate by.

## Narrow screens

Below 600px wide, the tour popover docks as a sheet along the bottom of the
screen, at most 45% of its height, whatever `Position:`, `Width:` or `OffsetX:`
say. The rings stay on their targets, which are scrolled, sideways as well as
down, into the space above the sheet.

## The host's side

```tsx
<ProseProvider textResolvers={…} widgets={…} colors={…}>
  <TourProvider
    markdown={content}
    targetAttr="data-tracker-id"
    onPushChange={(query, replace) => …}
    onPopChange={() => …}
    onJumpChanges={(changes, pops) => …}
    onTourStart={() => …}
    onTourEnd={() => …}
  >
    <App />
    <TourLayer />
  </TourProvider>
</ProseProvider>
```

- **`<TourProvider>` sits inside `<ProseProvider>`** and fills the content's
  placeholders with the resolvers found there, refilling when they change.
- **Callbacks.** `onPushChange`/`onPopChange` step one position; `onJumpChanges`
  applies a whole run in one update (the tour map's jumps, and starting a tour
  mid-way) — without it, jumps are disabled rather than done as a churn of
  single steps. `onTourStart` fires before the first push, so the host knows
  what on screen is the reader's; `onTourEnd` fires on every exit.
- **`targetAttr`** (required) names the attribute the host writes on every
  element an `Anchor:` may point at ([in-app-anchor](../in-app-anchor/FORMAT.md#anchors));
  **`preferBelow(anchorEl)`** optionally says which anchors want the popover
  below rather than beside them.
- **Other props**: `centerOn` (see [in-app-anchor](../in-app-anchor/FORMAT.md#placement)),
  `authoringAids` (offer the address tag and its toggle — the host decides, since
  the package cannot tell a dev build from an e2e run), `addressesStorageKey`,
  `skipSections`.
- **`useTour()`** gives `startTour(name?, at?)` (no name: the first tour in the
  file; `at` deep-links to a position, replaying every change up to it),
  `endTour`, `tours` (names in file order, for a chooser), `tourMeta`,
  the running tour's `positions` and
  `position`, and the parsed `content`. `positionOfStep(content, tour, n)`
  converts a 1-based step number to the position index `startTour` takes, and
  `tourBySlug(content, slug)` finds a tour from a URL slug (`tourSlug(name)`:
  lowercase, non-alphanumerics to `-`) — the pieces a host needs to support
  links like `?tour=onboarding&step=4`.
- **Keys**, during a tour only: Escape ends it and ←/→ step. Ways into a
  tour — a shortcut key, a button, the overview — are the host's.
- **`<TourMap scope="tour" | "all">`** is the tour outline. `<TourLayer>`
  opens the running tour's from the ⊞ on the counter line; the all-tours
  overview is the host's to open and render (`<TourMap scope="all"
  onClose={…}>`), with its own open/closed state. With one tour, the
  overview is that tour's outline under its own name and description.
