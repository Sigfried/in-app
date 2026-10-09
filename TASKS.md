# TASKS

Open work for the monorepo. The plan is [docs/PLAN.md](docs/PLAN.md); the
reasoning behind what was done is in [WORKLOG.md](WORKLOG.md).

## Start here

**includeMapped (M) first, before going back to the legend and tour.**
Siggie wants more work on it next session; scope not yet discussed. Known
so far:

- The Legend says M means "the expansion also gets non-standard concepts
  that map to this one". That is Claude's memory of OHDSI WebAPI, not a
  source. Checking it needs `github.com` and `raw.githubusercontent.com`
  allowed, or Siggie's word.
- [`expandCset`](apps/vs-hub/frontend/src/components/NewCset.jsx) ignores M
  when expanding a set drafted in vs-hub (it logs "don't know how to handle
  includeMapped"). Expansions of existing sets come precomputed from N3C.

**Siggie's review of vs-hub's first tour (2026-10-07).** Not started, though
the Legend has been reworked ahead of `vh-legend-text`. From
Siggie's screenshots of the tour in the dev server. Symptoms as reported;
causes not yet measured — probe before diagnosing. The tour text is
Claude's draft, [tour-content.md](apps/vs-hub/frontend/src/tour/tour-content.md);
its counts (43 concepts per set, 18 shared) are from `cset_members_items`
membership.

| Tag                   | Item                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vh-related-pos`      | Step 4 (*Related concept sets*): "little positioning issue". In the screenshot the popover sits over the right end of the related-sets table, inside its ring, covering the Patients/Records columns. ![screenshot](<docs/img/Pasted image 20261007180939.png>)                                                                                                                                                                                                |
| `vh-card-dimmed`      | Step 5 (*What the author says*): the popover itself looks dimmed — greyed like the page behind the scrim — instead of standing above it. ![screenshot](<docs/img/Pasted image 20261008094441.png>)                                                                                                                                                                                                                                                             |
| `vh-click-to-compare` | Need a step showing WHERE to click to get to the comparison (the *Analyze and author* navbar item), before the tour opens it.                                                                                                                                                                                                                                                                                                                                  |
| `vh-legend-text`      | Step 6 beat 1 misreads the cell ("orange cell marked D is a definition concept": orange means definition *and* expansion, D is includeDescendants). Rewrite it to walk the reader through the Legend, which now explains color, ✓ and flags in that order. ![screenshot](<docs/img/Pasted image 20261008095126.png>) |
| `vh-first-occurrence` | Siggie unhid *All but first occurrence* in Stats and options; the tour should cover that feature (a concept appearing under several parents).                                                                                                                                                                                                                                                                                                                  |
| `vh-where-else`       | VS-Hub does have a way to see where else a concept appears (useful for "where did this checked concept with no parent come from"), but you reach it by clicking a non-obvious spot on the concept row (the row-info panel, `showRowInfo` in [CsetComparisonPage.jsx](apps/vs-hub/frontend/src/components/CsetComparisonPage.jsx)). The Legend now mentions it ("Click a concept's row…"). Cover it in the tour; maybe make it easier to find.  ![screenshot](<docs/img/Pasted image 20261008100310.png>)                                                                                |
| `vh-drc`              | Step 8: spell out DRC (descendant record count).                                                                                                                                                                                                                                                                                                                                                                                                               |
| `vh-one-tour`         | **Open question (Siggie):** a separate tour for authoring, or one tour? One tour keeps the interface simpler. Maybe the first step should briefly describe the tour controls (next/back, ⊞ outline, Esc).                                                                                                                                                                                                                                                      |

## Siggie's

- **Eyeball the second pass (PLAN §3.2) in dmvd.** All five steps are in
  (`ee415b2`..`e4a8562`). Things to check:
  - With a help topic open (Help ▾ → *Closing a box*), `Guided tours` is
    greyed and does not open on hover, and `?` does nothing. Close the
    popover and both work again.
  - During a tour, Help ▾ still opens, but its help topics are greyed (with
    a line saying why); the legend, cases and *Show content ids* still work,
    since they open no help popover and *Show content ids* is used mid-tour.
    Want the whole menu off instead?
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
