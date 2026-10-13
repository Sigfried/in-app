#!/usr/bin/env node
/**
 * Deploy an absorbed app's live site from the monorepo:
 *
 *   pnpm run deploy:app dmvd
 *   pnpm run deploy:app vs-hub
 *
 * Builds the app and pushes its `dist/` to the `gh-pages` branch of the app's
 * ORIGINAL repo, which GitHub Pages serves. Lives here, not in the apps, so
 * each app's own deploy (dmvd's `npm run deploy`, vs-hub's Actions workflow)
 * is untouched and works again after the split-back.
 *
 * `repo` is required: gh-pages otherwise pushes to the current repo's origin,
 * which is in-app.
 */

import { execSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { publish } from 'gh-pages';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const APPS = {
  // Mirrors dmvd's own `predeploy` + `deploy`.
  dmvd: {
    dir: 'apps/dmvd',
    repo: 'git@github.com:Sigfried/dynamic-model-var-docs.git',
  },
  // Mirrors vs-hub's deploy-pages.yml. Its explicit Parquet copy isn't needed
  // here: locally Vite follows the public/data symlink. The `.claude/` folders
  // the build copies in are dropped by gh-pages' dotfiles default.
  'vs-hub': {
    dir: 'apps/vs-hub/frontend',
    repo: 'git@github.com:Sigfried/vs-hub.git',
    spaFallback: true,
    nojekyll: true,
  },
};

const name = process.argv[2];
const app = APPS[name];
if (!app) {
  console.error(`usage: pnpm run deploy:app <${Object.keys(APPS).join('|')}>`);
  process.exit(1);
}

const cwd = join(root, app.dir);
const dist = join(cwd, 'dist');
const sh = cmd => execSync(cmd, { cwd, stdio: 'inherit' });

sh('pnpm build');
// GitHub Pages serves 404.html for unknown paths; a copy of index.html lets
// the client router handle deep links.
if (app.spaFallback) copyFileSync(join(dist, 'index.html'), join(dist, '404.html'));

const sha = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim();
await publish(dist, {
  repo: app.repo,
  message: `Deploy from in-app ${sha}`,
  nojekyll: app.nojekyll ?? false,
});
console.log(`Pushed ${app.dir}/dist to ${app.repo} gh-pages`);
