# Help/Tour packages — plan

**How to read this.** Decisions are in §1 and §3.2. §3.1 describes the
packages as they are now.

---

## 1. Goal and what is decided

Pull the help/tour system out of dmvd into **npm packages**, and use them first
in **vs-hub** (`../personal/vs-hub`, the TermHub revival). The work happens in a
new monorepo, `personal/in-app` (§4), into which dmvd and vs-hub are absorbed
temporarily and split back out when stable.

Decided (Siggie, 2026-09-28):

- **Help and tour are separate packages.** They do different jobs: a tour walks
  the viewer through steps in order and changes app state as it goes; context
  help explains whatever the viewer points at.
- **The prose dialect is its own package**, usable for anything that renders
  authored text — the legend today, not just help and tour.
- **A fourth package holds anchoring and the popover**, which help and tour
  both need (§2).
- **vs-hub needs tours only.** So the first release is three packages:
  markdown, anchor/popover, tour. The help package comes later (§6).
- **Published to npm under `@sigfried`**, named `@sigfried/in-app-*` (§4).
  While the apps sit in the monorepo they use the packages as workspace
  dependencies; they consume the published versions once split back out.
- **The live sites freeze** while their apps are in the monorepo. vs-hub
  (GitHub Actions) and dmvd (`npm run deploy`) are not redeployed until each is
  split back out to its own repo.

Decided (Siggie, 2026-09-30):

- **The markdown package owns the content-file structure** (§2).

Decided (Siggie, 2026-10-07): help and tour are never open together, and the
packages leave entry points and that exclusion to the app; the next pass on
the split is §3.2.

---

## 2. The four packages

Short names in this doc: **markdown**, **anchor**, **tour**, **help**.

| package | npm name | what it does | depends on |
|---|---|---|---|
| **markdown** | `@sigfried/in-app-markdown` | Renders authored markdown with the extensions below, on any string, in any component. | react-markdown, remark-directive |
| **anchor** | `@sigfried/in-app-anchor` | Finds the element a piece of content points at, and draws a popover beside it: placement, mount points, highlight/spotlight, and a drag hook for a host's fixed overlays. | markdown |
| **tour** | `@sigfried/in-app-tour` | Tours: parsing steps and beats, the prev/next chrome, the tour map, driving app state through host callbacks. | markdown, anchor |
| **help** | `@sigfried/in-app-help` | Help mode: hint dots, click-an-element-to-see-its-entry. | markdown, anchor |

### What the markdown dialect is

These are the extensions dmvd's prose already uses. Each is specified in
the markdown package's [`FORMAT.md`](../packages/in-app-markdown/FORMAT.md):

- `{{kind:arg}}` placeholders, filled by **host-supplied text resolvers** (dmvd
  uses them for live counts and names from the model).
- Inline widgets — an image whose URL is `widget:name:arg` — drawn by **host-supplied widget
  renderers**.
- `:s[text]{color=… size=…}` and `:::s{…} … :::` for styling a span or a block
  ([`styleDirectives.ts`](../packages/in-app-markdown/src/styleDirectives.ts)).
- `{{target:replace}}` on a link: open in place instead of a new tab
  ([`linkTarget.ts`](../packages/in-app-markdown/src/linkTarget.ts)).
- Alerts: `>` blockquotes, optionally dismiss-once.

The entry point is `<Prose>`
([`Prose.tsx`](../packages/in-app-markdown/src/Prose.tsx)); dmvd's legend already
renders through it.

### Who owns the content-file format

One content file ([`help-content.md`](../apps/dmvd/src/explore/help-content.md))
holds `## sections` of `### entries`, each with `- **Field:** value` lines, and
**one entry can be a help topic and a tour step at once**.

**The markdown package owns that document structure** (sections, entries,
fields, `Description:` blocks) as a generic parser, and tour and help each
declare the fields they read (`Change:`, `Anchor:`, beats, …). Siggie,
2026-09-30. It is one parser rather than one per package so that an element
that is both explained and toured is written once.

---

## 3. The extraction is a disentangling, not a move

The in-app code was written on the premise that help and tour are **one
registry with two navigation modes**. Splitting them reversed that, so most
large files were cut apart. The split is done (2026-09-30; §3.1);
the first column names the files as they were in `apps/dmvd/src/help/`.

| was | lines | went to |
|---|---|---|
| `parseHelpContent.ts` | 1447 | document structure + field readers → markdown ([`document.ts`](../packages/in-app-markdown/src/document.ts)), placeholders → markdown ([`placeholders.ts`](../packages/in-app-markdown/src/placeholders.ts)); `parseAnchor`, highlight/placement fields → anchor ([`anchor.ts`](../packages/in-app-anchor/src/anchor.ts), [`placement.ts`](../packages/in-app-anchor/src/placement.ts)); tours, beats, positions → tour ([`content.ts`](../packages/in-app-tour/src/content.ts)). dmvd keeps a wrapper naming its skipped sections ([`parseHelpContent.ts`](../apps/dmvd/src/help/parseHelpContent.ts)). |
| `HelpLayer.tsx` | 1389 | popover + placement → anchor ([`AnchoredPopover.tsx`](../packages/in-app-anchor/src/AnchoredPopover.tsx)); tour chrome → tour ([`TourLayer.tsx`](../packages/in-app-tour/src/TourLayer.tsx)); hint dots and the help popover stay in dmvd ([`HelpLayer.tsx`](../apps/dmvd/src/help/HelpLayer.tsx)) |
| `HelpProvider.tsx` | 694 | anchor resolution → anchor (`resolveAnchor`, a plain function); tour state + the host callbacks (`onPushChange`, `onPopChange`, `onJumpChanges`, `onTourStart`, `onTourEnd`) → tour ([`TourProvider.tsx`](../packages/in-app-tour/src/TourProvider.tsx)); help mode stays in dmvd ([`HelpProvider.tsx`](../apps/dmvd/src/help/HelpProvider.tsx)) |
| `helpContext.ts` | 182 | one context per package: `ProseProvider`/`useProse`, `TourContext`/`useTour`, and dmvd's help-mode [`helpContext.ts`](../apps/dmvd/src/help/helpContext.ts) |
| `help.css` | 1061 | [`prose.css`](../packages/in-app-markdown/src/prose.css), [`anchor.css`](../packages/in-app-anchor/src/anchor.css), [`tour.css`](../packages/in-app-tour/src/tour.css); dmvd keeps hint dots ([`help.css`](../apps/dmvd/src/help/help.css)) and `.help-inline-relation` ([`helpTheme.css`](../apps/dmvd/src/explore/helpTheme.css)) |
| `FORMAT.md` | 1339 | one spec per package, generic, with neutral examples: [markdown](../packages/in-app-markdown/FORMAT.md), [anchor](../packages/in-app-anchor/FORMAT.md), [tour](../packages/in-app-tour/FORMAT.md). dmvd's resolver kinds, widgets, colours, anchor kinds and URL params went to its authoring reference, [`AUTHORING.md`](../apps/dmvd/src/explore/AUTHORING.md), beside its content file (not in `src/help/`, which becomes the help package). vs-hub's equivalent is the header of its content file, [`tour-content.md`](../apps/vs-hub/frontend/src/tour/tour-content.md), and its `Change:` vocabulary in [`tourState.js`](../apps/vs-hub/frontend/src/tour/tourState.js). |
| `HelpMarkdown.tsx`, `markdownParts.tsx`, `styleDirectives.ts`, `linkTarget.ts` | ~410 | markdown, whole; `HelpMarkdown` is now [`<Prose>`](../packages/in-app-markdown/src/Prose.tsx) |
| `mountPoints.ts`, `useDragged.ts` | ~200 | anchor, whole ([`mountPoints.ts`](../packages/in-app-anchor/src/mountPoints.ts), [`useDragged.ts`](../packages/in-app-anchor/src/useDragged.ts)) |
| `TourMap.tsx` | 291 | tour, whole ([`TourMap.tsx`](../packages/in-app-tour/src/TourMap.tsx)) |

What made this tractable: nothing under `src/help/` imported from dmvd, and
dmvd's content, anchor tags, resolvers and style overrides all live in
`src/explore/`.

**Order of work.** Because dmvd is absorbed into the monorepo, the split
happens there with dmvd's app and tests to check against:

1. Create the monorepo; absorb dmvd and vs-hub (§4). *Done 2026-09-29.*
2. Carve `apps/dmvd/src/help/` into `packages/in-app-{markdown,anchor,tour}`;
   dmvd imports them by package name. dmvd's tests and build stay green at each
   step. *Done 2026-09-30*; how it is built: §3.1.
3. The second pass, §3.2.
4. vs-hub adopts `in-app-tour`, and its first tour gets written. *Done
   2026-10-07*; how vs-hub drives it: §5.
5. `in-app-help` later (§6).

### 3.1 How the split is built

Designed and built by Claude on 2026-09-30 while Siggie had said to run
unattended; Siggie reviewed the result in the app and at a high level on
2026-10-07, which produced §3.2. Each of the four stages is its own commit
(`b7ef3d9`, `585484d`, `b17107e`, `227224c`).

#### What is where

**markdown** (`packages/in-app-markdown`)

- `<Prose>` (was `<HelpMarkdown>`; not `Markdown`, which would clash with
  react-markdown's default import in callers), the component table,
  `styleDirectives.ts`, `linkTarget.ts`, `TextResolver`, `fillPlaceholders`,
  `placeholdersIn`, `WidgetRenderer`, `ColorMap`.
- **The generic content-document parser** (§2): `parseDocument(markdown, {
  skipSections })` returns sections with their body lines, and entries with
  `id`, file `order` and raw `lines`, plus the field readers (`fieldOf`,
  `readField`, `readBlockField`, `readBulletList`, `isMarginField`,
  `unknownFields`).

**anchor** (`packages/in-app-anchor`)

- `Anchor`, `parseAnchor`, `parseSpotlight`, the placement types and parsers,
  and `resolveAnchor(anchor, targetAttr)`, a plain function: a
  `querySelectorAll` on the attribute the host names (dmvd: `data-help-id`,
  its `HELP_TARGET_ATTR`).
- **`<AnchoredPopover>`**, all props, no context. It owns anchor tagging with
  its `MutationObserver`, scroll-into-view, spotlight rings, the
  `data-ia-scrim` attribute, mounting in a registered mount point
  (`mountPoints.ts`), the wait-for-anchor delay, placement style (with the host's `preferBelow` hint), and
  rendering the body blocks with all but the last dimmed (`.ia-beat-past`).
  The popover is not draggable.
- **`Once:` handling** (`once.tsx`): any popover body can carry a once-alert,
  and the width is computed from the text after stripping. dmvd's content no
  longer uses it.
- `useDragged`, exported for a host's `position: fixed` overlays (dmvd's
  legend frame).

**tour** (`packages/in-app-tour`)

- The entry, beat, meta and position types and their helpers (`tourNames`,
  `tourBySlug`, `tourSteps`, `tourPositions`, `positionOfStep`,
  `stepAddressOf`, …).
- `parseTourContent(markdown, { skipSections })` composes the other packages:
  `parseDocument`, then per entry the markdown field readers, anchor's
  parsers, and its own fields. It cuts each entry's lines at the first
  `Beats:` header before any reader sees them, so nothing in markdown or
  anchor knows beats exist.
- `<TourProvider>`: tour state, the host callbacks (§5), `targetAttr` and
  `preferBelow` (passed on to the popover), Escape/arrows during a tour, the authoring-aid
  toggle (`addressesStorageKey` lets a host keep an
  old storage key), and parse-then-fill of the content.
- `<TourLayer>`: renders `<AnchoredPopover>` for the current position with
  the tour chrome. `TourMap`, the Overview. `<EntryExtras>` and
  `<AddressTag>`, exported because dmvd's help popover reuses them.

**dmvd's `src/help/`, until the help package (§6)**

- Help mode, hint dots, and the single-entry popover the Help menu opens
  (`showEntry`). With help mode off, the menu is the only way into a
  help-only entry.
- **Help and tour are never open together, enforced by dmvd's entry points**:
  the `Guided tours` button and `?` do nothing while a help popover is open;
  the Help menu's help entries and the help-mode toggle are disabled while a
  tour runs. Neither provider knows about the other.
- **Entry points are dmvd's**: `TourChooser` holds the Overview's open state
  and the `?` key (opens or closes the Overview, ends a running tour).
- It reads the parsed `content` from the tour context rather than parsing the
  file a second time. Siggie, 2026-10-07: acceptable while it lasts, as long
  as the help package, once written, does not depend on the tour.

#### Contexts

- **`<ProseProvider textResolvers widgets colors>`** holds the enrichments and
  exposes `setTextResolvers`, which dmvd needs because its resolvers exist
  only once the model has loaded. **`useProse()` returns empty options**
  outside a provider rather than throwing: without enrichments, markdown still
  renders.
- **`<TourProvider>` sits inside `<ProseProvider>`** and reads the resolvers
  from it to fill the content.
- dmvd's tree is `ProseProvider > TourProvider > HelpProvider (dmvd) > app,
  TourLayer, HelpLayer (dmvd)`.

#### CSS

One stylesheet per package, imported by that package's components:

| file | rules |
|---|---|
| markdown | `.ia-prose` output styles, the alert (`.ia-popover-alert*`), `.ia-inline-widget`, `.ia-styled` |
| anchor | the `anchor-name` rules, spotlight rings and scrim, the popover shell and its `@position-try` fallbacks, the title, body scroll, popover links, the `Once:` checkbox, `.ia-beat-past` |
| tour | the inline beat title and tour label, action band, nav row, reveal dots, address tag, the map, `.ia-popover-interactions`/`-shortcut`/`-context` |
| dmvd `src/help/` | hint dots, `body.help-mode` |
| dmvd `explore/` | `.help-inline-relation`, which styles a dmvd resolver's output |

**Order matters** where rules of equal specificity override each other (e.g.
`.ia-popover-alert p` over `.ia-prose p`). Each package's entry imports
its dependencies first, so the order is markdown, anchor, tour; dmvd's
`helpTheme.css` must load last.

#### Workspace mechanics

- Each package's `exports` points at its **TypeScript source**. Vite and
  vitest compile linked workspace packages from source, and dmvd's `tsc -b`
  typechecks them through the imports. A built `dist` is for publishing
  (deferred).
- `react`/`react-dom` are `peerDependencies`, and also `devDependencies` so a
  package typechecks on its own.
- Each package has a `typecheck` script and a `tsconfig.json` at least as
  strict as dmvd's.
- Packages are `"private": true` as a guard against an accidental publish,
  and export `./package.json`, which dmvd's source-reading tests use to find
  package files ([`packageSource.ts`](../apps/dmvd/src/test/helpers/packageSource.ts)).
- **dmvd's tests stay in dmvd.** They are the evidence the split changed
  nothing.

### 3.2 Second pass

Decided by Siggie on 2026-10-07; all five steps built the same day.

Siggie's test for whether the split was worth it: **shared + tour, and shared
+ help, should each be shorter than the code was before the split.** Measured
2026-10-07 (code lines, no comments or blanks): before, 2,199; shared + tour,
2,118, which passes only narrowly (2,111 after the five steps below). Shared + help is judged once the help
package exists.

In this order, one commit each:

1. *Done.* **Help and tour are mutually exclusive, and the calling app enforces it.**
   A tour cannot start while a help popover is open, and help cannot open
   while a tour runs: blocked, not handed off. Neither package knows about
   the other or about entry points; an app that wants both decides how to
   keep them apart. dmvd's hand-off code goes (`HelpProvider`'s `endTour()`
   calls and its "tour started, close help" effect, `HelpLayer`'s `!inTour`
   guard).
2. *Done.* **Entry points belong to the app.** The `?` key moves out of
   `TourProvider` to the app, and the app opens `TourMap` itself.
   Escape/arrows during a tour stay in the package: they navigate within a
   tour, they are not entry points. (`isInputFocused` goes with `?`.)
3. *Done.* **The app names the target attribute** (`targetAttr="data-help-id"` or
   similar): the package builds the selector from it and watches it in its
   `MutationObserver`. An attribute name rather than an arbitrary selector,
   because with a selector the observer would have to watch every attribute
   on the page. `data-help-id` stops being a package name; dmvd keeps its
   markup.
4. *Done.* **The app supplies the preferred-side hint** (`preferBelow`) that the anchor package used to
   read from dmvd's `data-graph-direction`.
5. *Done.* **Rename what is left to the `ia-` prefix** ("in-app"): classes, CSS
   variables, `data-help-anchor`/`-spotlight`/`-scope`/`-scrim`/`-popover`,
   the markdown package's internal `data-help-target`. One shared prefix
   because package classes must coexist with a host's CSS (bare `.prose`
   collides with Tailwind typography). dmvd's own help names stay `help`:
   `data-help-hint`, `.help-hint`, `body.help-mode`, `data-help-menu`.
   The e2e suite selects by these names; Siggie reruns it afterwards.

**Not doing now:**

- **Handing popover rendering to the app** (tour exports its chrome and state;
  the app puts them in whatever popover it likes, making the anchor package
  optional). No host needs a different placement. It is a breaking API
  change, so revisit **before the first npm publish** or when a host needs it.
- **A dev-time check that makes an app unable to show both** (a registry in
  the anchor package, throwing in dev). Siggie: with app-rendered popovers
  this is close to unnecessary — an app would have to point both at the same
  element.

#### Deferred

- A real build (`dist`, `.d.ts`, the CSS copied) and publishing.
- Moving the pure-package tests (style directives, link targets,
  placeholders, the parser) into the packages.
- Linting the packages: they have no ESLint config yet (dmvd's lints only
  `apps/dmvd`).
- Package `license` field: GPL-3.0-only or -or-later (Siggie to decide).

---

## 4. The monorepo

Decided (Siggie, 2026-09-28): repo `personal/in-app`, pnpm + Nx, npm scope
`@sigfried`, package names `@sigfried/in-app-*`, apps dmvd and vs-hub absorbed
for now. How the repo is laid out, the rules that keep the apps extractable,
the hard limits and the known traps are in [CLAUDE.md](../CLAUDE.md).

## 5. Seams the extraction must keep

These are the places where the package deliberately knows nothing about the
host app. A change that "simplifies" one of them usually does so by teaching
the package something about dmvd.

| seam | package | contract |
|---|---|---|
| **anchor kinds** | anchor | Content says `Anchor: kind:arg` (e.g. `entity-row:Specimen`). The package matches that string against an attribute the host wrote on the element, under a name the host passes (`targetAttr`; dmvd's is `data-help-id`), and never interprets it. The host decides what each kind means by choosing which elements to tag. So a checkbox inside a row gets its **own** tag rather than being found as "the input inside the row" — the latter would put knowledge of rows into the package. |
| **text resolvers, widgets, colors** | markdown | `{{kind:arg}}`, `widget:name:arg` and color names are all looked up in tables the host passes in. |
| **`onPushChange` / `onPopChange` / `onJumpChanges` / `onTourStart` / `onTourEnd`** | tour | The tour hands the host each position's `Change:` query to push, asks it to pop one when going back, hands it a whole run for a jump, and says when a tour starts and ends. It counts frames and never interprets a query, so it never learns what a selection is. dmvd composes them against the URL; vs-hub against a snapshot of URL and sessionStorage state (below). |
| **`preferBelow`** | anchor | The host's preferred-side hint, asked of each anchor element as it resolves. dmvd says yes inside an LR diagram (`data-graph-direction="RIGHT"`); vs-hub passes nothing. |
| **`centerOn`** | anchor | Where a popover with no anchor is centred. dmvd passes nothing (viewport-centred). |
| **`--ia-font-size`** | anchor | Everything is sized in `em` off this one CSS custom property; a host overrides it. dmvd's override is [`helpTheme.css`](../apps/dmvd/src/explore/helpTheme.css). |

**How vs-hub drives a tour** (built 2026-10-07; Siggie chose to keep
vs-hub's state where it is rather than move it into the URL). Its page and
`codeset_ids` are in the URL; `cids`, `graphOptions` and `newCset` are
sessionStorage reducers. So a `Change:` query is not a URL to navigate to:
[`tourState.js`](../apps/vs-hub/frontend/src/tour/tourState.js) reads it
into a snapshot of everything a tour may touch (`page`, `codeset_ids`,
`cids`, `hide`/`show` of concept groups, `nested`, `expandAll`; `Only:`
replaces the selection, `Change:` adds to it), and
[`VsHubTour.jsx`](../apps/vs-hub/frontend/src/tour/VsHubTour.jsx) writes the
snapshot through the router and the reducers' `reset`/`set_all` actions.
Back and exit unwind **per field**: a field returns to its value before the
step only if it still holds what the step set, so a reader's own change
mid-tour survives. vs-hub's anchors are `data-tour-id`; its entry point is a
`Tours` button in the navbar that opens the overview.

vs-hub is plain JSX with React 19 and react-markdown 10, matching the
packages. Inside the monorepo its Vite compiles the packages' TypeScript
source; once split out it needs them published as compiled JS plus `.d.ts`.

> Possible later (Siggie): convert vs-hub to TypeScript, and move its app from
> `frontend/` to the repo root — though a backend could come back someday,
> which is the case for keeping `frontend/`.

---

## 6. Help mode — later, in the help package

Help mode is switched off in dmvd (`HELP_MODE_ENABLED = false` in
[`helpContext.ts`](../apps/dmvd/src/help/helpContext.ts)), which hides its toggle and
disables the `?` key. The code still works. It has the defects below, so
**turning the flag back on is not enough**; they get fixed when the help
package is built, in this order:

1. **Exit affordance.** Make the toggle read `✕ exit help` and let its click
   through. Drop exit-on-window-blur; make one Escape exit, not two.
2. **`(i)` info buttons instead of `?` hints** (Siggie's call), leaving `?` for
   the keyboard shortcut only.
3. **Tag rows and controls and write their entries** — mostly content work.
4. **Decide what help mode does about clicks it has to block** (defect 2).

### The defects

1. **No visible way out.** Escape, `?`, clicking an untagged element and
   window blur all exit, and none is discoverable. Closing the popover closes
   the popover, not the mode, so the viewer's next click is silently eaten.
   Almost nothing is untagged to click on. And the toggle itself was disabled,
   because it sits inside a tagged element.
2. **It blocks what its own text describes.** An entry says "tick a checkbox
   to put an entity on the diagram," and help mode swallows that click.
3. **Clicks resolve far too coarsely.** A click shows the entry of the nearest
   tagged ancestor, and no row, checkbox or disclosure arrow is tagged — so
   every row shows the whole panel's entry.
4. **Coverage is accidental.** The tags were placed for the tour. Nothing
   explains attribute rows, edge types, or how to read the diagram.
5. **Hint dots ignore the viewport.** A dot is drawn for any element that
   exists, including ones scrolled out of view, so dots pile up at the edge.
6. **`?` means three things** — hint glyph, shortcut, button label. Fixed by
   step 2.

`isInputFocused` (4 lines, in dmvd's
[`TourChooser.tsx`](../apps/dmvd/src/explore/TourChooser.tsx)) exists only
for the `?` shortcut.

---

## 7. Settled constraints

- **Current browsers only** (Siggie, 2026-09-08). Placement is CSS anchor
  positioning, with no `@supports` guard and no measured fallback. Adding one
  would need new evidence of a support problem.
- **No native `title` on anything that opens a hover panel.** The browser's
  tooltip draws on top of the panel. Use `aria-label` and put the words in the
  panel. This one keeps getting reintroduced.
- **No `title`-swapping to show which elements have help.** Hint dots (or info
  buttons) do that job.

## 8. Worth a look, not planned

- **Two platform features** could replace hand-written popover code:
  `popover="hint"` (a popover that doesn't close other popovers) and interest
  invokers (`interestfor`), which would replace most of the
  hover/leave/pinned logic.
- **Backdrop:** plain `::backdrop` dim, or a spotlight cutout around the
  current element? The cutout needs an SVG mask or four rectangles recomputed
  on scroll/resize.
