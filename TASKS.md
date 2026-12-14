# TASKS

Open work for the monorepo. The plan is [docs/PLAN.md](docs/PLAN.md); the
reasoning behind what was done is in [WORKLOG.md](WORKLOG.md).

## dmvd tour layout

- Check [A first look](apps/dmvd/src/explore/help-content.md#a-first-look) at
  narrow widths. Diagram anchors shrink prose with zoom. At 1280 × 720,
  advancing between explanations anchored to Visit can shift the diagram
  vertically by 93 px. Review centering and text scaling together.

## Start here

**Remind Siggie of the queue:**

1. **dmvd: finish the Corey items** in
   [help-content.md](apps/dmvd/src/explore/help-content.md). Corey's review of
   *Using the Explorer*: unclear audience (novice jargon vs. the
   researcher-level "why"), developer voice. Siggie's rewrite (`8d7911a`) is
   deployed. Still open: the Participant beat (`relation-bar-step`) says "we
   had to" and should carry the why from the next beat; the footnote pointing
   to other tours is 0.7em and easy to miss; nothing explains abstract
   entities with `*_concept` slots; "values list" vs "value set", "patient"
   vs "participant". Underneath: Siggie hasn't decided who the tour is for.
2. **vs-hub tour rows** (`vh-*`, below), and `vh-our-expansion`.
3. The rest of *Siggie's* and *Next in the plan*, below.

**vs-hub: Siggie's review of the first tour (2026-10-07), and UI items
(2026-10-12).** The `vh-*` rows are from Siggie's screenshots of the tour in
the dev server. Symptoms as reported; causes not yet measured — probe before
diagnosing. The tour was rewritten on 2026-12-01 around the home page's four
myocardial infarction sets
([tour-content.md](apps/vs-hub/frontend/src/tour/tour-content.md)), so step
numbers in the older rows no longer match.

| Tag                        | Item                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `vh-live-formatting`       | Siggie (2026-11-20): on the live site the tour "has all sorts of formatting problems". Not yet described. Start with screenshots and a dev-vs-live comparison (live-only points to the prod build: CSS order, `/vs-hub/` asset paths). |
| `vh-first-occurrence`      | Siggie unhid *All but first occurrence* in Stats and options; the tour should cover that feature (a concept appearing under several parents).                                                                                                                                                                                                                                                                                                                                                                                                       |
| `vh-where-else`            | VS-Hub does have a way to see where else a concept appears (useful for "where did this checked concept with no parent come from"), but you reach it by clicking a non-obvious spot on the concept row (the row-info panel, `showRowInfo` in [CsetComparisonPage.jsx](apps/vs-hub/frontend/src/components/CsetComparisonPage.jsx)). The Legend now mentions it ("Click a concept's row…"). Cover it in the tour; maybe make it easier to find.  ![screenshot](<docs/img/Pasted image 20261008100310.png>)                                            |
| `vh-one-tour`              | **Open question (Siggie):** a separate tour for authoring, or one tour? One tour keeps the interface simpler. Or allow multiple tours but require each to have its own link/button. With one tour, the navbar button says *Tour*, the overview is that tour's outline, and its title or Enter starts it. |
| `vh-nan-new-cset`          | **Bug** (Siggie, 2026-12-01): after building a new concept set with many rules, the comparison page throws `Binder Error: Referenced column "NaN" not found` from a DuckDB query whose concept id list ends in `NaN` (stack: `fetchGraphData` in [CsetComparisonPage.jsx](apps/vs-hub/frontend/src/components/CsetComparisonPage.jsx) → `DuckDbDataGetter` → `queries.js`). It persists until sessionStorage is cleared. Unverified guess: `fetchGraphData` `parseInt`s the keys of `newCset.definitions`, so a non-numeric key gives `NaN`, and the new set is kept in sessionStorage. Probe the stored `newCset` before fixing; also make the query drop non-numeric ids, and show an error the user can recover from (a way to discard the new set). |
| `vh-drag-popover`          | Siggie (2026-12-02): make tour popovers draggable in vs-hub. dmvd dropped `useDragged` (2026-10-07) because its popover is `position: absolute` in a zoomed canvas whose drag-to-pan takes the pointer; vs-hub's is `position: fixed` at body level, which `useDragged` suits. Needs a drag handle (the title) and the position reset at each step. Under an hour, by guess. |
| `overlapping-spotlights`   | <img src="docs/img/Pasted%20image%2020261012111717.png" width="300"><br>Could we change spotlighting to work purely by css on tagged elements instead of using an overlay? we would dim some ancestor element and then override that for highlighted elements, along with giving them a temporary border (like with `outline` or `box-shadow` so as not to mess up other elements' placement)<br><br>**Claude (2026-10-12):** an ancestor's `opacity`/`filter` can't be undone by a child, so: tag the *siblings* along each spotlit element's path to the root with `data-ia-dim` and fade those; keep the anchored ring divs (an `outline` gets clipped by scroll containers). Estimate ½–1 day; risk is vs-hub re-mounting rows mid-step (may need a `MutationObserver`). Siggie's Claude Design conversation "Dimming ancestors while brightening element" not yet read (no access; needs a share link or paste).                                                                                                                                                                                  |
| `new-cset-details-trigger` | Have the new concept set details shown by clicking the column header like with the other columns. and merge the two buttons (NEW CONCEPT SET and SHOW INSTRUCTIONS...) into a single, better organized details box                                                                                                                                                                                                                                                                                                                                  |
| `remove-graph-button`      | Only appears in dev but remove it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `vh-stats-panel`           | Stats and options panel: clearer and prettier (Siggie: "always been ugly and clunkily designed"). Candidate: expand to a chosen depth, with row counts per depth that follow the hide options (like the ICD-11 explorer's level counts). See WORKLOG 2026-12-02 round 5. |
| `vh-virtualize`            | Virtualize the comparison table (react-data-table-component draws every row; ~54k rows crash the browser). A day or two. |
| `organize-menu-links`      | Consider removing button line and consolidating items into menu above.<br>(a) perhaps move indent toggle to the Concept name column header; (b) on left part of menu bar keep only the app name and version, load sets, analyze/author. on the right show icons (copy link, download csv; possibly (i) for legend; (?) for help/about; maybe something like <img src="docs/img/Pasted%20image%2020261012112531.png" width="39"> or <img src="docs/img/Pasted%20image%2020261012112613.png" width="30"> for the main tour?); other stuff in dropdown menu |
| `vh-our-expansion`         | Siggie (2026-11-19): offer a column showing a set expanded by VS-Hub's rules and current vocab, beside its recorded expansion, plus stats on how they differ. 345 of 850 expanded sets differ by more than 5 concepts (WORKLOG 2026-11-19). The browser has the full `concept_graph` in DuckDB, so the expansion can be a recursive query there; the hard part is rows: expected concepts not in any loaded set aren't rows yet ([VSAC] Cancer (v5) would add ~59k). Also check whether the authoring column under-expands for the same reason: `expandCset` uses `getDescendants` on the loaded graph only (from reading the code, untested). |
| `vh-vsac-link`             | Siggie (2026-12-03): on the concept set card, make a [VSAC] set's OID in Provenance a link to its VSAC page, `https://vsac.nlm.nih.gov/valueset/<OID>/expansion/Latest`. Provenance is set at `display_props["Provenance"]` in [ConceptSetCard.jsx](apps/vs-hub/frontend/src/components/ConceptSetCard.jsx) (~line 125) and rendered as plain text. Two provenance formats occur; `OID[^0-9]{0,6}(2\.16\.840[0-9.]+)` extracts both, and a container can carry two OIDs ("[VSAC] Acute Myocardial Infarction (AMI)" has `…666.5.3011` and `…666.5.3024`). The link goes to Latest, so every [VSAC] set gets the same caveat beside it (Siggie, 2026-12-03): N3C imported these sets in 2022 (all between January and September; the date is the provenance's `Accessed`), the imported version may no longer exist on VSAC, and VS-Hub's copy may differ from it because codes were translated to OMOP concepts. Once `vh-vsac-expansion` records a match, the caveat can name it. |
| `vh-vsac-expansion`        | Siggie (2026-12-03): record which VSAC expansion each [VSAC] version matches, since every provenance says "Latest" plus an access date. Approach, from hub's `projects/concept-paper/vsac-oids.md` (with `check_vsac_oids.py` beside it): fetch expansions from SVS (`RetrieveMultipleValueSets?id=<OID>&effectiveDate=YYYYMMDD`, basic auth `apikey:<UMLS key>`) and compare codes with the version's definition items. Limits: `effectiveDate` returns only eCQM releases, not working versions; VSAC keeps nothing older than its oldest archived release; and an import can predate every archived version (the AHA "Myocardial Infarction" set, 673422393, matches no archived expansion exactly). So record the closest expansion with its code differences, and "predates archive" where none matches. Large expansions sometimes come back truncated; retry with a pause. |
| `publish-quickly`          | Can we publish the vs-hub changes and tour and keep working on them here?<br><br>**Option A is set up (2026-10-12):** `pnpm run deploy:app vs-hub` at the root (see [CLAUDE.md](CLAUDE.md)). First live on 2026-11-20 (tour plus the 2026-11-19 cell changes). Remaining tour work is in the `vh-*` rows above. |

## Siggie's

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
