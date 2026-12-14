# WORKLOG

## 2026-09-29 — monorepo created (PLAN §4.8, first session)

- Absorbed both apps with `git subtree add` from the local clones (no
  `--squash`): dmvd at `c92a47b` (1 commit ahead of its origin; that commit is
  the plan seed), vs-hub at `e73055b`. `subtree add` makes its own merge
  commits, so those two went in without a separate ask.
- Siggie's sandbox question: we kept the sandbox on. The only planned steps it
  blocks are `pnpm install` / `pnpm add` (global store + registry), which
  Siggie runs. The outward-facing risks it guards are `npm publish` (a live
  npm token exists) and dmvd's `npm run deploy` (gh-pages).
- Root `engines.node` is `>=24 <25`, not just 24.2.0: `.nvmrc` carries the exact
  pin, and `engines` is there to reject node 26 (41 dmvd test failures).
- §4.1–4.7 of the plan moved to [CLAUDE.md](CLAUDE.md), with the frozen-site
  decision from §1 added there. The plan's §4 now keeps only the decision and
  the remaining setup steps. The plan's links were relative to dmvd's `docs/`
  and were repathed to `../apps/dmvd/...`.
- `apps/dmvd/docs/HELP_PACKAGE_PLAN.md` is now a pointer, not deleted, because
  dmvd's README and TASKS link to it. Its link (`../../../docs/PLAN.md`) will
  break when dmvd is split back out.
- Expected risk for the install/verify step: vs-hub has only ever been installed
  with npm's flat `node_modules`. pnpm is strict, so any import of a package
  vs-hub doesn't declare (a phantom dependency) will fail its build. That
  would need fixing by declaring the dependency in vs-hub's `package.json`,
  per the extractability rules.

## 2026-09-29/30 — install, verify, sandbox permissions

- Verify results: dmvd vitest 821 passed / 3 skipped (no node-26 failures, no
  symlink trap); vs-hub build fine. dmvd typecheck failed on an undeclared
  `unified` (a type import in `markdownParts.tsx`) — the phantom-dependency
  risk above hit dmvd, not vs-hub. Declared as a devDependency, `^11.0.5`,
  the version both lockfiles already resolved.
- Siggie's shell runs pnpm under node 26 even with nvm on 24 (`which -a pnpm`
  shows only nvm's pnpm, whose shebang is `env node`, so node 26 must come
  first on PATH in their interactive shell at the time pnpm runs). Harmless
  for installs; unresolved. Claude's shell gets 24.
- **nx socket.** nx needs a Unix socket under `/tmp/.nx`. I first proposed
  running tasks with `pnpm --filter` to dodge it; Siggie objected ("i don't
  want you doing weird stuff to work around sandbox restrictions") and asked
  for the permission instead. Ran `nx configure-ai-agents --agents claude`
  (Siggie, from their shell), which wrote the sandbox allowances to
  `.claude/settings.json`, ignore lines to `.gitignore`, a third-party plugin
  (`nx@nx-claude-plugins` from `nrwl/nx-ai-agents-config`, for the Nx MCP
  server and `nx-generate` skills), and a block in CLAUDE.md. Kept the
  allowances and ignores; Siggie dropped the plugin, and I removed the CLAUDE.md
  block: it said to ALWAYS scaffold with `nx-generate`, which contradicts the
  §Nx rule against generators adding tsconfig `paths` / `project.json` (the
  rule exists for app extractability).
- **pnpm in the sandbox.** Siggie chose to grant it rather than keep running
  installs. Siggie asked whether that would allow npm publishing: yes as first
  proposed — `~/.npmrc` holds a token and was readable, and a domain allowlist
  doesn't distinguish methods. Fix: `~/.npmrc` under
  `sandbox.credentials.files` with `mode: deny` (the mechanism Siggie's global
  settings already use for `~/.ssh`; my first guess, `filesystem.denyRead`,
  was not their established key), plus `permissions.deny` for publish
  commands as a weak second layer.
- The first grant was `~/Library/pnpm/store` only. A frozen no-change install
  then chose an in-repo `.pnpm-store` and tried to delete `node_modules` to
  reinstall (aborted: no TTY; nothing lost; the empty stray store removed).
  pnpm tests writability of the store's PARENT. Widened to `~/Library/pnpm`
  (which holds only `store/`); `pnpm store path` and a frozen install then
  used `~/Library/pnpm/store/v10`. Pinning `store-dir` in the repo was
  rejected — it would commit a machine path.

## 2026-09-30 — design of the package split (PLAN §3.1)

- Read all of `apps/dmvd/src/help/`, its call sites and the tests, then wrote
  the split's design into [docs/PLAN.md](docs/PLAN.md) §3.1 rather than
  starting code: Siggie asked whether to plan first and implement in a fresh
  session, since this one was long and mostly setup.
- Found the plan wrong about the tour's host callbacks: it named
  `onApplyState`/`onReadState` (the absolute-state model dmvd removed on
  2026-08-27); the code has `onPushChange`/`onPopChange`/`onJumpChanges`/
  `onTourStart`/`onTourEnd`. Fixed in §3's table and §5.
- Judgement calls in §3.1 that were NOT obvious, with the reason:
  - `<Prose>` not `<HelpMarkdown>`/`<Markdown>`: the package isn't "help", and
    `Markdown` clashes with react-markdown's default import at call sites.
  - Cut entry lines at `Beats:` in the tour parser, instead of giving generic
    field readers a stop-at option: keeps markdown and anchor ignorant of
    beats with identical output (beat fields are indented; `extractField`
    today stops at a `beats` field by name, parked or not).
  - Help-mode remainder reads `content` from the tour context rather than
    reparsing: temporary, dmvd-internal, avoids a second fill pass.
  - `Once:` in anchor, not markdown or tour: width must be computed from the
    stripped text, and any popover can carry one.
  - Keep `help-*` class names through the split: renaming touches dmvd's
    theme, e2e and tests, and would muddy "each stage changed nothing".
- `CLAUDE.md`'s symlink-trap note said to expect it on the first vitest run;
  it did not happen, and the note now says so.

- Siggie accepted the markdown-owns-the-document-structure answer (not the
  one-parser-per-package alternative). PLAN §1 lists it as decided; the §2
  box and the "provisional" wording in §3.1 were rewritten to state it.

## 2026-09-30 — implementing PLAN §3.1 (unattended)

Siggie said to implement the plan unattended and commit without asking. Worked
on `main` (every earlier commit is on main; the global "ask about the branch"
rule was skipped because Siggie was away and had said to proceed).

### Stage 1: markdown

- Baseline before any change: dmvd typecheck + build green, vitest 821 passed
  / 3 skipped. Same after stage 1.
- Packages point `exports` at `src/index.ts` and are marked `"private": true`
  as a guard against an accidental publish; `publishConfig`/`dist` are
  deferred with the real build. No `license` field yet (repo is GPL-3.0 but
  -only vs -or-later is Siggie's call).
- Root `tsconfig.base.json` is shared by `packages/*` only. Allowed because the
  extractability rule is about apps; packages never leave the monorepo.
- `import './x.css'` in a package needs `src/css.d.ts` (`declare module
  '*.css'`) for the package's own `tsc` under `noUncheckedSideEffectImports`;
  dmvd's build gets it from `vite/client` types.
- `prose.css` is imported by `markdownParts.tsx`, NOT by `Prose.tsx`: the
  popover uses `MARKDOWN_COMPONENTS` without `<Prose>`, and with
  `sideEffects: ["*.css"]` a bundler may drop an unused `Prose` module and its
  CSS import. Verified in the built bundle: prose rules precede `help.css`,
  and `.help-popover-alert p` follows `.help-prose p`.
- The popover body now carries `help-prose`, so the doubled
  `.help-popover-body X, .help-prose X` selectors collapsed to `.help-prose X`
  (planned for stage 2 in §3.1; done here because moving the CSS without it
  would have left popover-only selectors in the markdown package).
  `.help-popover a` stays in dmvd's `help.css`, since links also appear in the
  action band and context outside the body.
- `parseHelpContent` rebuilt on `parseDocument` + field readers + a `cutAtBeats`
  split. `unknownFields` runs on the WHOLE entry (before the cut), so a margin
  field after a Beats block is still reported, as before.
- `useHelpIfAny` is gone; `useProse()` returns a no-op API outside a provider.
  `HelpApi` lost `setTextResolvers`, `textResolvers`, `widgets`, `colors`.
- dmvd's `tsconfig.test.json` does not typecheck at all (pre-existing: `--jsx`
  unset, `import.meta.env`, etc.), so test files are checked only by vitest
  running them.
- The 6 `react-refresh/only-export-components` lint errors in `HelpLayer.tsx`
  are pre-existing (`stripAlerts`, `autoWidth`, … exported beside a
  component); they leave with those functions in stage 2.
- **Playwright cannot run in the sandbox**: Chromium aborts on crashpad /
  ProcessSingleton permission errors before any page loads. Tried once, not
  retried. dmvd's e2e placement suite is the one check this work has not had.

### Stage 2: anchor

- `<AnchoredPopover>` is all props. Mapping from the old HelpLayer state:
  `activeId` → `showing` (entry id or null); the per-position element key →
  `placementKey`; `tourIndex` in the drag-reset and wait-timer deps →
  `placementKey` (1:1 with position within a tour). NOT remounted per position
  by keying the whole component: that would reset `scrolled` on every beat and
  re-scroll a same-anchor beat, a behaviour change.
- The body renders through `<Prose>` now (was raw `<Markdown>` with the same
  table). Prose re-fills placeholders at render; on already-filled content that
  is a no-op, EXCEPT that `{{target:…}}` now applies even when the host has
  registered no resolvers (the provider's fill pass skipped everything
  without resolvers). Harmless; arguably a fix.
- `.help-beat-past` (dims earlier blocks) went to `anchor.css`, not tour as
  §3.1 said: the component that renders the blocks applies the class, and
  "several blocks, earlier ones dimmed" is generic. Tour decides only whether
  there are several.
- `resolveAnchor`/`centerRect` left `HelpApi`; `centerOn` joined it, and the
  popover measures the region itself.
- dmvd tests that read CSS/TSX as text (anchor scoping, placement, font-size
  knob) now read package files through `helpers/packageSource.ts`, which
  resolves `<pkg>/package.json` by NAME — a relative path out of `apps/dmvd`
  would break when dmvd is split out. That needed `"./package.json"` in each
  package's `exports`.
- Verified: nx typecheck + build all projects, vitest 821 passed (unchanged),
  built CSS order prose → anchor → help.css → helpTheme.css. A targeted pass
  of the (broken) test tsconfig showed no missing-export errors from the move.

### Stage 3: tour

- `parseHelpContent.ts` was `git mv`'d to the tour package as `content.ts`
  (HelpEntry/HelpSection/HelpContent → Tour*; `parseTourContent(md,
  { skipSections })`); dmvd got a new 20-line `parseHelpContent.ts` wrapper so
  the `TODO` section name stays on dmvd's side and tests keep one entry point.
- `TourProvider` was generated from `HelpProvider` by scripted cuts (help mode,
  `activeId`, click capture, blur, body class removed). One slip in the script:
  a global `HelpContent`→`TourContent` rename also rewrote `parseHelpContent(`
  before a later exact-match replacement looked for it; caught by the
  replacement's own assert, not by a test.
- Tour and help are now two popovers. `showEntry` ends a running tour; a tour
  starting clears the help popover and help mode (effect on `tourIndex`). New
  `helpTourSplit.test.tsx` pins both directions. Escape: the tour's handler
  acts only during a tour; dmvd's only when a help popover or help mode is up.
- `?` stayed with the TOUR (opens the overview / ends a tour) despite §6
  assigning `isInputFocused` to help — what `?` does today is tour behaviour.
  Recorded in PLAN §3.1 "As built".
- Test stubs for `tourChooser`/`tourMap` now serve one combined
  `TourApi & HelpApi` object through both contexts (`Both`). First version
  OOM'd both files: the scripted `<HelpContext.Provider>`→`<Both>` rewrite also
  hit `Both`'s own body, so it rendered itself forever.
- `addressesStorageKey` prop exists so dmvd can keep `dmvd.help.showAddresses`
  (the unset default is ON, so only an author who turned it off would notice a
  new key — kept anyway).
- Verified: nx typecheck + build all projects; vitest 823 passed (821 + 2
  new); built CSS order prose → anchor → tour → help.css → helpTheme.css;
  lint clean on `src/help` (the 6 old `HelpLayer` export errors are gone).
  e2e still not run (sandbox).

### Stage 4: FORMAT.md

- Three package specs (`packages/*/FORMAT.md`) written fresh from the old
  FORMAT.md's generic passages, with a made-up project tracker for examples
  (projects, tasks, `project-card:`, `task-row:`, `{{project-summary:…}}`)
  so no BDCHM/LinkML vocabulary remains in package docs.
- dmvd's FORMAT.md was `git mv`'d to `src/explore/AUTHORING.md` and rebuilt
  from its dmvd-specific passages, mostly verbatim (placeholder/widget/colour/
  anchor-kind tables, per-kind caveats, the URL param vocabulary, `cat=`,
  `panels=0`, `Only:` specifics, `?tour=`/`?step=`, testing). Chose
  `src/explore/` because that is where dmvd's content, resolvers and anchor
  tags live, and `src/help/` is on its way out of dmvd.
- Corrected in passing: the old text said dmvd's tour chooser was "the `Tours`
  submenu in `HelpMenu.tsx`"; it has been `TourChooser.tsx` since 2026-09-05.
- Things the package specs now state that were implicit before: `Title:`
  defaults to the id; a beat inherits Spotlight/Highlight/Position/OffsetX but
  not Change/Action; the `data-graph-direction="RIGHT"` "prefer below" hook
  (a dmvd attribute name read by the anchor package — documented as a host
  hook rather than renamed, since renaming touches dmvd).

### Review of stages 1–3 (subagent), and the one regression it found

- A read-only review agent diffed old vs new behaviour, including parsing the
  real `help-content.md` with both parsers (identical: 34 entries, sections,
  tourMeta, problems, positions for all 4 tours) and a rule-by-rule CSS
  comparison (nothing dropped or duplicated).
- **Regression, fixed:** a tour started while a help popover was open on the
  SAME element lost its `data-help-anchor`. `HelpProvider` clears `activeId`
  in an effect, so for one commit both popovers showed; the help popover's
  tagging cleanup then ran after the tour's tag and removed it, and the tour's
  `sync` short-circuits on `el === tagged`. Real path: Help menu "Choosing what
  to look at", then jump to BDCHM step 2 from the overview. Fix:
  `HelpLayer` passes `showing={null}` whenever a tour runs. Test in
  `helpTourSplit.test.tsx` fails without it (needed a `scrollIntoView` stub).
- Noted, not changed: two `.help-popover[data-help-popover]` elements are now
  always in the DOM; e2e helpers use `[data-open]`, but a bare
  `locator('.help-popover')` would trip Playwright strict mode.

## 2026-10-07 — Siggie's eyeball of the split; handoff

- Siggie checked the eyeball list in the dev server: styling, tour chrome,
  rings/dimming, `?`/Escape, legend prose all fine. Two findings: dmvd's
  content no longer uses `Once:` (confirmed by grep), and popover dragging
  "has never worked right and definitely doesn't now" — so the drag predates
  the split, but whether the split made it worse is unknown. Not diagnosed;
  the next session should ask for the symptom and probe.
- Siggie did not understand the "Help menu entry → start a tour, and the
  reverse" item: my list named the action without saying what to expect. It
  is now spelled out in TASKS `tour-help-exclusive`.
- Created root TASKS.md as the place a new session starts (none existed);
  CLAUDE.md points to it.

## 2026-10-07 — popover dragging removed

- Siggie's symptom: the drag first carried the canvas boxes along, then the
  popover drifted down/right on its own, and after release it "flees the
  cursor". Siggie, mid-investigation: *"if fixing this is going to take long,
  just get rid of the feature."* Removed from `<AnchoredPopover>`; not fixed.
- Diagnosis from READING the code, never measured in a browser (the probe
  browser was up, but removal made measuring moot). Three causes, each needing
  its own fix and its own browser check, which is why removal won:
  1. useZoomPan's drag-to-pan listens on the canvas container and pans on any
     pointerdown outside `[data-pan-ignore]`. The portalled popover is inside
     that container, so the pan ran alongside the drag ("drags the boxes").
     React's handler can't stop it: the container's native listener fires
     before React's root listener sees the event.
  2. The pan's first move calls `setPointerCapture` on the container, taking
     the pointer from the title. The title's `pointerup` then never fires, so
     its `pointermove` listener stays attached after release -- likely the
     "fleeing".
  3. `useDragged` writes viewport coordinates (`getBoundingClientRect`), but a
     popover mounted in the zoomed wrapper is `position: absolute` in the
     wrapper's scaled coordinates -- likely the down/right drift.
- `useDragged` stays, exported: dmvd's HelpPanel (legend frame) uses it and is
  `position: fixed`, where viewport coordinates are right. Its header comment
  now says so. Deleted the tourStack integration test "a dragged popover drops
  the anchor machinery"; helpAnchorScoping's pin is now `data-anchored={anchored ? ...}`.
- If dragging comes back: the popover needs `data-pan-ignore` (host attr --
  the package would need a neutral one), and coordinates converted into the
  mount point's space (divide by the wrapper's scale, subtract its origin).

## 2026-10-07 — review of the split; decisions for a second pass

Siggie asked at a high level whether the split made the code more complex.
Their criterion: **shared + tour and shared + help should each be shorter
than the code before the split** (total growing a little is expected).
Measured with a throwaway comment-stripping counter over `dc2df54` (the
commit before stage 1) vs. the working tree: before 2,199 code lines;
shared (markdown + anchor) 974, tour 1,144, dmvd help remainder 243. Shared +
tour 2,118 passes narrowly; shared + help isn't meaningful while help leans
on the tour's parser and components.

What I reported as costs of the split, and what Siggie did with each:
- Help depends on tour (nested provider, `parseTourContent`, `EntryExtras`,
  `AddressTag`). Siggie: fine for now; the help package must not.
- Two popovers share one active-anchor tag, so a same-commit hand-off can
  strip the new tag (the 4bb62e2 bug). I first said exclusivity wouldn't fix
  it -- true for the existing hand-off model. Siggie's answer: make them
  exclusive by BLOCKING (can't start one while the other is open), enforced
  by the calling app; packages know nothing about each other or about entry
  points. With no hand-off there is no same-commit swap.
- I proposed a dev-time registry in the anchor package that throws if two
  popover owners mount without the app acknowledging (Siggie wanted misuse to
  be impossible to ship). Siggie's later view: if the app renders the
  popovers itself, the app would have to be dumb to point both at one
  element; not now.
- Handing popover rendering to the app (tour exports chrome + state; anchor
  package optional): I estimated the cost of NOT doing it as low (no host
  needs other placement; both apps are Siggie's; nothing published).
  Deferred to before the first npm publish.
- dmvd's names in the packages: Siggie asked whether the app could pass the
  target selector. Recommended an attribute NAME instead -- the
  MutationObserver's `attributeFilter` needs it, and a free selector would
  force watching all attributes on a busy canvas. Rest renamed to `ia-`
  (Siggie chose it over per-package prefixes; reason for any prefix:
  Tailwind typography owns `.prose`/`.prose-*`).
- Siggie also said help in dmvd only survives so they can check help-only
  entries for content the tours lack; then help gets turned off. That removes
  most of the coupling from dmvd regardless of the packages.

Siggie's notes in TASKS: `tour-help-exclusive` verified by eye; e2e run, all
pass; `Once:` low priority; "make the calling app specify" for the `?` key
and the `data-graph-direction` seam.

The session was long by then; Siggie stopped implementation and asked for
decisions logged and a cleanup pass. PLAN §3.1 was rewritten from "design +
As built" into current state; the decisions became PLAN §3.2; TASKS "Start
here" is §3.2's five steps.

## 2026-10-07 (later) — PLAN §3.2 second pass, unattended

Siggie said: long unattended session, all of §3.2, then vs-hub. Answers
given before leaving: work on `main`, commit per step; vs-hub's
sessionStorage state goes through its callbacks (option "a": the push/pop
callbacks map `Change:` params onto vs-hub's reducers and snapshot what they
overwrite, rather than moving that state into the URL); vs-hub's first tour
uses concept sets from the N3C Recommended bundle. Siggie runs vs-hub's dev
server (`apps/vs-hub/frontend`, `pnpm dev`, :3000/vs-hub/) and the probe
browsers.

- vs-hub's `frontend/public/data` is a symlink to `../../data/public`, and is
  gitignored, so the subtree absorb never carried it: the dev server had no
  data. Recreated by hand (still ignored). Noted in CLAUDE.md.

### Step 1, `exclusive`

- Help entries in the Help menu are disabled during a tour, NOT the whole
  menu as TASKS worded it. The menu also holds the legend, the cases and the
  "Show content ids" authoring toggle, none of which opens a help popover,
  and the toggle is what an author uses mid-tour. Flagged for Siggie.
- The `Guided tours` button is disabled on `activeId !== null` (a help
  popover open), not on help mode: help mode is off, and in help mode a
  click on the chooser is intercepted to show its entry anyway.
- Gap between this commit and step 2: the `?` key (still in the package)
  can open the Overview while a help popover is open, and the Overview can
  start a tour. Closed in step 2, where `?` moves into dmvd.
- The Overview (TourMap) is in the top layer with a mousedown backdrop, so
  the Help menu cannot be reached while it is open; nothing to gate there.
- `helpTourSplit.test.tsx` rewritten: the hand-off tests and the
  shared-anchor-tag regression test (4bb62e2) went, since neither situation
  can arise; it now tests the disabled entry points with real providers.

### Step 2, `entry-points`

- `overviewOpen`/`setOverviewOpen` left `TourApi` along with `?`: the only
  reason they were provider state (2026-09-10) was so the package's `?`
  could open the Overview. Both now live in dmvd's `TourChooser`, which is
  dmvd's tour entry point anyway, so no new dmvd context was needed.
- `?` during a tour still ends it (dmvd calls `endTour`), and is ignored
  while a help popover is open — that closes the gap left by step 1.
- The `tourStack.integration` tests for `?` passed unchanged, which is the
  evidence the behaviour moved without changing.

### Step 3, `target-attr`

- `targetAttr` is REQUIRED everywhere (`resolveAnchor(anchor, targetAttr)`,
  `<AnchoredPopover targetAttr>`, `<TourProvider targetAttr>`, exposed on
  `TourApi` so `TourLayer` can pass it). A default of `data-help-id` would
  have left dmvd's name in the package, which is what the step removes.
- dmvd's name is one constant, `HELP_TARGET_ATTR` in `helpContext.ts`; the
  markup keeps its literal `data-help-id` attributes.
- Trap: dmvd's test files are not typechecked, so the four tests that mount
  `<TourProvider>` would have silently passed `undefined` (selector
  `[undefined="…"]`) — fixed by hand, found by grep, not by tsc. The
  `TourApi` stubs in tourChooser/tourMap tests were already missing fields
  (`overviewOpen` was absent from tourMap's), for the same reason.
- `content.ts` still calls the default anchor kind `help-id` — a content-model
  name, not an attribute. Left for Siggie to decide with the step-5 renames.
- §3.2's heading carried its status, so its anchor changed with the status;
  the heading is now just "3.2 Second pass" and the status is in the body.

### Step 4, `side-hint`

- Shape: `preferBelow?: (anchorEl: Element) => boolean`, not a side value.
  It has to be a function of the element because the answer depends on
  where the anchor is (inside an LR canvas or not) and is re-asked whenever
  the anchor resolves; and `'below'` is the only preference `popoverPosition`
  has. Kept in a ref (updated in a layout effect) so an inline host function
  does not reconnect the tagging observer every render.
- dmvd's `preferBelow` lives in `helpContext.ts` beside `HELP_TARGET_ATTR`.
- `helpAnchorScoping`'s structural test (the 2026-09-09 "side computed once
  per step" bug) now matches the new call. Behaviour checked with
  `make e2e-probe` against Siggie's dmvd dev server: 6/6 placement specs
  pass — that is the whole e2e suite (`e2e/placement.spec.ts`).

### Step 5, `ia-rename`

- Done by a token script, not by hand: every `help-…` token that occurs in
  `packages/` was renamed to `ia-…` wherever it appears in packages, dmvd's
  `src/`, `e2e/`, live docs and Makefile (442 replacements), EXCEPT
  `help-id` (the default anchor KIND — content-format syntax, see step 3),
  `help-content`, `help-only`, `help-package*` (prose and file names).
  dmvd's own names never occur in the packages, so they were untouched by
  construction: `data-help-id`, `data-help-hint`, `.help-hint`/`--help-hint-N`,
  `body.help-mode`, `data-help-menu`, `.help-inline-relation`.
  `apps/dmvd/WORKLOG.md` and `docs/archive/` were excluded: history.
- Includes `--help-vh`, `--help-muted`, the `@position-try --help-shift*`
  names, the anchor names, `data-help-scope`/`-popover`/`-scrim`, the
  markdown package's `data-help-target` and `help-target:` title prefix, and
  the `Once:` storage-key prefix (`ia-once-…`; dmvd uses no `Once:`, so no
  saved dismissal is lost).
- `helpPlacement`'s "every popover child sized in em" test scanned
  `/^(\.help-…)/` and would have passed VACUOUSLY after the rename; it now
  scans `.ia-` and asserts it found >10 rules. Grepped tests for other
  escaped old names: none.
- Verified in the real app: `make e2e-probe` 6/6 on the dev server, and a
  throwaway CDP probe on a live tour step: computed `--ia-font-size` 16px
  (dmvd's override), popover fixed/white, body scrolls, `[data-ia-anchor]`
  tagged, one `.ia-spotlight` ring, and NO `help-*` class or `data-help-*`
  attribute in the DOM other than dmvd's own. The hermetic `make e2e`
  (production build on 4173) is still Siggie's to run.

### §3.2 done; the size test

Re-measured with a throwaway comment-stripping counter (block comments,
`//` lines, JSX comments and blanks dropped; `.ts`/`.tsx`/`.css`, tests
excluded), calibrated by reproducing 2,199 at `dc2df54`. Before §3.2
(`6d32956`): markdown 440, anchor 532, tour 1,143, dmvd help 243 (shared +
tour 2,115; the earlier recorded 2,118 was a slightly different counter).
After: 440, 535, 1,136, 240 — shared + tour 2,111. §3.2 moved seams; it
was not expected to shrink anything much.

## 2026-10-07 (later still) — vs-hub adopts in-app-tour

- **Option (a), as Siggie chose**: state stays where vs-hub keeps it. The
  bridge is a snapshot (`tourState.js`, pure, tested) plus a writer
  (`VsHubTour.jsx`). Rejected along the way: navigating to a URL per step
  (half the state is not in the URL), and snapshot-restore of the WHOLE
  state on exit (the package's contract is that only what the tour added is
  unwound). Per-field unwind does that cheaply: a field goes back only if it
  still holds what the step set. Probed: the reader's own Records-heading
  toggle survived `back` and exit.
- Writing order matters: `codeset_ids` goes through the reducer's `set_all`
  (it keeps a module-level copy that an empty URL param would NOT clear —
  `getItem(...) ?? state` in `makeProvider`), then `navigate` reads the
  query string from `window.location` because the dispatch has already
  rewritten it this tick.
- **vs-hub bug fixed on the way**: the comparison page's data effect did not
  depend on `codeset_ids`, so changing the selection while on the page (a
  tour step, or browser back/forward) showed stale columns.
- **Package bug fixed on the way** (`745ff02`): a beatless step's
  `data-step-address` was `id~1`.
- Tour subject: N3C Recommended pairs with real overlap, found by a DuckDB
  query over `data/public/*.parquet` (pairwise shared `csm` concepts).
  Casirivimab/Imdevimab (43 each, 18 shared) and Cilgavimab/Tixagevimab (27
  each, 10 shared); both are combination antibodies, and the cards'
  *Limitations* text says why they overlap — that made the story.
- Entry point: a `Tours` navbar button opening `TourMap scope="all"`. No `?`
  key and no `?tour=` deep link yet (listed in TASKS as possible next).
- `data-tour-id` on: the picker's TextField (the Autocomplete root made a
  ring 170px tall), both cset tables, cards, column headers via a `tourId`
  on the column def (rendered by `ColumnHeader`), concept-name spans,
  FlexibleContainer show buttons (`show:<id>`), the nested toggle.
- Verified by driving the dev server from the probe browser with a throwaway
  spec in `apps/dmvd/e2e/` (noted in CLAUDE.md): all 15 positions anchor,
  back/jump/exit states as designed. vs-hub's console errors seen there
  (styled-components unknown props, React 19 `element.ref`) predate this.

### Cleanup pass (2026-10-08)

- PLAN §3.2 rewritten from a numbered to-do list with *Done.* markers into
  the five decisions as current rules; heading now "Second pass: what the
  app owns" (TASKS links PLAN, not that anchor). §3's order-of-work list
  became a one-paragraph "where it stands"; §3.1 lost its who-built-it
  preamble. §6 no longer says help mode "disables the `?` key" — `?` opens
  the tours Overview and has nothing to do with help mode now.
- TASKS: dropped "Try vs-hub's tour" (Siggie did, and the review table
  replaces it; its fact-check note moved into the table's intro), and
  rephrased the Help-menu-scope item as a question instead of a correction
  of earlier TASKS wording.

### vs-hub Legend rework; tooltip and console fixes (2026-10-08/09)

- Legend (`Legend` in NewCset.jsx) rewritten after Siggie agreed to every
  point of a code-only review: the ✓ was never explained (it means "in
  expansion"; color says "also in definition"), definition/expansion were
  undefined, flags were raw field names, rarest case (pink) came first, no
  link between pink and X, edit-mode instructions styled as headers, nothing
  about the rest of the table. New sections: reading a cell, flags, editing
  (only when editing), elsewhere in the table (⊖/⊕, faded repeat rows,
  header ⓘ, ATLAS/Athena links, click a row for where else it appears).
  Samples still come from the real `cellContents`/`_cellStyle` via
  `fakeCell`, so they can't drift. Edit-mode samples are `inert`: their
  click handlers dispatch to no cset. Siggie then edited the text further
  (made it longer) before commit.
- First render had bold term and explanation as two flex columns (label Box
  was `display:flex`); wrapping the label in a span fixed it. Probe-browser
  screenshots in both modes; edit mode needs *Create new concept set*, which
  leaves a draft in the probe browser.
- includeMapped wording is from memory, unverified (TASKS). The repo has no
  definition; `expandCset` ignores M for drafted sets.
- Header (i) tooltips were dead since React 19 (likely since `639a894`, when
  the TermHub frontend came in on 19). Measured first: Patients header hover
  opened nothing while a D flag's tooltip did. Cause: Tooltip.jsx did
  `getReferenceProps({ ref, ...children.props })`; in 19 `props.ref` is the
  header's `targetRef`, which overwrote the floating-ui ref. Fixed by reading
  `children.props.ref` and spreading props before `ref`.
- Manifest "Syntax error": dev only. `%BASE_URL%manifest.json` became
  `/vs-hub/vs-hub/manifest.json` in dev (Vite substitutes %BASE_URL% and then
  also prefixes absolute paths), served index.html. Build was right. Plain
  `/manifest.json` and `/favicon.ico` resolve correctly in both.
- styled-components 6 unknown-prop warnings (`compact`, `grow`, `right` from
  react-data-table-component column defs): `StyleSheetManager` with
  `@emotion/is-prop-valid` at the root in index.tsx (dependency declared in
  vs-hub's package.json).
- `.Tooltip` "Click to add/remove" spans that a probe finds on every page
  are hidden templates in index.html, not stuck tooltips.
- Concept search crashed ("Why are you sending duplicate param values?"):
  `conceptSearch` in duckdb/queries.js returned `[{concept_id}]` rows, while
  its comment and AddConcepts expect bare ids; `fetchAndCacheItems` turned
  every row into "[object Object]". Now returns ids. Search results are
  cached in localStorage under `search_str`, so a term searched before the
  fix can still return bad rows until the cache clears.
- Comparison page crashed on a codeset_id not in vs-hub's data (the Help /
  About asthma example, 400614256 419757429 484619125 — TermHub-era ids; the
  data has only [VSAC] Asthma 602584947 and its old version 972907274).
  `fetchGraphData` now drops missing ids and returns `missingCodesetIds`,
  which the page shows as a note (alone if nothing else is left). The page
  effect copies named fields into state, so a new field has to be added to
  both the destructure and `setData` — missing that first made the note
  silently absent; the probe caught it.
- Help / About example replaced (Siggie: "another topic", then include an
  N3C Recommended set, as a fourth column). Found by a DuckDB triangle search
  over current, non-archived sets with patients and 15–250 concepts, keeping
  triples with pairwise Jaccard 0.25–0.85 on csm concepts and distinct names;
  MI ranked first by patient count. 944073846 MYOCARDIAL INFARCTION is the
  only N3C Recommended set sharing concepts with the other three. Asthma had
  only one set in the data.
- *Load code sets* on Help / About only set codeset_ids; it now navigates to
  the comparison, reading the query string from `window.location` (the
  dispatch has already rewritten it, same as VsHubTour).

### Cleanup pass (2026-10-09)

- TASKS: includeMapped is the next session's start (Siggie: "more work on
  includeMapped before getting back to legend/tour"); the unverified-wording
  item moved there from *Siggie's*. `vh-legend-text` restated as the
  remaining tour fix, without the list of legend meanings (the Legend itself
  carries them now). `vh-where-else` links its file and notes the Legend
  line pointing at it.
- CLAUDE.md traps: default shell node is 16 (Playwright needs `nvm use`);
  vs-hub's localStorage query cache keeps old result shapes.

## 2026-10-12 — includeMapped: read circe, then hid M

- Siggie picked "implement M in `expandCset`", then stopped it ("I'm just
  chasing my tail") once it grew into a data/hosting question. Outcome: M is
  hidden in vs-hub, and the Legend describes D and X with a note about
  ATLAS's mapped flag.
- **What M means, from source.** WebAPI delegates expansion to circe-be
  (`ConceptSetExpressionQueryBuilder`, `vocabulary/sql/conceptSetMapped.sql`;
  unchanged between circe v1.12.1, WebAPI's pin, and HEAD on 2026-10-01).
  Expansion = INCLUDE − EXCLUDE; each side = items ∪ descendants(D items) ∪
  mapped(M items ∪ descendants(D+M items)); mapped(X) = `concept_id_1` of
  `concept_relationship` rows with `concept_id_2` in X, `relationship_id =
  'Maps to'`, `invalid_reason IS NULL`. No standard_concept filter. M on an
  excluded item removes mapped concepts too. Descendants come from the full
  `concept_ancestor` (self included, invalid descendants dropped). Siggie's
  impression from exploring ATLAS was that more than 'Maps to' is involved;
  circe's SQL uses only 'Maps to'. Not pursued further.
- N3C data agrees in shape: in the bundle, the 10 sets (of 943) with M add only
  non-standard concepts beyond their items (VSAC Substance Use Disorder: 285
  SNOMED items with M → 1,363 ICD/CIEL/Nebraska Lexicon concepts). The
  validation query against `concept_set_members` was written but not run.
- Data sizes, for if this comes back: valid non-self 'Maps to' rows in the
  N3C dump = 2,264,782. vs-hub's
  [relationship.parquet](apps/vs-hub/data/public/relationship.parquet) is the 722 relationship
  *types*, not `concept_relationship`. The local `n3c` DB is 57 GB, ~32 GB of
  it `concept_ancestor_plus` / `concept_relationship_plus` + indexes, which
  TermHub's app code doesn't use (only the uncalled
  `get_concept_relationships` and the OAK experiment), so a server copy
  would be ~25 GB.
- Also discussed, not decided: moving vs-hub back to Postgres on a Hetzner
  CX33, most cheaply as vs-hub's frontend on a trimmed TermHub backend
  (frontends differ by ~440 lines; backend has 33 routes, many dead Enclave
  ones). DuckDB slowness was never measured.
- Unmeasured side issue: vs-hub's D expansion uses `concept_graph` (one-hop
  edges among bundle concepts, hidden vocabs dropped), not full
  `concept_ancestor`, so a drafted set may expand to fewer descendants than
  circe would give.
- Hiding M: removed from `FLAGS` in
  [NewCset.jsx](apps/vs-hub/frontend/src/components/NewCset.jsx), which drives cell
  rendering, the editing toggles and `textCellForItem` (CSV/info panel).
  Definitions keep `includeMapped` in data and URL state, so a copied set
  with M keeps it silently, and `expandCset` still warns. OHDSI clones live in
  gitignored `WebAPIStuff/` at Siggie's request ("all this stuff in one place
  for easy deletion").

### Later 2026-10-12: cleanup, publishing options, spotlight estimate

- TASKS screenshots: Siggie's Obsidian embeds became `<img width>` tags.
  Resizing the files failed: `sips` writes through the system temp dir, which
  the sandbox refuses even with `--out`, and Pillow/ImageMagick aren't
  installed. Don't retry `sips` here.
- Publishing options and the `overlapping-spotlights` estimate are recorded
  on their TASKS rows. Siggie stopped there ("very lost… need to take a
  detour"); nothing about them is decided.

### Later 2026-10-12: Corey's review of the Explorer tour; vs-hub deploy

- Corey (BDC colleague) reviewed "Using the Explorer": audience unclear
  (novice jargon vs. researcher-level "why"), developer voice ("we had to…"),
  "Three kinds of rows" confusing, Visit ≠ healthcare encounter, popover text
  hard to copy, ring on the relation bar read as missing an arrow. Siggie
  rewrote the text (`8d7911a`). Review of that pass, left with Siggie: the
  Participant beat still says "we had to" and doesn't carry the why (it's one
  beat later, in "Owners on the left"); the footnote pointing to other tours
  is 0.7em and easy to miss; nothing anywhere explains abstract entities with
  `*_concept` slots (the "why" Corey wanted for researchers); "values list" vs
  "value set" and "patient" vs "participant" mismatches.
- Copy-paste: Siggie didn't see Corey's "grabs entity text" bug; the real
  problem was the popover inheriting the canvas's `cursor-grab` and its
  pointer-downs reaching `useZoomPan`'s pan. Fixed (`c42d6fc`) by
  `cursor: auto` on `.ia-popover` and ignoring `.ia-popover` in the pan's
  background test. The class name in dmvd couples to the package; accepted
  over making the package emit dmvd's `data-pan-ignore`.
- Edge spotlighting was investigated, then dropped by Siggie ("forget about
  edge highlighting"). Findings, in case it returns: rings use CSS anchor
  positioning, which doesn't work on SVG paths; edge ids are positional
  (`edge-${idx}`); workable route was an invisible HTML marker div per edge
  with a stable `edge:` tag, plus reusing `applyHover`'s edge styling for
  emphasis, ~1–1.5 days.
- vs-hub deploy: option A from `publish-quickly`. `deploy:pages`, not
  `deploy`, because `pnpm deploy` is a pnpm built-in; one script, not
  `predeploy`, because pnpm doesn't run pre/post hooks by default. `-r` is
  required: without it gh-pages pushes to the current repo's origin, which
  is in-app. `.claude/` in `dist/` is skipped by gh-pages' default (no
  `--dotfiles`). Build and the 404 copy were run here; the push was not
  (github.com blocked, SSH keys hidden). vs-hub's `deploy-pages.yml` is left
  as is: it would fail against a branch-sourced Pages site, but vs-hub's
  `main` isn't pushed while absorbed. Revisit at split-back.
- Same day, dmvd unfrozen too: Siggie needed to deploy it. Its Pages already
  served `gh-pages`. Its `deploy` script was `gh-pages -d dist`, which from
  here would have pushed to in-app's origin; added `-r` for
  dynamic-model-var-docs. Kept `npm run deploy` (npm runs `predeploy`).
  `npm run build` (tsc -b + vite) passed here; push not run.
- Siggie corrected the approach: deploy tooling belongs to in-app, not the
  apps, so each app's own deploy works unchanged after the split-back. The
  per-app edits (dmvd's `-r`, vs-hub's `deploy:pages` + gh-pages devDep) were
  reverted; [scripts/deploy-app.mjs](scripts/deploy-app.mjs) with a per-app
  table, run as `pnpm run deploy:app <app>`, replaces them. gh-pages is a root
  devDependency, used through its JS API (`publish` returns a promise).
- 2026-11-13: Siggie had committed in the dmvd clone (`3943436`, `510c112`,
  docs). Checking showed in-app's snapshot (`c92a47b`) also lacks PR #5
  (`144f8da`, upstream schema sync: `bdchm.yaml`, `bdchm.processed.json`,
  `download_source_data.py`), merged on GitHub after the snapshot. Overlap
  with in-app edits: dmvd `docs/{BACKLOG,TASKS,TESTING}.md` only. Advised a
  `git subtree pull` from the local clone before the dmvd deploy (not run:
  it's a merge, Siggie's); command added to CLAUDE.md beside the clones rule.

## 2026-11-19 — vs-hub: excluded descendants, purple legend

- Resumed after the 2026-11-13 pause. The dmvd subtree pull (TASKS step 1)
  had already happened (`dcc1b80` merges the clone's head `510c112`).
- Siggie's report: in the new-set column, a white cell under an X-with-D
  concept showed a `+`. Adding it would do nothing: circe-be's
  `conceptSetExclude.sql` LEFT JOINs exclusions after includes are gathered,
  so an include can't override an excluded ancestor's D. `expandCset` gives
  such concepts an entry with `item: false, csm: false`; `cellContents`
  offered `Add` for anything not `item`.
- Fix: `excludedDescendants(csmi, gc)` in `NewCset.jsx` builds, per set,
  the concepts under an X-with-D definition concept that are neither items
  nor recorded members. Those cells get a light plum tint (lighter than
  definition-only plum) and no `+`. Applies to every set, not just the new
  one: for existing sets the data has no row for these concepts at all, so
  they are computed from the graph. A concept that is itself an include
  under X+D (34 cells in the data) stays plum; one under X+D but present in
  the recorded expansion stays as recorded.
- Siggie first proposed plain purple for excluded descendants. Claude argued
  against: purple says "the author listed this"; Siggie agreed to a lighter
  tint.
- **Purple is mostly NOT exclusion in the real data.** Probe of
  `cset_members_items.parquet` (`item && !csm`): ~18,100 cells in ~150 sets
  with no expansion rows at all (93 of 100 such sets with metadata are
  `is_draft`); ~1,920 in sets that have an expansion, not explained by X or
  X+D, concentrated in VSAC SDOH sets (`omop_vocab_version v5.0 04-FEB-22`;
  items are SNOMED US-extension `…1000124…` codes, ids ~601xxx); 1,518 with
  X themselves; 34 includes under X+D. Siggie believed every purple cell was
  explicitly excluded, citing a screenshot of Homelessness Procedures v2 whose
  rows showed `isExcluded = f`. The stale-vocabulary explanation for the
  VSAC sets is a guess, not verified (no `valid_start_date` in the data).
  Legend's purple line rewritten to cover drafts and out-of-date expansions.

## 2026-11-19 (later) — yellow for definition/expansion contradictions

- Siggie: VSAC can include a concept's descendants without the concept
  (ATLAS: include D + exclude self), and imported sets were translated from
  other vocabularies, so non-excluded purple means the expansion didn't
  happen or used other rules. Proposed yellow for "expansion doesn't match
  definition".
- Probe before building: our rules over the full `concept_graph` vs recorded
  `csm`, for the 850 sets with an expansion: 416 exact, 89 off by 1–5, 345
  more; 314k concepts our rules add, 73k recorded that our rules don't
  produce (10.7k of those invalid U/D, which circe would drop as
  descendants). Worst: [VSAC] Cancer (v5) +59k; [Aki] alpha-blockers (v2)
  all 7,563 recorded unexplained (guess: ATC class definition, ATC→RxNorm
  edges not in our graph; unverified). By title: VSAC 99/248 sets off by
  >10% of the expansion, unbracketed (probably N3C-authored) 92/346, other
  bracketed 44/256. So Siggie's "N3C ones shouldn't be massively wrong"
  holds only partly.
- Decision: check only definition concepts (their own row doesn't depend on
  the hierarchy). Yellow when the recorded `csm` contradicts the flags: not
  excluded (no X, not under X+D) but missing, or excluded but present.
  Sets with no expansion at all are not yellowed; their header says *not
  expanded*. Purple means excluded. In a never-expanded set, a definition
  concept nothing excludes is orange without ✓ (Siggie's call, after first
  seeing them purple: they are in the definition, so orange). VSAC sets
  (title contains `[VSAC]`, which also catches `[DRAFT] [VSAC] …`) get a
  warning Alert at the top of their card about translation to OMOP. Siggie
  noted vs-hub has no VSAC OID to link back to the original; not fixing now. The new set's column is computed by our rules, so it never goes
  yellow. `excludedDescendants` became `expansionChecks` (returns
  `excludedBy` for all X+D descendants, and `unexpanded`); `cellInfo`
  derives `excluded` (tint) and `mismatch` (yellow).
- Whole-expansion comparison not built: would flood because our graph isn't
  the hierarchy the expansions were made with. Siggie's idea of a column
  expanded by our rules + current vocab is in TASKS.

## 2026-11-20 — dmvd deployed; a cursor bug that was macOS

- Siggie ran `pnpm run deploy:app dmvd` (the script's first real run).
  Checked live: Condition's `age_at_condition_report` (PR #5 schema sync),
  the Corey tour edits, and text selection in popovers all present.
- The popover showed an arrow over its prose. Probe: computed `cursor` on
  the hovered `<p>` was `auto`, then `text` after `2d61e3e` set it
  explicitly, and the hit-test target was the `<p>` itself; still an arrow.
  Cause was macOS: TextEdit showed an arrow over text too (WindowServer
  cursor tracking stuck). Siggie fixed it outside the app and restarted
  Chrome. `2d61e3e` reverted. If a cursor looks wrong again, check another
  app before touching CSS.

## 2026-11-20 — vs-hub was never live from in-app until today

- Siggie deployed vs-hub (`deploy:app`, 09:15, in-app `8875485`) but the live
  site was unchanged. Push had landed (cache `origin/gh-pages` = deploy
  commit), but live served `index-zcJb1Am-.js`, `last-modified` 2026-06-24,
  `x-cache: MISS`: the last GitHub Actions artifact. Pages source was still
  Actions; CLAUDE.md's "switched to gh-pages" (2026-10-12) was never true.
  Siggie switched it; live now serves `index-CX_z8gZc.js` = local dist.
- The cache clone's first commit was `commit (initial)`: vs-hub had no
  `gh-pages` branch before today, so the "Deployed" in TASKS
  `publish-quickly` and "live site has the tour from an earlier deploy" were
  wrong too. Both corrected.
- Same session, a mix-up first: Siggie thought dmvd was undeployed. It was
  live: gh-pages cache shows "Deploy from in-app 660bd57" at 2026-11-19
  13:43 (the entry above dates it 11-20), and an earlier one from 5e769d5 on
  2026-10-12, so it was not the script's first run. No dmvd/packages change
  since 660bd57.

## 2026-11-23 — JHU copy of dmvd: jhu-bids/bdchm-explorer

- Siggie rejected the first plan (transfer the repo to JHU, fork back): they
  want to be unaffected. Their repo, Pages URL and workflow stay as they are;
  JHU gets a separate full-history copy with its own Pages site. A fork was
  considered and not proposed: a full-history copy can merge from Siggie's
  repo later anyway, and the "forked from" banner works against JHU's ask.
- I told Siggie the pre-in-app version had no tours. Wrong: dmvd had tours
  before the absorb (TourChooser, TourMap at c92a47b). What pre-in-app lacked
  was only the Corey edits (8d7911a), text-select in popovers (c42d6fc),
  help/tour blocking (ee415b2) and drag removal (04d4dcc). 8d7911a applied
  cleanly; c42d6fc was ported by hand to `.help-popover`; the other two are
  built on the packages and were left out. Both went to Siggie's standalone
  repo as f490402/b08060e via a patch, since the sandbox blocks writes to
  the original clone. The subtree pull back here conflicted in useZoomPan.ts
  and help.css; kept in-app's side for both (in-app already had both
  changes, help.css's popover rules having moved to in-app-anchor).
- JHU copy built in a scratch clone and pushed by Siggie. Renamed to
  bdchm-explorer: vite `base` must match the repo name or Pages serves a
  blank page. In a scratch build, symlinking node_modules from another clone
  made 11 test files fail (vite denies files outside root); a real npm ci
  fixed it.
- Stephanie is on Windows/Git Bash. Siggie wants no workarounds, so: the
  scripts' venv (`.venv/bin`, python3) was replaced by `uv run`, which the
  schema-sync Action already used; requirements.txt deleted. The audit
  exec'd node_modules/.bin/vitest (a shell stub Windows cannot run); now
  `node node_modules/vitest/vitest.mjs`. make on Windows: ezwinports.make
  via winget over the GnuWin32 one Siggie found (make 3.81 from 2006, manual
  PATH edit); not verified on Windows. Node: v24 from nodejs.org, not
  winget's LTS package, which may be 26 by now (41 test failures on 26).
  Siggie asked for the uv change in in-app too; done in apps/dmvd.
- The audit can't run inside in-app (git paths are relative to the repo
  root); sync reviews for Siggie's copy happen in the standalone clone.

## 2026-11-30 — vs-hub: set-similarity glyphs in the cset tables

- Siggie wanted VSAC-style similarity (Jaccard, Dice, cosine) in vs-hub.
  Analysis: Dice = 2J/(1+J), so it ranks identically to Jaccard; cosine
  (Ochiai) differs only by forgiving size mismatch and can flip rankings
  (worked example 100/100/20 vs 100/1000/100). All three compress (shared,
  |A|, |R|), so the display shows the two directional shares and J.
- TermHub had these as precision/recall (removed in TermHub `aedb93c8`,
  2024-11-21: users found them confusing, AMIA reviewers objected to the
  terms). The new display avoids both words; tooltips say "X% of this set is
  in A" / "X% of A is in this set".
- Layout went from column groups (3 numbers × each selected + union, 12
  columns) to one glyph column per reference set, numbers in the hover
  tooltip. Siggie chose the glyph and the expansion-as-tooltip. Glyph: two
  offset bars (ref on top, row below) overlapping by the shared part, full
  width = union, so the overlap's share of width is J. A single three-color
  bar was the alternative; Siggie found my ASCII of the two-bar version
  unclear and agreed to start with it, so switching is on the table after
  seeing it. Min 2px per non-empty segment (63 vs 6385 would be ~0.6px).
- Comparisons use expansion members (`csm`), Siggie's choice. The union
  ref adds `cids` (Add Concepts tab). Row sizes are queried, not taken from
  `counts.Members`: 1 of 950 csets disagrees between the two.
- The old Common column (overlap with the union) was dropped; its count is
  in the ∪ tooltip. It also differed slightly: it intersected against all
  csmi concept_ids (items too, e.g. excluded ones), not members only.
- StatsMessage's "N distinct concepts" counted csmi rows with duplicates
  (63+106+137 = 306 for the AMI trio; true union 138). Fixed by making the
  selection's concept_ids the expansion union (+ cids), which also feeds the
  related-cset query: a set that overlapped only on a definition item that
  isn't a member (e.g. excluded) no longer counts as related.
- Letters are positions in `codeset_ids` (selection order), so deselecting
  B relabels C as B. Siggie: not avoidable; instead the letters also show on
  the concept set cards (`cset.refKey`).
- Siggie's first look: glyphs and the table width were fine (7 selected
  still fit). Tooltips were clipped by the table's scroll box and faded by
  the sorted header's dimming; Tooltip now portals to document.body (all
  vs-hub tooltips). Cell tooltip became a label/number grid per Siggie's
  layout. Colors: Siggie asked for the shared part to read as a mix of the
  two (blue + red = purple) or, more accessibly, hatching; did both: blue
  "/" for the ref, red "\" for the row, both crossed on purple for shared.
- Siggie, after seeing the swatches: tooltip order (This, A, Shared) was
  the reverse of the bar order, and my reason for ref-on-top (nearest the
  column header that names it) was weak, so the row's bar is now on top.
  Swatches became the glyph's own bars magnified (blank where the set
  isn't), so they show proportions; Siggie had read "This in A" etc. as
  shares of the union (48/81), which they aren't: they're shared / that
  set's size. Identical pairs (diagonal, or same expansion) collapse to one
  line plus Jaccard.
- Identical pairs: Siggie disliked "This set = B" (different csets, same
  expansion) and wanted the glyph to separate identical from almost
  identical (933777427 vs B differs by a ~2px sliver). Identical now fuses
  into one full-height crossed bar, faded on the diagonal (self-comparison
  says nothing); the tooltip lists both sets plus "Same concepts as B".
  Rejected: an "=" overlay (another symbol to learn in a 56px cell).

## 2026-12-01 — vs-hub tour rewritten on the home page's example; one-tour overview

- Siggie asked for: no multi-tour chrome with one tour (fix in the package),
  the home page's example in place of casirivimab/imdevimab, coverage of
  selecting/deselecting, the tables, the cards and the similarity glyphs, and
  the Legend actually appearing when the tour talks about it.
- **in-app-tour `TourMap`**: `scope="all"` with one tour renders that tour
  under its own name and description, with no "Tours" heading and no section.
  Done in the map, not by skipping the map in the host, so every host gets
  it. vs-hub's navbar button says *Tour* when there's one. Tests in dmvd's
  `tourMap.test.tsx` (role queries can't see into the popover in jsdom; they
  query `.ia-map-head h2`).
- **Panels opened by the tour**: `FlexibleContainer`'s open state moved from
  local `useState` into `state/panelStore.js` (module store,
  `useSyncExternalStore`), so the bridge can read and write it. New tour
  vocabulary `open=` / `close=` (panel ids), unwound like the rest. A panel
  still closes on unmount, as before. Opening a panel in the SAME step that
  changes page would likely fail in dev: StrictMode's mount/unmount/mount runs
  the unmount close after the tour opened it. So the Legend opens in its own
  step after the comparison page is up. The panel Box carries
  `data-tour-id="panel:<id>"`.
- **Content facts** (probed with duckdb on `data/public` parquet): A
  369143650 VSAC AMI lists 63 concepts, no D; B 673422393 VSAC MI 53
  definition rows / 48 members, 6 of its D items (604xxx, newer SNOMED) are
  missing from its recorded expansion (mismatch cells); C 944073846 N3C MI v5
  is 3 D items → 137, contains all of A; D 952598834 HCUP is 12 D items → 106,
  105 in C. Union 139, 71 with zero records. Old MI (314666) is in C and D
  only and is the most-used concept (3.27M records, 578,671 patients); A's
  card excludes chronic conditions, C's intention cites Charlson ("old,
  current, and subsequent MIs"); that contrast carries the tour.
- The comparison step sets `expandAll=1`: by default only roots and
  definition rows show, and beats anchor non-definition rows (Old MI,
  604425).
- Dropped the old "More than two" step (four sets from the start). Closed
  TASKS rows `vh-click-to-compare`, `vh-legend-text`, `vh-similarity-tour`,
  `vh-drc`.
- Not run in a browser. Unchecked: popover placement on the glyph anchors
  and on the Legend panel, whether the Legend panel overlaps the concept rows
  the later steps point at, and the similarity sort direction ("click again
  for most similar first" assumes react-data-table sorts ascending first).
- Filed `vh-nan-new-cset` (Siggie's DuckDB `NaN` error); only read the code,
  no probe.

### Same day, round 2: Siggie's eyeball of the rewrite

- Popover looked greyed (and rings crossed it): the unscoped popover (no
  mount point, vs-hub's case) was `z-index: 100` under the rings'
  `2147482999`, so their 9999px scrim painted over it. Now `2147483000` for
  `.ia-popover:not([data-ia-scope] *)` only; mounted popovers stay at 100.
  Diagnosed from the CSS, not measured.
- Several spotlights went very dark: each ring had its own 9999px shadow.
  Now rings share one `.ia-scrim` with a `clip-path` hole per ring, computed
  in a rAF loop from the rings' rects (`sharedScrim` in AnchoredPopover).
  This was dmvd BACKLOG `multi-hole-scrim`, which warned that Siggie once
  preferred the stacked look; dmvd draws no package scrim since 2026-09-19,
  so made it the default rather than a new `Highlight:` value. Told Siggie.
- Similarity sort: first click should be most similar first. The table sorts
  ascending on first click, so the column selector returns `-jaccard`.
- Siggie: too many glyph steps; the similarity step is now description plus
  one beat (A vs C). Selection text uses Siggie's wording for definition
  concepts.
- My eyeball list named an "alerts panel" that doesn't exist: `AlertMessages`
  is commented out in App.jsx. The panel that starts open is row-info.
- Popover overlapping its anchor (picker step, selection step): NOT
  diagnosed. Ring is on the anchor, popover sits partly over it, which the
  `position-area` + fallbacks shouldn't produce. Probe spec written
  (`apps/dmvd/e2e/vshub-tour-probe.spec.ts`, throwaway: logs anchor, ring,
  popover rects, computed position-area, and ancestors that could become the
  fixed popover's containing block); needs Siggie's probe browser.

### 2026-12-02, round 3

- Placement MEASURED (probe through Siggie's headless browser, 1600x1000):
  the selection step's anchor spans x 203-1397 and the 626px popover had no
  room on either side; every fallback failed and Chrome kept the base
  placement and slid the box back into the viewport, onto the anchor. No
  containing-block oddity (no transformed ancestors). Fix in
  in-app-anchor: `--ia-below` / `--ia-above` (`block-end|start span-all`)
  tried before the spanning last resorts. Re-measured: selection popover now
  below, related-sets above, similarity below-left of the letters (authored
  `Position: block-end span-inline-start`, so it doesn't cover B-∪). Probe
  spec deleted; it logged anchor/ring/popover rects, computed
  `position-area`, and ancestors with transform/filter/contain.
- Sort arrow: react-data-table keeps the table's current direction when a
  new column is clicked (only re-clicking toggles), so no column can start
  descending. Kept the `-jaccard` selector, hid the table's ▲ on similarity
  columns (CSS `:has([data-sim-col])` in App.css) and draw ▼/▲ inside the
  tooltip's own span via `onSort` state; that also fixes the tooltip not
  covering the arrow.
- One-tour overview: the name is a button that starts the tour; Enter starts
  it unless focus is on a control (a step button's Enter is its own click).
  The panel takes focus on open in overview scope, because focus left on the
  navbar button made Enter re-press that button. Not offered while the tour
  is running.
- Selection step retitled "Selected concept sets table", text from Siggie's
  draft.
- Draggable popovers: dmvd dropped `useDragged` from AnchoredPopover on
  2026-10-07 because its popover is `absolute` inside a zoomed canvas and the
  canvas's pan took the pointer. vs-hub's popover is `position: fixed` at
  body level, which is what `useDragged` suits. Answered Siggie, not built.
- Siggie eyeballed round 3 (placement, sort arrow, title/Enter start): fine.
  Selection-step text replaced with Siggie's wording ("assigned a letter
  label (A, B, C, …)"). Draggable popovers filed as `vh-drag-popover`.
  Cleanup: dropped `vh-related-pos` (re-measured: related-sets popover now
  above its table) and `vh-card-dimmed` (popover z-index now above the ring
  scrims; not re-measured on the card step, Siggie saw no dimming in round 3).

## 2026-12-02 — JHU copy handed off; dmvd docs cleanup ported

- Siggie: everything on the JHU copy (`jhu-bids/bdchm-explorer`) has been
  passed to Stephanie. Dropped TASKS' "JHU copy: in progress" block; its
  items were done (`7dc67c4` pushed, sync PR #1 merged as `6c8c198` and
  walked through 2026-11-23, MAINTAINING.md handed over). CLAUDE.md's
  description of the JHU copy stays: it says how changes to it are made.
- Ported bdchm-explorer's docs cleanup `e8b59b9` into `apps/dmvd`
  (`44c1c13`), numbers re-measured here; details in apps/dmvd/WORKLOG.md.
  Not repeated in the standalone dmvd clone: no work there while absorbed.
- Also dropped from TASKS' *Siggie's*: "Eyeball the second pass (PLAN §3.2)"
  and "Run the hermetic e2e", both from October; Siggie doesn't remember them.
  Most of the eyeball list (help menu greyed during tours, `?` with a help
  topic open) is help/tour interaction that goes away when dmvd's help is
  turned off, which is still queued. The e2e specs had passed 6/6 through the
  probe browser; the hermetic run was a second check of the same specs.

## 2026-12-02 — vs-hub landing page, navbar and About fixes

From Siggie's list against screenshots of the home page and About page.
- Navbar tabs renamed: *Select value sets*, *Compare / author* (tour step
  `click-to-compare` names the tab; updated). *Graph* removed: it was pushed
  only when `DEPLOYMENT === 'local'` and its route was already commented out.
  *Help / About* is flagged `right: true` in `_pages` and rendered after the
  Tour button by a shared `navButton`; a GitHub icon links the repo.
  `REPO_URL` / `NEW_ISSUE_URL` live in env.js (issues/new, not /new/choose:
  vs-hub has no issue templates that I know of).
- Version 0.4.0 (Beta) → 0.5.0 (demo), Siggie's pick. It also goes into
  exported ATLAS JSON as `source_application_version`. Siggie asked to be
  reminded to bump it in future: the reminder is in CLAUDE.md's deploy
  section, since deploy is the moment it matters.
- The "Cset Search page" text was a bug, not only wording: the home page
  passed `containingPage="OMOPConceptSet"` and the check was for
  `'OMOPConceptSets'`, so the home page got the other branch.
- *Load concept sets* (formerly "Load code sets") now navigates to
  `/OMOPConceptSets`, not the comparison (Siggie: stay on the selection
  page). This reverses the 2026-10 change that sent it to the comparison.
- Description: one `VsHubDescription` used by home and About. Counts
  measured from data/public: 475 concept set names, 950 versions
  (498 codeset_ids in bundle_cache.json before the version expansion/cap).
  The termhub-support@jhu.edu address was dropped from About; the "clamor
  for a new video" line (JHU team voice) rewritten.
- Footer text is Siggie's verbatim, still fixed to the bottom.
- Blue help card next to the dropdown replaced by a caption under it; the
  dropdown and caption share one 80%-wide box.

### Same day, round 2

- Active-tab highlight never showed: the check compared
  `window.location.pathname` (`/vs-hub/OMOPConceptSets`, with the Vite base)
  to `/OMOPConceptSets`. It now uses the router's `location.pathname`. The
  old `contained` variant would have been invisible anyway (primary #1976d2
  on the bar's #1986d2); active is now a white 20% tint and bold.
- "mappings" dropped from the comparison bullet (Siggie: not a definition
  feature). Description adds: aggregate counts, no PHI (Siggie's claim), and
  TermHub is offline, pointing at its README, which Siggie just updated.
- Next step to Compare: home page bullet, plus the dropdown caption, plus a
  "Compare N selected →" button beside the caption once sets are selected.
- Support email is Siggie's (`SUPPORT_EMAIL` in env.js), on About and home.
- Footer is in the page flow now: fixed with a 40px height, it covered
  content on narrow screens once its text wrapped.

### Same day, round 3: related-sets summary sentence

- StatsMessage said "N sets selected and 0 more from the Add Concepts tab,
  plus their descendants, contain 140 concepts". Measured with the MI
  example + added 201826: the related-sets basis (`concept_ids` in
  ConceptSetsPage) is the 4 sets' expansions (139) + the added concept = 140,
  with no descendants. The comparison's 154 is conceptGraph's one-hop
  successors of every kept concept: 13 children of 201826 + 1 child of a set
  member that no set includes. 201826 has 19 descendants in the data (depth
  2), so the comparison omits 6 grandchildren; its "13 / 13" column counts
  within the displayed graph, so it can't show that. The one-hop design is
  ported from TermHub (`g.successors`). Sentence rewritten conditionally,
  without the descendants claim. Whether added concepts should bring full
  descendants, and whether the related basis should include them, is put to
  Siggie, not decided.

### Same day, round 4: the hierarchy is not broken; gap filling is

- I told Siggie the subset's hierarchy was missing edges (4193704 and
  40482801 with no parent; 443732 not under 201826). Wrong. Checked against
  TermHub's graph pickle
  (`~/github-repos/TermHub/archived/termhub-vocab/relationship_graph-2024-09-24-version.pickle`,
  networkx DiGraph, loads in ~8 s with `uv run --with networkx`):
  4193704 is invalid ('U') in the dump's newer vocabulary, replaced by
  45757474, which is under 201826 in ours; 40482801 isn't in TermHub's graph
  either; 443732 sits under 442793 in both. 201826 has 20 descendants in
  TermHub's graph, 19 in ours. Overall ~20k of 1.24M edges differ each way:
  vocabulary version churn. Same edge rule in both
  (`concept_ancestor` with `min_levels_of_separation = 1`, TermHub's
  ddl-19-concept_graph). The universe keeps all descendants of seed
  concepts (`MAX_DEPTH=0`), so in-between concepts are in the data.
- What is broken: TermHub's `get_all_descendants` (2024-11-18, replacing
  `get_missing_in_between_nodes`, last at TermHub commit fdb472ee) uses
  `g.successors`, one hop, despite its name and docstring ("the front end
  has the entire descendant tree"). vs-hub's conceptGraph ported the one hop.
  So the one-level limit is not a deliberate performance choice. Measured:
  with one hop, 19 of 200 random single sets show a concept with no
  displayed parent while one of its ancestors is displayed (a gap). The MI
  four have none.
- Size of full descendants, measured over all 950 sets in data/public
  (members = cset_members_items concepts): median set 83 members, 143 shown
  with one hop, 178 with full descendants. 525 sets gain nothing, 69 gain
  >1000, 13 gain >10,000; worst 170638681, 2 members → 98 shown → 54,268
  (a broad concept, Malignant neoplastic disease-scale, in a set that
  doesn't include its descendants). Broadest members: Neoplastic disease
  66,556 descendants, Malignant neoplastic disease 54,267.
- Filling only in-between concepts (descendants of a member that are also
  ancestors of another member) beyond one hop: needed by 129/950 sets, at
  most 260 extra concepts (773126867). Computable upward only: ancestors of
  members that themselves have a member ancestor, so no subtree walk.

### Same day, round 5: full descendants kept; Expand all warns

- Siggie tested full descendants on 170638681: loading fine; Expand all
  froze, then crashed the browser after three "Wait"s. With zero-record
  concepts hidden, Expand all shows 2,675 rows and is fine.
- Why: setupAllRows builds one row per path (~865k for that set) at load;
  repeat occurrences are hidden by default, so display is ~54k rows with
  zero-record shown, and react-data-table-component renders every row.
- Siggie: keep full descendants ("seeing t2 diabetes with a handful of
  descendants is pretty bad"); no row caps ("i hate row caps"); warn on
  Expand all above a threshold and point at the hide options. Wanted before
  the NLM proposal (Friday). Virtualizing the table is a day or two
  (replace react-data-table-component); depth-level expansion with counts
  (Siggie's ICD-11-explorer idea) is a few hours: the collapsed branch of
  getDisplayedRows hides `row.depth > 0`, which would become `> N`.
- `GraphContainer.expandAllRowCount(graphOptions, treatment)` counts what
  Expand all would show without touching row display state (getDisplayedRows
  mutates rows). Checked against a networkx replica: 54,268 with repeats
  hidden, 2,675 with zero-record also hidden, matching Siggie's screen.
  Above 5,000 rows, Expand all opens a dialog offering to hide zero-record
  concepts / repeat occurrences / both first, with the resulting counts.
- The stats panel dropped any group with total 0, and repeat occurrences
  are counted among displayed rows, so that group vanished when all was
  collapsed. It is now always listed.

### Same day, round 6: Type 2 diabetes descendants

- Siggie: "we're still missing most of the descendants of t2dm, right?"
  Measured: 136 standard SNOMED concepts named type 2 / type II diabetes
  are in the subset; 12 are under 201826. Of the other 124, 117 are under
  443732 *Disorder due to type 2 diabetes mellitus*, whose only parent is
  442793 *Complication due to diabetes mellitus*. None has no parent. The
  same holds in TermHub's 2024 graph, so it is the vocabulary's hierarchy
  as N3C's concept_ancestor has it, not a vs-hub gap. Of 16 sets with
  201826, 6 also list 443732. Not confirmed against Athena.
- Version 0.5.1 (demo) for the deploy.

## 2026-12-03 — vs-hub: OID-less [VSAC] versions dropped

- For the NLM letter (hub `projects/concept-paper/`), Siggie wanted the demo's
  [VSAC] sets traceable to VSAC. The OID is in `provenance` (usually repeated
  in `update_message`) for 328 of 331 [VSAC] versions. Siggie had the other
  three (508123511, 707843953, 868253106) removed from `all_csets.parquet` and
  `cset_members_items.parquet`, and `extract_subset.sql` now filters out
  [VSAC] versions with no OID, so a rebuild won't bring them back.
- Checked before committing: only those three codeset_ids are gone from either
  file (950 → 947 versions, 1,025,837 → 1,025,669 member rows), nothing added,
  and both schemas are unchanged.
- How the OIDs and VSAC versions were matched is in hub's
  `projects/concept-paper/vsac-oids.md`. Two rows in TASKS (`vh-vsac-link`,
  `vh-vsac-expansion`) carry the follow-on work.

## 2026-12-14 — dmvd deploy went to in-app; root Makefile + guard

- Siggie ran `make deploy` in `apps/dmvd`. Its `gh-pages -d dist` pushes to
  the enclosing repo's origin, so the build landed on `Sigfried/in-app`'s
  `gh-pages` (7a84823; 91fb102 on 2026-12-02 was an earlier one). The
  Makefile's main/clean/up-to-date checks all passed against in-app's
  origin, and its "Deployed" message hardcodes the dmvd URL, so nothing
  looked wrong. Nothing showed in dmvd's Actions for the same reason.
- Fix, two parts (Siggie asked for both): a root [Makefile](Makefile) with
  `deploy-dmvd` / `deploy-vs-hub` wrapping `deploy:app` (vs-hub's asks for
  a y to confirm the version bump), and a guard in dmvd's `deploy` target
  that fails unless the git toplevel is dmvd's own dir. The guard keeps
  working after the split-back, where the toplevel is the dmvd repo.
- in-app's stray `gh-pages` branch was left for Siggie to delete
  (`git push origin --delete gh-pages`).
