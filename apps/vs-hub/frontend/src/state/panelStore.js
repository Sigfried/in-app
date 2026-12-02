/*
 * Which FlexibleContainer panels are open, by id ('legend', 'stats-options', …).
 *
 * A module store rather than each panel's own useState so that something
 * outside the panel can open it: the tour opens the Legend at the step that
 * talks about it (`open=legend` in tour-content.md; tourState.js). A panel
 * still closes when it unmounts, as it did when the state was its own.
 */
import { useSyncExternalStore } from 'react';

const shown = new Set();
const listeners = new Set();
let snapshot = [];

export function setPanelShown(id, on) {
  if (on === shown.has(id)) return;
  if (on) shown.add(id);
  else shown.delete(id);
  snapshot = [...shown].sort();
  listeners.forEach(l => l());
}

const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Ids of the open panels, sorted. */
export const useShownPanels = () => useSyncExternalStore(subscribe, () => snapshot);
