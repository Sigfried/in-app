# in-app monorepo

The plan for what gets built here is [docs/PLAN.md](docs/PLAN.md). Open
work, and where a new session starts, is [TASKS.md](TASKS.md).

## Context

- pnpm + Nx monorepo for shared packages under the `@sigfried/` npm scope,
  named `@sigfried/in-app-*`.
- Existing apps (dmvd, vs-hub) are brought in temporarily **with full git
  history**, so they can be refactored alongside the packages. When stable,
  each is split back out to its original GitHub repo. Everything below serves
  that round trip.
- **Both apps deploy from here**, by Siggie's decision (2026-10-12):
  `make deploy-dmvd` / `make deploy-vs-hub` at the root
  ([Makefile](Makefile), wrapping `pnpm run deploy:app <app>`,
  [scripts/deploy-app.mjs](scripts/deploy-app.mjs)) builds the app and
  pushes its `dist/` to its original repo's `gh-pages` branch, which Pages
  serves. The live sites then run in-app code their repos' `main` lacks,
  until the split-back. Siggie runs it: the sandbox blocks github.com and
  hides the SSH keys.
  - **Before a vs-hub deploy, remind Siggie to bump its version**
    (`SOURCE_APPLICATION_VERSION` in
    [env.js](apps/vs-hub/frontend/src/env.js), shown in the navbar).
  - The apps' own deploys (dmvd's `npm run deploy` / `make deploy`, vs-hub's
    Actions workflow) stay as they were, for after the split-back. dmvd's
    pushes to in-app's origin if run here (it happened on 2026-12-02 and
    2026-12-14, leaving a stray `gh-pages` branch on in-app); don't.
  - dmvd also has a JHU copy, `jhu-bids/bdchm-explorer` (live at
    https://jhu-bids.github.io/bdchm-explorer/, maintained by Stephanie
    Hong per its `MAINTAINING.md`). `deploy:app` never deploys there.
    Changes to it go through its own clone, `~/github-repos/bdchm-explorer`
    (sandbox-blocked for writes: build in a scratch clone, hand Siggie a
    patch).
  - vs-hub's Pages source is `gh-pages` (since 2026-11-20); switch it back
    to GitHub Actions after the split-back.
  - **A deploy that doesn't show up:** compare the live page's
    `assets/index-*.js` / `main-*.js` hash (`curl` with
    `allowed_domains: sigfried.github.io` works) against the app's
    `dist/index.html` and the last commit in
    `node_modules/.cache/gh-pages/<repo>/`. If the push landed but the live
    hash is older, the repo's Pages source isn't `gh-pages`. If the hashes
    match but the page still shows old data, it's the browser: Pages serves
    with `cache-control: max-age=600`, and dmvd fetches its schema JSON at
    runtime, so a normal reload can show the old schema for up to 10
    minutes. Hard-reload.

## Layout

- `packages/*` — shared packages, eventually published to npm:
  `in-app-markdown`, `in-app-anchor`, `in-app-tour` (design and status:
  [docs/PLAN.md](docs/PLAN.md) §3). They share
  [tsconfig.base.json](tsconfig.base.json), which apps must not extend.
- `apps/*` — absorbed apps, one directory per original repo.
- [pnpm-workspace.yaml](pnpm-workspace.yaml) lists the workspaces. One root
  `pnpm-lock.yaml`. **vs-hub's app is in `frontend/`**, not at its repo root,
  so its workspace entry is `apps/vs-hub/frontend`.

## Bringing an app in

- `git subtree add --prefix=apps/<name> <repo-url> main` **without**
  `--squash`.
- Do not rewrite, rebase, or squash any commits under `apps/<name>` afterward.
- Delete the app's own lockfile after absorbing; the root lockfile replaces it.

## Nx

- Package-based mode: tasks come from each package's `package.json` scripts.
- Do not convert projects to integrated style, and do not let generators add
  `tsconfig` `paths` aliases, root-level `project.json` conventions, or shared
  config that an app would need to function.

## Rules that keep apps extractable

- Apps import shared packages **only by package name**
  (`@sigfried/in-app-tour`), declared in the app's `package.json` as
  `"workspace:*"`. No relative imports that leave the app's directory, no
  tsconfig path aliases into `packages/`.
- Each app's tsconfig, ESLint, Prettier and Vite configs stay self-contained
  inside `apps/<name>/`. They do not extend root-level configs.
- Every dependency an app uses is declared in that app's own `package.json`,
  even if it is already installed at the root.
- Shared packages declare React (and other framework libraries) as
  `peerDependencies`, not `dependencies`.

## Hard limits and reporting

- Do NOT push to, open PRs against, or change settings on the original app
  repos. The one exception is each repo's `gh-pages` branch, through
  `deploy:app` above.
- Do NOT run `git subtree push` or `git subtree split` to extract an app unless
  Siggie explicitly asks for it in that session.
- Do NOT publish packages to npm unless Siggie explicitly asks.
- After any change, say what was actually run to verify it (install, build,
  typecheck, tests, dev server) and what was not. Report failures, warnings and
  skipped steps plainly; "builds, but I didn't run the app" is the kind of
  report wanted.

## Known traps

- **pnpm's `node_modules` is symlinks.** A symlinked `node_modules` broke
  vitest under the Claude Code sandbox once in dmvd's worktrees, because the
  sandbox matches allowed paths against *real* paths. It did not happen here:
  dmvd's first vitest run under pnpm passed. If a sandbox write under
  `node_modules` is refused, resolve the real path (`pwd -P`) before assuming
  anything else.
- **Node 24.** Pinned in [.nvmrc](.nvmrc) (24.2.0). On node 26, 41 of dmvd's
  tests fail (jsdom `localStorage`). vs-hub's deploy workflow also uses 24.
- **vs-hub brings its data.** `apps/vs-hub/data/` is ~45 MB of committed
  Parquet. The dev server reads it through `frontend/public/data`, a
  **gitignored** symlink to `../../data/public`, so a fresh clone has to
  recreate it (`ln -s ../../data/public apps/vs-hub/frontend/public/data`).
  Siggie runs the dev server (`cd apps/vs-hub/frontend && pnpm dev`,
  http://localhost:3000/vs-hub/).
- **`pnpm install` runs inside the sandbox** because
  [.claude/settings.json](.claude/settings.json) allows writes to
  `~/Library/pnpm` and `~/Library/Caches/pnpm`, and the `registry.npmjs.org`
  domain. It must be all of `~/Library/pnpm`, not just its `store/`: pnpm
  tests the parent, and when it can't write there it silently picks an
  in-repo `.pnpm-store`, then wants to delete `node_modules` to reinstall
  against it.
- **`~/.npmrc` is hidden from the sandbox**, so the npm auth token in it can't
  be used: that is what makes allowing the registry domain safe. Every pnpm
  command warns `EPERM ... .npmrc`; that warning is expected.
- **nx works in the sandbox** through the socket allowances for `/tmp/.nx` in
  the same settings file. Run tasks through nx (`pnpm nx run-many -t build`),
  not around it.
- **No work in the original clones while absorbed.** A commit in
  `~/github-repos/dynamic-model-var-docs` or `personal/vs-hub` would diverge
  from `apps/*`. The dmvd dev server moves too: run it from `apps/dmvd`.
  Exception: dmvd's schema-sync PRs open on the original repo, and their
  review (`make sync-review`) runs only in the standalone clone, since the
  audit's git paths assume the repo root.
  After such a merge, or any other commit there, pull it in soon, from the
  in-app root, without `--squash`; it's a merge, so Siggie runs it:
  `git subtree pull --prefix=apps/dmvd ~/github-repos/dynamic-model-var-docs main`
  (vs-hub: `--prefix=apps/vs-hub ~/github-repos/personal/vs-hub main`).
- **Driving vs-hub in a real browser**: there is no Playwright setup in
  vs-hub, but dmvd's probe config can drive any URL. A throwaway spec in
  `apps/dmvd/e2e/` that imports `./probe.fixture` and calls
  `page.goto('http://localhost:3000/vs-hub/…')`, run with
  `CDP_PORT=9222 USE_PROBE_BROWSER=1 npx playwright test -c playwright.probe.config.ts <name>`
  from `apps/dmvd`, needs Siggie's `make probe-browser` and vs-hub dev
  server. Delete the spec afterwards. vs-hub's own tests:
  `cd apps/vs-hub/frontend && pnpm exec vitest run`.
- **vs-hub caches query results in `localStorage`** (DataCache, keyed by
  slice, e.g. `search_str`). After changing what a query returns, a term or
  id already cached in a browser keeps the old shape until vs-hub's site
  data is cleared; test with fresh inputs.
- **Playwright can't run in the sandbox.** Chromium aborts on crashpad and
  ProcessSingleton permission errors before loading a page, so dmvd's
  hermetic e2e (`cd apps/dmvd && make e2e`) is Siggie's to run. Don't retry
  it with variations. CONNECTING to a browser Siggie started does work:
  with `make probe-browser` up, `cd apps/dmvd && make e2e-probe` runs the
  same specs against the dev server on 5173.
- **nx tries `cloud.nx.app`**, which the sandbox refuses; tasks still run
  locally. `NX_NO_CLOUD=true` in front of the command skips the attempt.
- **dmvd's `tsconfig.test.json` does not typecheck** (`--jsx` unset and older
  errors), so dmvd's test files are checked only by vitest running them, and
  vitest does not flag an import of a name that no longer exists unless the
  test calls it.
- **OHDSI source for reading is in `WebAPIStuff/`** (gitignored, throwaway:
  WebAPI and circe-be clones). Concept set expansion (D, M, X) is circe-be's
  `ConceptSetExpressionQueryBuilder` and its `vocabulary/sql/` templates, not
  WebAPI.
- **dmvd's Claude memory doesn't carry over.** It's keyed to the old path. The
  gotchas that matter are in [apps/dmvd/docs/CLAUDE.md](apps/dmvd/docs/CLAUDE.md)
  and this section.
