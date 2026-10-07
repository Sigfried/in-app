# TASKS

Open work for the monorepo. The plan is [docs/PLAN.md](docs/PLAN.md); the
reasoning behind what was done is in [WORKLOG.md](WORKLOG.md).

## Start here

The package split (PLAN §3.1, all four stages) was done unattended on
2026-09-30 and has not been reviewed by Siggie. Siggie eyeballed the result in
dmvd's dev server on 2026-10-07: text styling, tour chrome, rings and dimming,
`?`/Escape and the legend prose all look right. What that left open:

| Tag | Task |
|---|---|
| `popover-drag` | **Dragging the popover is broken.** Siggie, 2026-10-07: *"dragging has never worked right and definitely doesn't now"*. Not diagnosed. Ask what goes wrong (jumps? wrong direction? doesn't move?), then measure with a probe before guessing. The drag code moved unchanged into [useDragged.ts](packages/in-app-anchor/src/useDragged.ts) and its use is in [AnchoredPopover.tsx](packages/in-app-anchor/src/AnchoredPopover.tsx). dmvd's [BACKLOG.md](apps/dmvd/docs/BACKLOG.md) overlay table still claims the step popover is draggable — that row is wrong. |
| `once-unused` | **dmvd's content no longer uses `Once:`** (no `Once:` line in [help-content.md](apps/dmvd/src/explore/help-content.md)). The feature lives in [once.tsx](packages/in-app-anchor/src/once.tsx) and is unit-tested. Siggie to decide: keep it in the anchor package for other hosts, or drop it. |
| `tour-help-exclusive` | **Unverified by eye:** a tour and a Help-menu popover are now never open together. Check: open an entry from the Help menu, then start a tour from Guided tours — the help popover should vanish and the tour appear. Then, during a tour, pick a Help-menu entry — the tour should end and the help popover appear. |
| `e2e` | Run dmvd's Playwright suite (`cd apps/dmvd && pnpm exec playwright test`); the sandbox can't. Skip if already done since 2026-09-30. |
| `review-split` | Review PLAN §3.1 "As built" and decide: `?` key owned by tour or help; the anchor package reading dmvd's `data-graph-direction` attribute (rename to a neutral name?); package `license` field (GPL-3.0-only or -or-later). |
| `plan-cleanup` | Cleanup pass on [docs/PLAN.md](docs/PLAN.md) §3: §3.1 is now part design, part as-built record, and should state current state. |

## Next in the plan

- **vs-hub adopts `in-app-tour`** (PLAN §3 step 3) and its first tour gets
  written. Blocker to discuss first: much of vs-hub's state is in
  sessionStorage, not the URL (PLAN §5).
- **Deferred from the split** (PLAN §3.1): rename `help-*` classes and
  `data-help-*` attributes; a real build and publishing; move pure tests into
  the packages; give the packages an ESLint config.
- **`in-app-help`** later (PLAN §6).
