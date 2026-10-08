# TASKS

Open work for the monorepo. The plan is [docs/PLAN.md](docs/PLAN.md); the
reasoning behind what was done is in [WORKLOG.md](WORKLOG.md).

## Start here

**Siggie's review of vs-hub's first tour (2026-10-07), not started.** From
Siggie's screenshots of the tour in the dev server. Symptoms as reported;
causes not yet measured — probe before diagnosing.

| Tag                   | Item                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vh-related-pos`      | Step 4 (*Related concept sets*): "little positioning issue". In the screenshot the popover sits over the right end of the related-sets table, inside its ring, covering the Patients/Records columns. ![screenshot](<docs/img/Pasted image 20261007180939.png>)                                                                                                                                                                                                |
| `vh-card-dimmed`      | Step 5 (*What the author says*): the popover itself looks dimmed — greyed like the page behind the scrim — instead of standing above it. ![screenshot](<docs/img/Pasted image 20261008094441.png>)                                                                                                                                                                                                                                                             |
| `vh-click-to-compare` | Need a step showing WHERE to click to get to the comparison (the *Analyze and author* navbar item), before the tour opens it.                                                                                                                                                                                                                                                                                                                                  |
| `vh-legend-text`      | Step 6 beat 1 is wrong: "orange cell marked D is a definition concept" does not match the Legend. Open the Legend and describe its symbols and colors in narrative: grey ✓ in expansion only; orange ✓ in definition and expansion; pink in definition not expansion; blank not in the set; flags ✓D includeDescendants, ✓M includeMapped, X isExcluded. ![screenshot](<docs/img/Pasted image 20261008095126.png>)Actually, the legend itself needs some work. |
| `vh-first-occurrence` | Siggie unhid *All but first occurrence* in Stats and options; the tour should cover that feature (a concept appearing under several parents).                                                                                                                                                                                                                                                                                                                  |
| `vh-where-else`       | VS-Hub does have a way to see where else a concept appears (useful for "where did this checked concept with no parent come from"), but you reach it by clicking a non-obvious spot on the concept row (the row-info panel, `showRowInfo` in CsetComparisonPage). Cover it in the tour; maybe make it easier to find.  ![screenshot](<docs/img/Pasted image 20261008100310.png>)                                                                                |
| `vh-drc`              | Step 8: spell out DRC (descendant record count).                                                                                                                                                                                                                                                                                                                                                                                                               |
| `vh-one-tour`         | **Open question (Siggie):** a separate tour for authoring, or one tour? One tour keeps the interface simpler. Maybe the first step should briefly describe the tour controls (next/back, ⊞ outline, Esc).                                                                                                                                                                                                                                                      |

## Siggie's

- **Try vs-hub's tour and edit its text.** Start the dev server
  (`cd apps/vs-hub/frontend && pnpm dev`), open
  http://localhost:3000/vs-hub/, click **Tours** at the right of the navbar.
  The text is Claude's draft:
  [tour-content.md](apps/vs-hub/frontend/src/tour/tour-content.md). Things
  to check:
  - Each step points at the right thing: the picker, the two tables, the
    Casirivimab card, the column headers, the three concept rows, the
    Records heading, the two *Show* buttons, the two new columns.
  - Step 9 hides zero-record rows; **back** shows them again; if you click
    the Records heading yourself mid-tour, back and exit leave your choice
    alone.
  - Leaving the tour at any step puts back the page and selection you
    started with.
  - The facts in the text: 43 concepts per set, 18 shared (counted from
    `cset_members_items` membership), the Limitations quote, DRC described
    as "a concept and everything under it".

- **Eyeball the second pass (PLAN §3.2) in dmvd.** All five steps are in
  (`ee415b2`..`e4a8562`). Things to check:
  - With a help topic open (Help ▾ → *Closing a box*), `Guided tours` is
    greyed and does not open on hover, and `?` does nothing. Close the
    popover and both work again.
  - During a tour, Help ▾ still opens, but its help topics are greyed (with
    a line saying why); the legend, cases and *Show content ids* still work.
    **This is narrower than TASKS said** ("disable the Help menu"): the
    other items open no help popover, and *Show content ids* is used
    mid-tour. Say if you want the whole menu off.
  - `?` opens and closes the Overview; during a tour it ends the tour.
  - A tour on an LR diagram still puts popovers below boxes.
  - Popover styling unchanged after the `ia-` rename (font size, rings,
    dimming, map, alert box).
- **Run the hermetic e2e**: `cd apps/dmvd && make e2e`. Claude ran the same
  specs through the probe browser against the dev server (6/6).
- **The default anchor kind is still called `help-id`** (`Anchor:` with no
  value, or a bare id, means `help-id:<id>`). It is content syntax rather
  than an attribute, so the rename left it. Rename to something neutral, or
  keep?

- **Mine dmvd's help-only entries into tours, then turn help off.** Siggie
  kept dmvd's help to check whether its entries carry anything the tours
  don't. With help gone, dmvd has one popover and the help-on-tour
  dependency disappears from dmvd.
- **Package `license` field:** GPL-3.0-only or -or-later.

## Next in the plan

- **Deferred** (PLAN §3.2): a real build and publishing; move pure tests into
  the packages; give the packages an ESLint config. Before the first publish,
  reconsider handing popover rendering to the app.
- **vs-hub, possible next** (none decided): a `?tour=` link that opens a
  tour on arrival, as dmvd has; more tours (adding concepts, drafting a new
  version); whether the *Help / About* page's how-to should become tours.
- **`in-app-help`** later (PLAN §6). It must not depend on the tour package,
  and must pass Siggie's "shared + help is shorter than before" test.
- **`Once:` is unused by dmvd** (no `Once:` line in
  [help-content.md](apps/dmvd/src/explore/help-content.md)); the feature is in
  [once.tsx](packages/in-app-anchor/src/once.tsx), unit-tested. Keep it for
  other hosts or drop it. Low priority (Siggie).
