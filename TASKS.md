# TASKS

Open work for the monorepo. The plan is [docs/PLAN.md](docs/PLAN.md); the
reasoning behind what was done is in [WORKLOG.md](WORKLOG.md).

## Start here

**vs-hub adopts `in-app-tour`, and its first tour gets written** (PLAN §3
step 4). Siggie's calls, 2026-10-07: state that is not in vs-hub's URL is
reached through its tour callbacks, which map `Change:` params onto vs-hub's
reducers and restore what they overwrote (PLAN §5); the first tour uses
concept sets from the **N3C Recommended** bundle. Siggie runs vs-hub's dev
server (`cd apps/vs-hub/frontend && pnpm dev`, http://localhost:3000/vs-hub/).

## Siggie's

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
- **`in-app-help`** later (PLAN §6). It must not depend on the tour package,
  and must pass Siggie's "shared + help is shorter than before" test.
- **`Once:` is unused by dmvd** (no `Once:` line in
  [help-content.md](apps/dmvd/src/explore/help-content.md)); the feature is in
  [once.tsx](packages/in-app-anchor/src/once.tsx), unit-tested. Keep it for
  other hosts or drop it. Low priority (Siggie).
