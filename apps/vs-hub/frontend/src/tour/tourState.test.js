import { describe, test, expect } from 'vitest';
import {
  applyChange, changedParts, graphOptionsFrom, parseChange, readSnapshot, unwind,
} from './tourState';
import { graphOptionsInitialState } from '../state/GraphState';

const base = readSnapshot({
  pathname: '/OMOPConceptSets',
  codeset_ids: [1],
  cids: [],
  graphOptions: graphOptionsInitialState,
});

describe('parseChange', () => {
  test('reads every key in the vocabulary', () => {
    const { ops, problems } = parseChange(
      'page=cset-comparison&codeset_ids=2,3&cids=9&hide=zeroRecord&show=rxNormExtension&nested=0&expandAll=1');
    expect(problems).toEqual([]);
    expect(ops).toEqual({
      page: '/cset-comparison',
      codeset_ids: [2, 3],
      cids: [9],
      treatment: { zeroRecord: 'hidden', rxNormExtension: 'shown' },
      nested: false,
      expandAll: true,
    });
  });

  test('reports what it cannot read rather than ignoring it silently', () => {
    const { problems } = parseChange('sel=x&hide=zero&nested=yes&codeset_ids=a');
    expect(problems).toHaveLength(4);
  });
});

describe('applyChange', () => {
  test('Change: adds concept sets; Only: replaces them', () => {
    expect(applyChange(base, 'codeset_ids=2,1').codeset_ids).toEqual([1, 2]);
    expect(applyChange(base, 'codeset_ids=2', true).codeset_ids).toEqual([2]);
  });

  test('leaves what the query does not mention', () => {
    const next = applyChange(base, 'hide=zeroRecord');
    expect(next.page).toBe('/OMOPConceptSets');
    expect(next.codeset_ids).toEqual([1]);
    expect(next.treatment.zeroRecord).toBe('hidden');
    expect(next.treatment.standard).toBe('shown');
  });
});

describe('panels', () => {
  test('open= and close= add and remove panel ids', () => {
    const opened = applyChange(base, 'open=legend,stats-options');
    expect(opened.panels).toEqual(['legend', 'stats-options']);
    expect(applyChange(opened, 'close=legend').panels).toEqual(['stats-options']);
    expect(changedParts(base, opened).panels).toBe(true);
  });

  test('backing up closes a panel the step opened, unless the reader closed it', () => {
    const after = applyChange(base, 'open=legend');
    expect(unwind(after, after, base).panels).toEqual([]);
    const live = { ...after, panels: ['legend', 'stats-options'] };
    expect(unwind(live, after, base).panels).toEqual(['legend', 'stats-options']);
  });
});

describe('unwind', () => {
  test('puts back what the step set', () => {
    const after = applyChange(base, 'page=cset-comparison&codeset_ids=2&hide=zeroRecord');
    expect(unwind(after, after, base)).toEqual(base);
  });

  test("keeps what the reader changed after the step", () => {
    const after = applyChange(base, 'page=cset-comparison&hide=zeroRecord');
    // The reader flips zero-record concepts back on, then the tour backs up.
    const live = { ...after, treatment: { ...after.treatment, zeroRecord: 'shown' }, nested: false };
    const back = unwind(live, after, base);
    expect(back.page).toBe('/OMOPConceptSets');   // the tour's, undone
    expect(back.nested).toBe(false);               // the reader's, kept
    expect(back.treatment.zeroRecord).toBe('shown');
  });
});

describe('writing a snapshot back', () => {
  test('graphOptionsFrom keeps fields a snapshot does not hold', () => {
    const live = { ...graphOptionsInitialState, specificPaths: { '/1/2': 'expand' } };
    const out = graphOptionsFrom(applyChange(base, 'nested=0'), live);
    expect(out.nested).toBe(false);
    expect(out.specificPaths).toEqual({ '/1/2': 'expand' });
  });

  test('changedParts names only what differs', () => {
    expect(changedParts(base, applyChange(base, 'hide=standard')))
      .toEqual({ page: false, codeset_ids: false, cids: false, panels: false, graph: true });
  });
});
