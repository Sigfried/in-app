import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, test, expect } from 'vitest';
import { parseTourContent, tourNames, tourPositions } from '@sigfried/in-app-tour';
import { parseChange } from './tourState';

const markdown = readFileSync(resolve(__dirname, 'tour-content.md'), 'utf8');
const content = parseTourContent(markdown);
const entries = [...content.entries.values()];
/** Every place a change is written: steps, and beats within them. */
const changes = entries.flatMap(e => [e, ...(e.beats ?? [])]
  .filter(x => x.change !== undefined)
  .map(x => ({ at: e.id, change: x.change, action: x.action })));

describe('tour-content.md', () => {
  test('parses without problems', () => {
    expect(content.problems ?? []).toEqual([]);
  });

  test('every tour has metadata, and every metadata block a tour', () => {
    expect(tourNames(content).sort()).toEqual([...content.tourMeta.keys()].sort());
  });

  test('every tour has steps', () => {
    for (const name of tourNames(content)) {
      expect(tourPositions(content, name).length, name).toBeGreaterThan(0);
    }
  });

  test('every Change: is in the vocabulary tourState.js reads', () => {
    // `Only:` lands in `change` too, with `replace` set.
    expect(changes.map(c => c.at)).toEqual(['picking-sets', 'comparison', 'legend', 'hierarchy', 'hide-zero']);
    for (const { at, change } of changes) {
      expect(parseChange(change).problems, at).toEqual([]);
    }
  });

  test('every Change: that changes something says so in an Action:', () => {
    for (const { at, change, action } of changes) {
      if (change) expect(action, at).toBeTruthy();
    }
  });
});
