/**
 * Read a shared package's source file by PACKAGE NAME, for the tests that pin
 * CSS rules and source invariants jsdom cannot observe.
 *
 * Resolved through the package rather than by a relative path out of this
 * app, which would break when dmvd is split back out of the monorepo.
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const require = createRequire(import.meta.url);

export function packageSource(pkg: string, file: string): string {
  const root = dirname(require.resolve(`${pkg}/package.json`));
  return readFileSync(resolve(root, file), 'utf8');
}
