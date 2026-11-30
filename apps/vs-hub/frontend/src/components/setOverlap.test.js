import { describe, test, expect } from 'vitest';
import { computeOverlaps, glyphSegments, overlapStats, refLetter } from './setOverlap';

describe('refLetter', () => {
  test('A..Z then AA', () => {
    expect([0, 1, 25, 26, 27].map(refLetter)).toEqual(['A', 'B', 'Z', 'AA', 'AB']);
  });
});

describe('overlapStats', () => {
  test('directional shares and Jaccard', () => {
    const s = overlapStats(100, 1000, 100); // ref inside row
    expect(s).toMatchObject({ union: 1000, inRef: 0.1, ofRef: 1, jaccard: 0.1 });
  });
  test('empty sets give zeros, not NaN', () => {
    expect(overlapStats(0, 0, 0)).toMatchObject({ inRef: 0, ofRef: 0, jaccard: 0 });
  });
});

describe('glyphSegments', () => {
  test('proportional when nothing is tiny', () => {
    expect(glyphSegments(overlapStats(60, 60, 20), 100)).toEqual([40, 20, 40]);
  });
  test('tiny ref still visible, total stays at width', () => {
    const [refOnly, both, rowOnly] = glyphSegments(overlapStats(63, 6385, 63), 60);
    expect(refOnly).toBe(0);
    expect(both).toBeGreaterThan(1.9);
    expect(both + rowOnly).toBeCloseTo(60);
  });
  test('disjoint has no shared segment', () => {
    expect(glyphSegments(overlapStats(10, 30, 0), 40)).toEqual([10, 0, 30]);
  });
});

describe('computeOverlaps', () => {
  test('counts shared members per ref', () => {
    const refs = [
      { key: 'A', members: new Set([1, 2, 3]) },
      { key: '∪', members: new Set([1, 2, 3, 4]) },
    ];
    const out = computeOverlaps(refs, { 9: [2, 4] }, { 9: 10, 8: 5 });
    expect(out[9].A).toMatchObject({ shared: 1, refSize: 3, rowSize: 10 });
    expect(out[9]['∪']).toMatchObject({ shared: 2, refSize: 4 });
    expect(out[8].A.shared).toBe(0);
  });
});
