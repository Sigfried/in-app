# TASKS

Open work for the monorepo. The plan is [docs/PLAN.md](docs/PLAN.md); the
reasoning behind what was done is in [WORKLOG.md](WORKLOG.md).

## Start here

**The second pass on the package split, [PLAN §3.2](docs/PLAN.md#32-second-pass--decided-2026-10-07-not-started).**
Decided by Siggie on 2026-10-07, not started. Five steps, one commit each, in
this order:

| Tag | Task |
|---|---|
| `exclusive` | **Done.** Help and tour never open together, **blocked rather than handed off**, enforced by the app. Delete dmvd's hand-off code (`HelpProvider`'s `endTour()` calls and tour-started effect, `HelpLayer`'s `!inTour` guard and its test). In dmvd, disable the tour entry points while a help popover is open, and the Help menu and help-mode toggle while a tour runs. |
| `entry-points` | **Done.** Move the `?` key (and `isInputFocused`) out of `TourProvider` to the app; the app opens `TourMap`. Escape/arrows during a tour stay in the package. |
| `target-attr` | The app names the target attribute (`targetAttr`); the anchor package builds the selector and watches that attribute in its `MutationObserver`. dmvd keeps `data-help-id`. |
| `side-hint` | The app supplies the preferred-side hint the anchor package now reads from dmvd's `data-graph-direction`. |
| `ia-rename` | Rename the rest to the `ia-` prefix; dmvd's own help names stay. Full scope in PLAN §3.2 step 5. Siggie reruns e2e afterwards (`cd apps/dmvd && pnpm exec playwright test`; the sandbox can't). |

Each step: typecheck, dmvd vitest and build through nx, then eyeball items
for Siggie.

## Siggie's

- **Mine dmvd's help-only entries into tours, then turn help off.** Siggie
  kept dmvd's help to check whether its entries carry anything the tours
  don't. With help gone, dmvd has one popover and the help-on-tour
  dependency disappears from dmvd.
- **Package `license` field:** GPL-3.0-only or -or-later.

## Next in the plan

- **vs-hub adopts `in-app-tour`** (PLAN §3 step 4) and its first tour gets
  written. Do §3.2 first, so vs-hub is not built against names and entry
  points that are about to change. Blocker to discuss first: much of vs-hub's
  state is in sessionStorage, not the URL (PLAN §5).
- **Deferred** (PLAN §3.2): a real build and publishing; move pure tests into
  the packages; give the packages an ESLint config. Before the first publish,
  reconsider handing popover rendering to the app.
- **`in-app-help`** later (PLAN §6). It must not depend on the tour package,
  and must pass Siggie's "shared + help is shorter than before" test.
- **`Once:` is unused by dmvd** (no `Once:` line in
  [help-content.md](apps/dmvd/src/explore/help-content.md)); the feature is in
  [once.tsx](packages/in-app-anchor/src/once.tsx), unit-tested. Keep it for
  other hosts or drop it. Low priority (Siggie).
