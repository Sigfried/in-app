# Help/Tour packages — plan

**How to read this.** Boxes marked **CHECK** are facts still to verify.
Decisions are in §1, and §3.1 is Claude's design for the split, not yet
reviewed. Everything else is a fact about the current code.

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
large files were cut apart. All four stages of §3.1 are done (2026-09-30);
the first column names the files as they were in `apps/dmvd/src/help/`.

| was | lines | went to |
|---|---|---|
| `parseHelpContent.ts` | 1447 | document structure + field readers → markdown ([`document.ts`](../packages/in-app-markdown/src/document.ts)), placeholders → markdown ([`placeholders.ts`](../packages/in-app-markdown/src/placeholders.ts)); `parseAnchor`, highlight/placement fields → anchor ([`anchor.ts`](../packages/in-app-anchor/src/anchor.ts), [`placement.ts`](../packages/in-app-anchor/src/placement.ts)); tours, beats, positions → tour ([`content.ts`](../packages/in-app-tour/src/content.ts)). dmvd keeps a wrapper naming its skipped sections ([`parseHelpContent.ts`](../apps/dmvd/src/help/parseHelpContent.ts)). |
| `HelpLayer.tsx` | 1389 | popover + placement → anchor ([`AnchoredPopover.tsx`](../packages/in-app-anchor/src/AnchoredPopover.tsx)); tour chrome → tour ([`TourLayer.tsx`](../packages/in-app-tour/src/TourLayer.tsx)); hint dots and the help popover stay in dmvd ([`HelpLayer.tsx`](../apps/dmvd/src/help/HelpLayer.tsx)) |
| `HelpProvider.tsx` | 694 | anchor resolution → anchor (`resolveAnchor`, a plain function); tour state + the host callbacks (`onPushChange`, `onPopChange`, `onJumpChanges`, `onTourStart`, `onTourEnd`) → tour ([`TourProvider.tsx`](../packages/in-app-tour/src/TourProvider.tsx)); help mode stays in dmvd ([`HelpProvider.tsx`](../apps/dmvd/src/help/HelpProvider.tsx)) |
| `helpContext.ts` | 182 | one context per package: `ProseProvider`/`useProse`, `TourContext`/`useTour`, and dmvd's help-mode [`helpContext.ts`](../apps/dmvd/src/help/helpContext.ts) |
| `help.css` | 1061 | [`prose.css`](../packages/in-app-markdown/src/prose.css), [`anchor.css`](../packages/in-app-anchor/src/anchor.css), [`tour.css`](../packages/in-app-tour/src/tour.css); dmvd keeps hint dots ([`help.css`](../apps/dmvd/src/help/help.css)) and `.help-inline-relation` ([`helpTheme.css`](../apps/dmvd/src/explore/helpTheme.css)) |
| `FORMAT.md` | 1339 | one spec per package, generic, with neutral examples: [markdown](../packages/in-app-markdown/FORMAT.md), [anchor](../packages/in-app-anchor/FORMAT.md), [tour](../packages/in-app-tour/FORMAT.md). dmvd's resolver kinds, widgets, colours, anchor kinds and URL params went to its authoring reference, [`AUTHORING.md`](../apps/dmvd/src/explore/AUTHORING.md), beside its content file. What a vs-hub one contains: decide when its first tour is written. |
| `HelpMarkdown.tsx`, `markdownParts.tsx`, `styleDirectives.ts`, `linkTarget.ts` | ~410 | markdown, whole; `HelpMarkdown` is now [`<Prose>`](../packages/in-app-markdown/src/Prose.tsx) |
| `mountPoints.ts`, `useDragged.ts` | ~200 | anchor, whole ([`mountPoints.ts`](../packages/in-app-anchor/src/mountPoints.ts), [`useDragged.ts`](../packages/in-app-anchor/src/useDragged.ts)); `useDragged` is **exported** (dmvd's legend frame uses it) |
| `TourMap.tsx` | 291 | tour, whole ([`TourMap.tsx`](../packages/in-app-tour/src/TourMap.tsx)) |

What made this tractable: nothing under `src/help/` imported from dmvd, and
dmvd's content, anchor tags, resolvers and style overrides all live in
`src/explore/`.

**Order of work.** Because dmvd is absorbed into the monorepo, the split
happens there with dmvd's app and tests to check against:

1. Create the monorepo; absorb dmvd and vs-hub (§4). *Done 2026-09-29.*
2. Carve `apps/dmvd/src/help/` into `packages/in-app-{markdown,anchor,tour}`;
   dmvd imports them by package name. dmvd's tests and build stay green at each
   step. Stages and design: §3.1. *Done 2026-09-30.*
3. vs-hub adopts `in-app-tour`, and its first tour gets written.
4. `in-app-help` later (§6).

### 3.1 Design of the split

Worked out by Claude on 2026-09-30, while Siggie had said to run unattended,
after reading all of `src/help/`, its dmvd call sites and its tests, and
**implemented the same day, also unattended** (all four stages). **Siggie has not
reviewed the design or the code**, apart from the content-file decision it
builds on (§2). Each stage is its own commit, so any of it can be revisited
without unpicking the rest. Where the build differs from the design below,
see "As built" at the end of this section.

#### What goes where

**markdown** (`packages/in-app-markdown`)

- Whole files: `styleDirectives.ts`, `linkTarget.ts`, `markdownParts.tsx`
  (the component table, `widgetImg`, `urlTransform`, `remarkPluginsFor`).
- From `parseHelpContent.ts`: `TextResolver`, `fillPlaceholders`,
  `placeholdersIn`.
- `WidgetRenderer` (now in `helpContext.ts`) and `ColorMap`.
- `<HelpMarkdown>` becomes **`<Prose>`**. The package is no longer "help", and
  `Markdown` would clash with react-markdown's default import in callers.
- **The generic content-document parser** (§2): `parseDocument(markdown, { skipSections })` returns
  sections with their body lines, and entries with `id`, file `order` and raw
  `lines`. The field readers move with it: `fieldOf` (bold-optional,
  case-insensitive, `~~parked~~`), `readField`, `readBlockField`,
  `readBulletList`, `isMarginField`, and an `unknownFields` check. dmvd's
  `TODO` section name becomes a host option rather than a constant.

**anchor** (`packages/in-app-anchor`)

- Whole files: `mountPoints.ts`, `useDragged.ts` (still exported; dmvd's
  legend frame uses it).
- From `parseHelpContent.ts`: the anchor type (renamed `Anchor`),
  `parseAnchor`, `parseSpotlight`, and the placement types and parsers
  (`Highlight`, `PopoverSide`, `Offset`, `parseWidth`, `parseHighlight`,
  `parsePosition`, `parseOffset`).
- `resolveAnchor` becomes a plain function. It is a `querySelectorAll` on
  `data-help-id`, and never needed to be on a context.
- From `HelpLayer.tsx`: an **`<AnchoredPopover>`** component, driven by props.
  It owns anchor tagging with its `MutationObserver`, the scroll-into-view,
  spotlight tagging and rings, the `data-help-scrim` attribute, mounting in a
  registered mount point, the wait-for-anchor delay, and the
  placement style (`popoverPosition`, `offsetStyle`, `autoWidth`). It takes
  `centerOn` as a prop and measures the region itself.
- **`Once:` handling** (`stripAlerts`, the dismiss-once storage, the checkbox
  alert) goes here. Any popover body can carry a once-alert, and the width
  has to be computed from the text after stripping.

**tour** (`packages/in-app-tour`)

- The entry, beat, meta and position types; `DEFAULT_TOUR`, `tourNames`,
  `tourSlug`, `tourBySlug`, `tourSteps`, `tourPositions`, `positionOfStep`,
  `stepAddressOf`; `extractBeats`.
- `parseTourContent(markdown, options)` composes the other packages:
  `parseDocument`, then per entry the markdown field readers, anchor's
  parsers, and its own tour fields.
- **The `Beats:` cut.** Before any reader sees an entry's lines, tour splits
  them at the first `Beats:` header, parked or not, into the entry's own
  field lines and the beats block. Today `extractField` stops at `beats` by
  name. Cutting first means no reader in markdown or anchor has to know that
  beats exist, and the output is identical: beat fields are indented, and a
  block field already ends at the next margin field.
- `<TourProvider>`: the tour state (running tour, position index, the
  overview), the host callbacks, the `?`/Escape/arrow keys during a tour, the
  authoring-aid toggle, and parse-then-fill of the content.
- `<TourLayer>`: renders `<AnchoredPopover>` for the current position, plus the
  tour chrome (tour label, action band, counter, reveal dots, nav buttons,
  address tag) and `navMinWidth`.
- `TourMap.tsx`, whole.
- A small `<EntryExtras>` component for the `Interactions:`, `Shortcut:` and
  `Context:` fields, exported so dmvd's help popover can reuse it.

**Staying in dmvd's `src/help/` until the help package (§6)**

- Help mode, hint dots, and the **single-entry popover the Help menu opens**
  (`showEntry`). That popover is live code: with help mode off, the menu is
  the only way into a help-only entry. It is context help, so it belongs to
  the future help package, not to tour.
- It reads the parsed `content` from the tour context rather than parsing the
  file a second time. That dependency is temporary and dmvd-internal.
- **One behaviour change:** picking a help entry while a tour runs ends the
  tour. Today the two share one `activeId`, which gives a popover with one
  entry's title over another position's body. After the split they would be
  two popovers.

#### Contexts

- **`<ProseProvider textResolvers widgets colors>`**, from markdown, holds the
  enrichments. It also owns the registered-resolvers state and exposes
  `setTextResolvers`, which dmvd needs because its resolvers exist only once
  the model has loaded. **`useProse()` returns empty options** outside a
  provider rather than throwing: without enrichments, markdown still renders.
- **`<TourProvider>` sits inside `<ProseProvider>`** and reads the effective
  resolvers from it to fill the content. So `textResolvers`, `widgets` and
  `colors` leave the tour provider's props.
- anchor has no context: `<AnchoredPopover>` is all props.
- dmvd's tree becomes `ProseProvider > TourProvider > HelpProvider (dmvd) >
  app, TourLayer, HelpLayer (dmvd)`.

#### CSS

dmvd's old `help.css` split into one stylesheet per package, each imported by
that package's components:

| file | rules |
|---|---|
| markdown | `.help-prose` output styles (headings, paragraphs, lists, code, links), the alert (`.help-popover-alert*`), `.help-inline-widget`, `.help-styled` |
| anchor | the `anchor-name` rules, spotlight rings and scrim, the popover shell and its `@position-try` fallbacks, the title, body scroll, popover links, the `Once:` checkbox, `.help-beat-past` |
| tour | the inline beat title and tour label, action band, nav row, reveal dots, address tag, the map, `.help-popover-interactions`/`-shortcut`/`-context` |
| dmvd `src/help/` | hint dots, `body.help-mode` |
| dmvd `explore/` | `.help-inline-relation`, which styles a dmvd resolver's output |

- The popover body gets the `help-prose` class, so the doubled
  `.help-popover-body …, .help-prose …` selectors collapse to one.
- **Order matters** where rules of equal specificity override each other,
  for example `.help-popover-title-inline` over `.help-popover-title`, and
  `.help-popover-alert p` over `.help-prose p`. Import order gives markdown,
  then anchor, then tour, because each package's entry imports its
  dependencies first. dmvd's `helpTheme.css` must still load last.
- The parked dark-mode block splits along the same lines.
- Class names keep their `help-` prefix for now (see Deferred).

#### Workspace mechanics

- Each package's `package.json` `exports` points at its **TypeScript source**
  while in the workspace. Vite and vitest compile linked workspace packages
  from source, and dmvd's `tsc -b` typechecks them through the imports.
  `publishConfig` swaps in a built `dist` (JS plus `.d.ts`) at publish time,
  which is what the vs-hub CHECK in §5 needs once it consumes a published
  version.
- `react`/`react-dom` are `peerDependencies`, and also `devDependencies` so a
  package typechecks on its own. The lockfile has one React, 19.3.0, so pnpm
  gives every importer the same copy.
- Each package gets a `typecheck` script with its own `tsconfig.json`, at
  least as strict as dmvd's (`noUnusedLocals`, `verbatimModuleSyntax`,
  `erasableSyntaxOnly`), since dmvd's typecheck compiles the package source
  under dmvd's options anyway.
- **One `pnpm install`** after all three package skeletons and dmvd's
  `workspace:*` dependencies exist, rather than one per stage.
- **dmvd's tests stay in dmvd**, with imports updated. They are the evidence
  that each stage changed nothing. Moving the pure-package tests (style
  directives, link targets, placeholders, the parser) into the packages is
  deferred.

#### Stages

Each stage is committed with dmvd's `typecheck`, `build` and `vitest run`
green, run through nx.

1. **markdown.** Includes `<ProseProvider>`, dmvd's switch to it, and dmvd's
   `parseHelpContent` using the package's document parser and the `Beats:`
   cut.
2. **anchor.** Includes `<AnchoredPopover>` with dmvd's `HelpLayer` rendering
   through it.
3. **tour.** `TourProvider`, `TourLayer` and `TourMap` move; what is left in
   dmvd's `src/help/` is the help-mode remainder described above.
4. **FORMAT.md** split into one generic spec per package plus a dmvd authoring
   reference (the §3 table's row).

#### Deferred

- Renaming `help-*` classes and `data-help-*` attributes to package-neutral
  names. Wanted before publishing; it touches dmvd's theme, its e2e specs and
  its tests.
- A real build (`dist`, `.d.ts`, the CSS copied) and publishing.
- Moving tests into the packages.
- Linting the packages: they have no ESLint config yet (dmvd's lints only
  `apps/dmvd`).

#### As built

Differences from the design above, each with its reason:

- **`?` belongs to the tour**, not help. `TourProvider` handles it (open or
  close the tours overview; end a running tour), with `isInputFocused`
  inlined there, because what `?` does today is tour behaviour. §6 step 2
  decides whether help mode takes it back.
- **`.help-beat-past` is anchor's**, not tour's: `<AnchoredPopover>` renders
  the body blocks and dims all but the last. The tour only decides whether
  there are several.
- **The popover body got `help-prose` in stage 1**, not stage 2: moving the
  markdown CSS without it would have left popover-only selectors in the
  markdown package.
- **The popover body renders through `<Prose>`**, which also re-applies
  `{{target:…}}` in a host with no resolvers (the old fill pass skipped
  content entirely without resolvers).
- **`TourProvider` takes `skipSections`** (default `['Format']`; dmvd passes
  `['Format', 'TODO']` from its `parseHelpContent.ts` wrapper) and
  **`addressesStorageKey`** (dmvd passes its old key, so a saved toggle
  survives).
- **`HelpApi` lost `resolveAnchor` and `centerRect`**; `TourApi` carries
  `centerOn` and each popover measures the region itself.
- **dmvd's authoring reference is `src/explore/AUTHORING.md`**, beside
  `help-content.md`, not in `src/help/` (which is on its way to becoming the
  help package). It keeps dmvd's tables and testing notes, largely verbatim
  from the old FORMAT.md, and links to the three package specs for the rest.
- **Packages are `"private": true`** as a guard against an accidental
  publish, and export `./package.json`, which dmvd's source-reading tests use
  to find package files by name ([`packageSource.ts`](../apps/dmvd/src/test/helpers/packageSource.ts)).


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
| **anchor kinds** | anchor | Content says `Anchor: kind:arg` (e.g. `entity-row:Specimen`). The package matches that string against a `data-help-id` the host wrote on the element, and never interprets it. The host decides what each kind means by choosing which elements to tag. So a checkbox inside a row gets its **own** tag rather than being found as "the input inside the row" — the latter would put knowledge of rows into the package. |
| **text resolvers, widgets, colors** | markdown | `{{kind:arg}}`, `widget:name:arg` and color names are all looked up in tables the host passes in. |
| **`onPushChange` / `onPopChange` / `onJumpChanges` / `onTourStart` / `onTourEnd`** | tour | The tour hands the host each position's `Change:` query to push, asks it to pop one when going back, hands it a whole run for a jump, and says when a tour starts and ends. It counts frames and never interprets a query, so it never learns what a selection is. dmvd composes them against the URL. |
| **`centerOn`** | anchor | Where a popover with no anchor is centred. dmvd passes nothing (viewport-centred). |
| **`--help-font-size`** | anchor | Everything is sized in `em` off this one CSS custom property; a host overrides it. dmvd's override is [`helpTheme.css`](../apps/dmvd/src/explore/helpTheme.css). |

> **vs-hub, checked 2026-09-30** (Claude, not yet reviewed): it already uses
> React 19 and react-markdown 10, which matches. It is plain JSX, so once split
> out it needs the packages as compiled JS plus `.d.ts`; inside the monorepo
> its Vite compiles the packages' TypeScript source like dmvd's does.
>
> **Its app state is only partly in the URL**, which decides how much work the
> push/pop callbacks are there. The page is the react-router path
> (`/cset-comparison`, `/OMOPConceptSets`, …, in `App.jsx`); the selected
> concept sets, `codeset_ids`, are a query param (`useSearchParamsState` in
> `state/StorageProvider.jsx`); but `cids` (added concepts), `graphOptions`
> and `newCset` are in **sessionStorage** (`state/AppState.jsx`). So a
> `Change:` query can select concept sets and pick a page, but a step that
> sets a graph option has no URL vocabulary to be written in until vs-hub
> gives it one, or its callbacks interpret params that map onto those
> reducers.
>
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

`isInputFocused` (4 lines, now in
[`TourProvider.tsx`](../packages/in-app-tour/src/TourProvider.tsx)) exists only
for the `?` shortcut, and moves with whichever package owns `?`.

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
