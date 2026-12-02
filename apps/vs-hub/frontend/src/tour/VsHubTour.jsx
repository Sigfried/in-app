/*
 * VS-Hub's tours: the in-app-tour provider and layer, the callbacks that let a
 * tour step change the app, and the `Tours` entry point.
 *
 * Must sit inside the router and `ReducerProviders`: a step's change is
 * written through `navigate` and the reducers, as `tourState.js` describes.
 *
 * Anchors: VS-Hub writes `data-tour-id` on every element a step may point at.
 * The content is `tour-content.md`, beside this file.
 */

import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Button from '@mui/material/Button';
import { ProseProvider } from '@sigfried/in-app-markdown';
import { TourLayer, TourMap, TourProvider, useTour } from '@sigfried/in-app-tour';
import { useCids, useCodesetIds, useGraphOptions } from '../state/AppState';
import { setPanelShown, useShownPanels } from '../state/panelStore';
import {
  applyChange, changedParts, graphOptionsFrom, readSnapshot, unwind,
} from './tourState';
import tourMarkdown from './tour-content.md?raw';
import './tour.css';

/** The attribute VS-Hub tags anchorable elements with. */
export const TOUR_TARGET_ATTR = 'data-tour-id';

/**
 * The tour callbacks. Each tour step pushes a frame `{before, after}`; backing
 * up or leaving unwinds frames with `unwind`, which keeps anything the reader
 * changed in the meantime.
 */
function useTourBridge() {
  const navigate = useNavigate();
  const location = useLocation();
  const [codeset_ids, codesetIdsDispatch] = useCodesetIds();
  const [cids, cidsDispatch] = useCids();
  const [graphOptions, graphOptionsDispatch] = useGraphOptions();
  const panels = useShownPanels();

  /*
   * The live state, refreshed every render, and overwritten at once by a
   * write so that two steps in one tick (a fast double click) build on each
   * other rather than both on the render before them.
   */
  const live = useRef();
  live.current = readSnapshot({ pathname: location.pathname, codeset_ids, cids, graphOptions, panels });
  const writers = useRef();
  writers.current = { navigate, codesetIdsDispatch, cidsDispatch, graphOptionsDispatch, graphOptions };
  const frames = useRef([]);

  const write = useCallback((snap) => {
    const w = writers.current;
    const parts = changedParts(live.current, snap);
    if (parts.codeset_ids) w.codesetIdsDispatch({ type: 'set_all', codeset_ids: snap.codeset_ids });
    if (parts.cids) w.cidsDispatch({ type: 'reset', resetValue: snap.cids });
    if (parts.panels) {
      for (const id of new Set([...live.current.panels, ...snap.panels])) {
        setPanelShown(id, snap.panels.includes(id));
      }
    }
    if (parts.graph) w.graphOptionsDispatch({ type: 'reset', resetValue: graphOptionsFrom(snap, w.graphOptions) });
    if (parts.page) {
      /* After the codeset_ids dispatch, which has already rewritten the query
         string: read it from the address bar, not from this render. */
      const search = new URLSearchParams(window.location.search);
      search.delete('codeset_ids');
      snap.codeset_ids.forEach(id => search.append('codeset_ids', String(id)));
      w.navigate({ pathname: snap.page, search: search.toString() });
    }
    live.current = snap;
  }, []);

  const push = useCallback((before, query, replace) => {
    const after = applyChange(before, query, replace);
    frames.current.push({ before, after });
    return after;
  }, []);
  const pop = useCallback((snap) => {
    const f = frames.current.pop();
    return f ? unwind(snap, f.after, f.before) : snap;
  }, []);

  return useMemo(() => ({
    onTourStart: () => { frames.current = []; },
    onPushChange: (query, replace) => write(push(live.current, query, replace)),
    onPopChange: () => write(pop(live.current)),
    onJumpChanges: (changes, pops) => {
      let snap = live.current;
      for (let i = 0; i < pops; i++) snap = pop(snap);
      for (const c of changes) snap = push(snap, c.query, c.replace);
      write(snap);
    },
    onTourEnd: () => {
      let snap = live.current;
      while (frames.current.length) snap = pop(snap);
      write(snap);
    },
  }), [write, push, pop]);
}

export function VsHubTour({ children }) {
  return (
    <ProseProvider>
      <BridgedTourProvider>
        {children}
        <TourLayer />
      </BridgedTourProvider>
    </ProseProvider>
  );
}

function BridgedTourProvider({ children }) {
  const callbacks = useTourBridge();
  return (
    <TourProvider
      markdown={tourMarkdown}
      targetAttr={TOUR_TARGET_ATTR}
      authoringAids={import.meta.env.DEV}
      addressesStorageKey="vs-hub.tour.showAddresses"
      {...callbacks}
    >
      {children}
    </TourProvider>
  );
}

/**
 * The navbar's way in: opens the overview of every tour, which starts one.
 * Hidden when the content declares no tour.
 */
export function ToursButton() {
  const { tours } = useTour();
  const [overview, setOverview] = useState(false);
  if (!tours.length) return null;
  return (
    <>
      <Button
        data-tour-id="tours-button"
        onClick={() => setOverview(true)}
        sx={{ my: 2, color: 'white', display: 'block' }}
      >
        {tours.length === 1 ? 'Tour' : 'Tours'}
      </Button>
      {overview && <TourMap scope="all" onClose={() => setOverview(false)} />}
    </>
  );
}
