/*
 * What a tour step's `Change:` / `Only:` query means in VS-Hub, as pure
 * functions over a SNAPSHOT of the state a tour can touch.
 *
 * The tour package never interprets a query (in-app-tour FORMAT.md, "Changing
 * the app"); this file is VS-Hub's side of that seam. Some of the state is in
 * the URL (the page and `codeset_ids`), some in sessionStorage reducers
 * (`cids`, `graphOptions`) and some in panelStore (which panels are open), so
 * a query is not simply a URL to navigate to: it
 * is read here into a snapshot, and `useTourBridge` writes the snapshot back
 * through the router and the reducers.
 *
 * Vocabulary (keys may be combined, `&`-separated):
 *
 *   page=cset-comparison      the route, with or without the leading slash
 *   codeset_ids=123,456       concept sets: ADDED by `Change:`, the exact
 *                             selection under `Only:`
 *   cids=789                  added concepts, the same way
 *   hide=zeroRecord,standard  concept groups to hide in the comparison table
 *   show=rxNormExtension      ...or to show (graphOptions.specialConceptTreatment)
 *   nested=0 | 1              indented hierarchy or flat list
 *   expandAll=0 | 1           expand every row
 *   open=legend               open panels (FlexibleContainer ids)
 *   close=legend              ...or close them
 */

import { isEqual } from 'lodash';

const LIST_KEYS = ['codeset_ids', 'cids'];
const BOOL_KEYS = ['nested', 'expandAll'];
/** The concept groups `hide=`/`show=` may name; from `graphOptionsInitialState`. */
export const TREATMENT_GROUPS = [
  'addedCids', 'definitionConcepts', 'nonDefinitionConcepts', 'standard',
  'classification', 'nonStandard', 'zeroRecord', 'rxNormExtension',
  'allButFirstOccurrence',
];

/** The state a tour can touch, read from the live app. */
export function readSnapshot({ pathname, codeset_ids, cids, graphOptions, panels }) {
  return {
    page: pathname,
    panels: [...(panels ?? [])].sort(),
    codeset_ids: (codeset_ids ?? []).map(Number),
    cids: (cids ?? []).map(Number),
    nested: graphOptions?.nested,
    expandAll: graphOptions?.expandAll,
    treatment: { ...(graphOptions?.specialConceptTreatment ?? {}) },
  };
}

/**
 * Parse a query into its operations, and report what it could not read.
 * Exported so a content test can reject a step written in words VS-Hub does
 * not understand, instead of the tour silently doing nothing at that step.
 */
export function parseChange(query) {
  const ops = {};
  const problems = [];
  const params = new URLSearchParams(query ?? '');
  for (const [key, raw] of params) {
    const value = raw.trim();
    if (key === 'page') {
      ops.page = value.startsWith('/') ? value : `/${value}`;
    } else if (LIST_KEYS.includes(key)) {
      const ids = value ? value.split(',').map(Number) : [];
      if (ids.some(Number.isNaN)) problems.push(`${key}=${value}: not a list of numbers`);
      ops[key] = ids;
    } else if (BOOL_KEYS.includes(key)) {
      if (!['0', '1'].includes(value)) problems.push(`${key}=${value}: expected 0 or 1`);
      ops[key] = value === '1';
    } else if (key === 'open' || key === 'close') {
      for (const id of value.split(',').filter(Boolean)) (ops.panels ??= {})[id] = key === 'open';
    } else if (key === 'hide' || key === 'show') {
      for (const group of value.split(',').filter(Boolean)) {
        if (!TREATMENT_GROUPS.includes(group)) problems.push(`${key}=${group}: unknown concept group`);
        (ops.treatment ??= {})[group] = key === 'hide' ? 'hidden' : 'shown';
      }
    } else {
      problems.push(`${key}: not a VS-Hub tour parameter`);
    }
  }
  return { ops, problems };
}

/** The snapshot after a step's query: `replace` is `Only:`. */
export function applyChange(snap, query, replace = false) {
  const { ops, problems } = parseChange(query);
  if (problems.length) console.warn('tour Change: ignored', problems);
  const next = { ...snap, treatment: { ...snap.treatment, ...ops.treatment } };
  if (ops.page) next.page = ops.page;
  for (const key of LIST_KEYS) {
    if (!ops[key]) continue;
    next[key] = replace ? ops[key] : [...snap[key], ...ops[key].filter(id => !snap[key].includes(id))];
  }
  for (const key of BOOL_KEYS) if (key in ops) next[key] = ops[key];
  if (ops.panels) {
    const panels = new Set(snap.panels);
    for (const [id, on] of Object.entries(ops.panels)) {
      if (on) panels.add(id);
      else panels.delete(id);
    }
    next.panels = [...panels].sort();
  }
  return next;
}

/** Every field a snapshot holds, flattened, so each can be compared alone. */
function fields(snap) {
  const { treatment, ...rest } = snap;
  return {
    ...rest,
    ...Object.fromEntries(Object.entries(treatment).map(([k, v]) => [`treatment.${k}`, v])),
  };
}

function unflatten(flat) {
  const snap = { treatment: {} };
  for (const [k, v] of Object.entries(flat)) {
    if (k.startsWith('treatment.')) snap.treatment[k.slice('treatment.'.length)] = v;
    else snap[k] = v;
  }
  return snap;
}

/**
 * Undo one step, keeping whatever the reader changed since: each field goes
 * back to `before` only if it still holds what the step set (`after`).
 *
 * This is what lets a reader poke at the app mid-tour without the tour
 * clobbering it on the way out, which is the contract `onPopChange` and
 * `onTourEnd` promise in the tour package.
 */
export function unwind(live, after, before) {
  const l = fields(live);
  const a = fields(after);
  const b = fields(before);
  const out = { ...l };
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (isEqual(l[k], a[k])) out[k] = b[k];
  }
  return unflatten(out);
}

/** The graphOptions a snapshot describes, on top of the live ones (which keep `specificPaths`). */
export function graphOptionsFrom(snap, graphOptions) {
  const out = {
    ...graphOptions,
    specialConceptTreatment: { ...graphOptions.specialConceptTreatment, ...snap.treatment },
  };
  for (const key of BOOL_KEYS) {
    if (snap[key] === undefined) delete out[key];
    else out[key] = snap[key];
  }
  return out;
}

/** Which parts of the app a write has to touch. */
export function changedParts(from, to) {
  const graphFields = [...BOOL_KEYS, 'treatment'];
  return {
    page: from.page !== to.page,
    codeset_ids: !isEqual(from.codeset_ids, to.codeset_ids),
    cids: !isEqual(from.cids, to.cids),
    panels: !isEqual(from.panels, to.panels),
    graph: graphFields.some(k => !isEqual(from[k], to[k])),
  };
}
