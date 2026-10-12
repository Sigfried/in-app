# TASKS

Open work for the monorepo. The plan is [docs/PLAN.md](docs/PLAN.md); the
reasoning behind what was done is in [WORKLOG.md](WORKLOG.md).

## Start here

**vs-hub: Siggie's review of the first tour (2026-10-07), and UI items
(2026-10-12).** The `vh-*` rows are from Siggie's screenshots of the tour in
the dev server; not started, though the Legend has been reworked ahead of
`vh-legend-text`. Symptoms as reported;
causes not yet measured — probe before diagnosing. The tour text is
Claude's draft, [tour-content.md](apps/vs-hub/frontend/src/tour/tour-content.md);
its counts (43 concepts per set, 18 shared) are from `cset_members_items`
membership.

| Tag                        | Item                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vh-related-pos`           | Step 4 (*Related concept sets*): "little positioning issue". In the screenshot the popover sits over the right end of the related-sets table, inside its ring, covering the Patients/Records columns. ![screenshot](<docs/img/Pasted image 20261007180939.png>)                                                                                                                                                                                                                                                                                     |
| `vh-card-dimmed`           | Step 5 (*What the author says*): the popover itself looks dimmed — greyed like the page behind the scrim — instead of standing above it. ![screenshot](<docs/img/Pasted image 20261008094441.png>)                                                                                                                                                                                                                                                                                                                                                  |
| `vh-click-to-compare`      | Need a step showing WHERE to click to get to the comparison (the *Analyze and author* navbar item), before the tour opens it.                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `vh-legend-text`           | Step 6 beat 1 misreads the cell ("orange cell marked D is a definition concept": orange means definition *and* expansion, D is includeDescendants). Rewrite it to walk the reader through the Legend, which now explains color, ✓ and flags in that order. ![screenshot](<docs/img/Pasted image 20261008095126.png>)                                                                                                                                                                                                                                |
| `vh-first-occurrence`      | Siggie unhid *All but first occurrence* in Stats and options; the tour should cover that feature (a concept appearing under several parents).                                                                                                                                                                                                                                                                                                                                                                                                       |
| `vh-where-else`            | VS-Hub does have a way to see where else a concept appears (useful for "where did this checked concept with no parent come from"), but you reach it by clicking a non-obvious spot on the concept row (the row-info panel, `showRowInfo` in [CsetComparisonPage.jsx](apps/vs-hub/frontend/src/components/CsetComparisonPage.jsx)). The Legend now mentions it ("Click a concept's row…"). Cover it in the tour; maybe make it easier to find.  ![screenshot](<docs/img/Pasted image 20261008100310.png>)                                            |
| `vh-drc`                   | Step 8: spell out DRC (descendant record count).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `vh-one-tour`              | **Open question (Siggie):** a separate tour for authoring, or one tour? One tour keeps the interface simpler. Maybe the first step should briefly describe the tour controls (next/back, ⊞ outline, Esc).<br><br>Or allow multiple tours but require each to have its own link/button                                                                                                                                                                                                                                                              |
| `overlapping-spotlights`   | <img src="docs/img/Pasted%20image%2020261012111717.png" width="300"><br>Could we change spotlighting to work purely by css on tagged elements instead of using an overlay? we would dim some ancestor element and then override that for highlighted elements, along with giving them a temporary border (like with `outline` or `box-shadow` so as not to mess up other elements' placement)<br><br>**Claude (2026-10-12):** would also fix `vh-card-dimmed` (the 9999px ring scrim sits over the popover; see [anchor.css](packages/in-app-anchor/src/anchor.css)). An ancestor's `opacity`/`filter` can't be undone by a child, so: tag the *siblings* along each spotlit element's path to the root with `data-ia-dim` and fade those; keep the anchored ring divs (an `outline` gets clipped by scroll containers). Estimate ½–1 day; risk is vs-hub re-mounting rows mid-step (may need a `MutationObserver`). Siggie's Claude Design conversation "Dimming ancestors while brightening element" not yet read (no access; needs a share link or paste).                                                                                                                                                                                  |
| `new-cset-details-trigger` | Have the new concept set details shown by clicking the column header like with the other columns. and merge the two buttons (NEW CONCEPT SET and SHOW INSTRUCTIONS...) into a single, better organized details box                                                                                                                                                                                                                                                                                                                                  |
| `remove-graph-button`      | Only appears in dev but remove it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `organize-menu-links`      | Consider removing button line and consolidating items into menu above.<br>(a) perhaps move indent toggle to the Concept name column header; (b) on left part of menu bar keep only the app name and version (which should likely have been updated long ago), load sets, analyze/author. on the right show icons (copy link, download csv; possibly (i) for legend; (?) for help/about; maybe something like <img src="docs/img/Pasted%20image%2020261012112531.png" width="39"> or <img src="docs/img/Pasted%20image%2020261012112613.png" width="30"> for the main tour?); other stuff in dropdown menu |
| `publish-quickly`          | How quickly can we get to a point of having a decent tour and being able to publish? And can we publish the vs-hub changes and tour and then continue working on them here?<br><br>**Claude (2026-10-12):** (A) build here and push `dist/` to vs-hub's `gh-pages` branch, as dmvd deploys: ~1 hr, $0, same URL; Siggie switches vs-hub's Pages source to the branch and relaxes the frozen-site rule. (B) Netlify/Cloudflare on the in-app repo: ~2 hrs, $0, new URL (Cloudflare's 25 MiB file cap vs 24.1 MiB `cset_members_items`). (C) publish the packages to npm and split out: 1–3 days. Recommended A now, C later. The build copies `data/public/.claude/` into `dist/data/`; exclude it. A first-publish tour (`vh-drc`, `vh-legend-text`, `vh-click-to-compare`, `vh-related-pos`, `vh-card-dimmed`) ≈ 1 day plus review.                                                                                                                                                                                                                                                                                                                                                                         |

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
