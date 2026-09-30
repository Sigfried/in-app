/**
 * `<TourProvider>` — tour state and navigation, and the host callbacks that
 * drive the app as a tour moves.
 *
 * Must sit inside `<ProseProvider>`: it fills the content's `{{kind:arg}}`
 * placeholders with the resolvers found there, refilling when they change.
 *
 * The tour navigates a FLAT list of positions (`tourPositions`) and never
 * handles nesting. Forward pushes a position's `Change:` onto the host's
 * stack; back pops what the position being left pushed. The provider counts
 * frames and never interprets a query, so it never learns what a selection
 * is.
 *
 * Keys, while mounted: `?` opens the tours overview (or ends a running tour),
 * and during a tour Escape ends it and ←/→ step.
 */

import {
  useCallback, useEffect, useMemo, useState, type ReactNode,
} from 'react';
import { fillPlaceholders, useProse, type TextResolver } from '@sigfried/in-app-markdown';
import {
  parseTourContent, tourNames, tourPositions, tourSteps, type TourContent,
} from './content';
import { TourContext, type TourApi } from './tourContext';

/** True when focus is in a text field, so `?` types instead of toggling. */
function isInputFocused(): boolean {
  const el = document.activeElement;
  return el instanceof HTMLInputElement
    || el instanceof HTMLTextAreaElement
    || el?.getAttribute('contenteditable') === 'true';
}

/**
 * Fill `{{kind:arg}}` placeholders everywhere PROSE can appear in the content.
 *
 * Which fields those are is a judgement, not "all strings": the viewer-facing
 * text (descriptions, beat text, the action band, context, interactions, tour
 * blurbs) is filled, while ids, titles, anchors and queries are not. A
 * placeholder in a `Change:` query would be substituting into a URL, and one
 * in an id would break the address tags — neither is a thing to support by
 * accident.
 *
 * Returns the content UNCHANGED when there are no resolvers, so a host that
 * passes none pays nothing and behaves exactly as before.
 */
function resolveText(
  content: TourContent,
  textResolvers: Record<string, TextResolver> | undefined,
): TourContent {
  if (!textResolvers) return content;
  const fill = (s: string) => fillPlaceholders(s, textResolvers);
  const fillOpt = (s: string | undefined) => (s === undefined ? undefined : fill(s));

  const entries = new Map(
    [...content.entries].map(([id, e]) => [id, {
      ...e,
      description: fill(e.description),
      interactions: e.interactions.map(fill),
      action: fillOpt(e.action),
      context: fillOpt(e.context),
      beats: e.beats?.map(b => ({ ...b, description: fillOpt(b.description), action: fillOpt(b.action) })),
    }]),
  );

  return {
    // Sections hold the SAME entry objects as the map, so they are rebuilt
    // from it rather than filled a second time — otherwise a step reached
    // through a section would be a different object from the one the map
    // returns, and identity comparisons between them would silently stop
    // holding.
    sections: content.sections.map(s => ({
      ...s,
      entries: s.entries.map(e => entries.get(e.id) ?? e),
      tourMeta: s.tourMeta && { ...s.tourMeta, description: fill(s.tourMeta.description) },
    })),
    entries,
    tourMeta: new Map(
      [...content.tourMeta].map(([name, m]) => [name, { ...m, description: fill(m.description) }]),
    ),
  };
}

export function TourProvider({
  markdown, onPushChange, onPopChange, onJumpChanges, onTourStart, onTourEnd,
  centerOn, authoringAids = false, skipSections,
  addressesStorageKey = 'in-app-tour.showAddresses', children,
}: {
  /** The content file. */
  markdown: string;
  /**
   * `## ` sections whose `###` headings are prose, not steps. Default
   * `['Format']`. Pass a STABLE array: the content reparses when it changes.
   */
  skipSections?: string[];
  /** localStorage key under which the authoring-aid address toggle remembers itself. */
  addressesStorageKey?: string;
  /**
   * Offer the authoring aids: the popover's content-file address and the Help
   * menu item that toggles it.
   *
   * The HOST decides. dmvd passes "dev build AND not an e2e run" — this
   * package cannot compute that itself,
   * and should not: it ships as an external dependency, and a test harness
   * driving a dev server is exactly the case a bare `import.meta.env.DEV`
   * gets wrong.
   *
   * Defaults to false, so a host that says nothing ships no authoring
   * furniture.
   */
  authoringAids?: boolean;
  /**
   * Push a position's `Change:` query onto the host's state stack.
   *
   * The provider does not know how the host stores its state, and under the
   * stack it does not need to know what a push MEANS either — it counts
   * frames and the host composes them. Without this, steps that need a
   * selection simply show their popover against whatever is on screen.
   *
   * `replace` distinguishes a position authored with `Only:` from one authored
   * with `Change:`: the query is the same shape either way, and the flag says
   * whether it ADDS to the selection or IS the selection. Interpreting it is
   * the host's job — the provider still just counts frames.
   */
  onPushChange?: (query: string, replace?: boolean) => void;
  /**
   * Step the host back one position, undoing whatever the position being LEFT
   * contributed. Called once per `back`, and not on exit — `onTourEnd` does
   * that in one move.
   *
   * This pair REPLACED an apply/read pair that made every step absolute. The
   * provider used to snapshot the viewer's state on entry and feed it back on
   * exit; there is nothing to restore now, because nothing was overwritten.
   */
  onPopChange?: () => void;
  /**
   * Move the host several positions at once, in ONE update.
   *
   * What the tour map needs: jumping from step 2 to step 7 is five pushes, and
   * driving them through `onPushChange` one at a time would make the host
   * publish five times, churning the canvas through four selections nobody
   * asked to see. `pops` first, then `changes` — a jump is only ever one
   * direction, so exactly one of them is non-empty.
   *
   * Optional like the rest: a host that does not implement it simply has no
   * jumping, and `goToStep` falls back to nothing rather than to a loop of
   * single steps that would churn.
   */
  onJumpChanges?: (changes: { query: string; replace?: boolean }[], pops: number) => void;
  /**
   * A tour is beginning: whatever is on screen belongs to the viewer.
   *
   * The provider has to say this out loud rather than let the host infer it
   * from the first push, because a tour whose opening position carries no
   * `Change:` pushes nothing — the first tour in dmvd's content file is exactly
   * that — so "something has been pushed" is not the same question as "a tour
   * is running", and a viewer edit during those opening steps would be filed as
   * nobody's.
   */
  onTourStart?: () => void;
  /**
   * A tour is over, by any exit (done, ✕, Escape, `?`). The host restores the
   * viewer's canvas in one move.
   *
   * This REPLACED unwinding by calling `onPopChange` once per pushed frame,
   * which required the provider to keep a depth count of the host's state — a
   * second view of a fact the host already had.
   */
  onTourEnd?: () => void;
  /**
   * Where an UNANCHORED popover (`Anchor: none`, or an anchor that did not
   * resolve) is centred. Written in the same `kind:arg` grammar as `Anchor:`,
   * so `graph-canvas` means the element tagged `data-help-id="graph-canvas"`.
   *
   * Centring on the whole viewport puts the popover half over the left panel,
   * which the tour is usually talking ABOUT — the reader cannot see what the
   * step refers to. Naming the region the app wants a popover to sit over
   * keeps that decision on the host's side of the seam; the package still
   * knows nothing about what a graph canvas is.
   *
   * Omitted, or resolving to null (region not mounted yet), falls back to the
   * viewport — the previous behaviour exactly.
   */
  centerOn?: string;
  children: ReactNode;
}) {
  /*
   * The host's `{{kind:arg}}` resolvers come from `<ProseProvider>`, which
   * must enclose this one. They may arrive late — a host whose data loads
   * below the providers registers them with `setTextResolvers` — and the
   * content refills when they do.
   */
  const { textResolvers: activeResolvers } = useProse();

  /*
   * Parsed, then FILLED — `{{kind:arg}}` placeholders replaced with whatever
   * the resolvers return.
   *
   * Done here, once, rather than at render: everything downstream (the
   * popover, the tour positions, the address tag that copies a step's text)
   * then sees finished prose and none of it has to know placeholders exist.
   * The parser stays pure — it never calls a resolver — so its tests keep
   * pinning the format rather than the host's data.
   */
  const content = useMemo(
    () => resolveText(parseTourContent(markdown, { skipSections }), activeResolvers),
    [markdown, skipSections, activeResolvers],
  );

  const [tourIndex, setTourIndex] = useState<number | null>(null);
  /**
   * Which tour is running, or about to. `undefined` means the first one in the
   * file, which is what `tourSteps`/`tourPositions` already fall back to.
   *
   * **The provider used to have no such state**, so it always navigated
   * `tourPositions(content)` with no name — the first tour in the file, and
   * only ever that one. The parser has supported named tours since 2026-08-28;
   * nothing could select one, so a second `Tour:` name parsed cleanly, passed
   * every test, and was unreachable. Held here rather than passed to
   * `startTour` alone because the positions the whole provider navigates have
   * to follow it.
   */
  const [tourName, setTourName] = useState<string | undefined>(undefined);
  const [overviewOpen, setOverviewOpen] = useState(false);

  /** Every tour the content file declares, in file order. Drives the Help menu. */
  const tours = useMemo(() => tourNames(content), [content]);
  const positions = useMemo(() => tourPositions(content, tourName), [content, tourName]);
  const stepCount = useMemo(() => tourSteps(content, tourName).length, [content, tourName]);

  /*
   * Authoring aid. Available only when the
   * host passes `authoringAids`; see that prop.
   *
   * Persisted because editing help-content.md hot-reloads this provider, and a
   * flag that reset on every save would be off for most of an authoring
   * session -- which is the only session it exists for. `?ids=1` seeds it too,
   * so a link can arrive with ids already showing.
   *
   * Both reads are guarded: `localStorage` throws in a browser set to block
   * site data, and this is an authoring convenience, not something worth
   * taking the app down for.
   */
  const [showAddresses, setShowAddresses] = useState(() => {
    if (!authoringAids) return false;
    try {
      if (new URLSearchParams(window.location.search).get('ids') === '1') return true;
      if (new URLSearchParams(window.location.search).get('ids') === '0') return false;
      /*
       * ON by default in dev (Siggie, 2026-09-08). The only reason to turn it
       * off is to see exactly what a popover looks like without the authoring
       * furniture, which is the rarer need — so an unset key means on, and
       * only an explicit '0' means off.
       */
      return window.localStorage.getItem(addressesStorageKey) !== '0';
    } catch {
      return authoringAids;
    }
  });
  /* `authoringAids` gates the live value, not just the initial one: the
     initializer runs once, so a host that flipped the prop would otherwise
     keep showing addresses. */
  const addressesOn = authoringAids && showAddresses;
  const toggleAddresses = useCallback(() => {
    setShowAddresses(v => {
      const next = !v;
      try {
        window.localStorage.setItem(addressesStorageKey, next ? '1' : '0');
      } catch { /* blocked site data: the toggle still works for this session */ }
      return next;
    });
  }, [addressesStorageKey]);

  /*
   * The provider used to keep a `depth` ref — how many frames it had pushed and
   * not popped — so that `endTour` could unwind by calling `onPopChange` that
   * many times. It is gone: the host is told when the tour ENDS and restores
   * the viewer's canvas in one move, so the provider no longer keeps a count of
   * the host's own state. (Second view of one fact; see
   * `tourStateStack.ts`'s header.)
   */

  /**
   * Move to a position, pushing its `Change:` onto the host's stack.
   *
   * Forward only — `back` is `prevStep`, which pops instead. Under the old
   * absolute model both directions did the same thing (apply the target's full
   * state), which is why this function used to be the whole of navigation.
   *
   * A position with no `Change:` field pushes NOTHING and so has no frame to
   * pop. That is inheritance: it lets a multi-beat step avoid repeating a long
   * `sel=` on every beat. Distinct from an EMPTY `Change:`, which pushes an
   * empty frame — a step that deliberately changes nothing but still occupies
   * a slot on the stack, so `back` into it is symmetric.
   */
  const goTo = useCallback((i: number) => {
    const pos = positions[i];
    if (!pos) return;
    setTourIndex(i);
    if (pos.change != null && onPushChange) onPushChange(pos.change, pos.replace);
  }, [positions, onPushChange]);

  /**
   * Move back a position, popping whatever the position we are LEAVING pushed.
   *
   * The asymmetry with `goTo` is the point of the whole design: forward adds,
   * back removes what was added, and anything the viewer did in between is
   * neither. A position that pushed nothing pops nothing, so back through an
   * inheriting beat lands exactly where forward through it did.
   */
  const goBack = useCallback((i: number) => {
    const leaving = positions[i + 1];
    if (leaving?.change != null && onPopChange) onPopChange();
    const pos = positions[i];
    if (!pos) return;
    setTourIndex(i);
  }, [positions, onPopChange]);

  /**
   * Jump to any position in the running tour, in one move. What the map does.
   *
   * **Why this is not `goTo` in a loop.** `goTo` pushes one change and renders;
   * looping it walks the canvas through every intermediate selection. The host
   * gets the whole run instead and applies it as one update.
   *
   * Direction decides the shape. Forward, the positions BETWEEN here and there
   * contribute their changes — a position with no `Change:` contributes
   * nothing, which is inheritance working exactly as it does one step at a
   * time. Backward, the positions being LEFT are popped, on the same rule
   * `goBack` uses: a position that pushed nothing pops nothing.
   *
   * Landing on the target's own position is a push like any other, so the
   * forward run INCLUDES it and the backward run does not pop it.
   */
  const goToStep = useCallback((i: number) => {
    if (tourIndex === null || i === tourIndex) return;
    const pos = positions[i];
    if (!pos) return;
    /*
     * No host handler, no jump — deliberately, rather than moving the popover
     * anyway. A tour is the popover and the canvas together; advancing one
     * without the other lands on a step whose copy describes a diagram that
     * was never drawn, which is worse than the button doing nothing.
     */
    if (!onJumpChanges) return;
    if (i > tourIndex) {
      const changes = positions.slice(tourIndex + 1, i + 1)
        .filter(p => p.change != null)
        .map(p => ({ query: p.change!, replace: p.replace }));
      onJumpChanges(changes, 0);
    } else {
      const pops = positions.slice(i + 1, tourIndex + 1)
        .filter(p => p.change != null).length;
      onJumpChanges([], pops);
    }
    setTourIndex(i);
  }, [tourIndex, positions, onJumpChanges]);

  /**
   * Start a tour, by name. No name runs the first tour in the file.
   *
   * **It does not call `goTo(0)`.** `goTo` reads the `positions` memo through
   * its closure, and when this call is also CHANGING which tour is running,
   * that memo still holds the outgoing tour's positions — React has not
   * re-rendered yet. Routing the opening step through it would push the wrong
   * tour's first `Change:` and open on the wrong entry. So the first position
   * is computed here, from the name being switched to, and `goTo` is left for
   * the moves that happen once `positions` is settled.
   *
   * An empty tour (a name with no steps, or a content file with none) sets the
   * name and stops, with `startTour` a visible no-op rather than a half-entered
   * tour. See TASKS `nav-guards` for the silent-`goTo` case this deliberately
   * does not paper over.
   */
  const startTour = useCallback((name = tourNames(content)[0], at = 0) => {
    /*
     * The default is resolved HERE, not left for `tourSteps` to fall back on.
     * It used to be passed through as `undefined`: the steps still came out
     * right (the parser defaults to the first tour), but `tourName` stayed
     * undefined for the whole run, so anything keyed on it — the tour label
     * above the popover title, the map's "current tour" — went missing for
     * exactly the two ways a reader starts the first tour: `?` and `?tour=`.
     * Noticed 2026-09-10: "when i invoke tour 1 using `?`, i don't get the
     * abbreviation titles at top".
     */
    setTourName(name);
    const all = tourPositions(content, name);
    /*
     * `at` deep-links to a later step, for the Overview map's "start this tour
     * THERE". It is applied here, for exactly the reason the opening position
     * is: everything downstream of this call reads the `positions` memo, which
     * still holds the OUTGOING tour until React re-renders.
     *
     * The first attempt lived in the map and deferred with
     * `requestAnimationFrame(() => goToStep(i))` after `startTour`. That never
     * worked: the deferred closure captured the PRE-start `goToStep`, whose
     * `tourIndex` was still null, so it returned at its own guard and the jump
     * vanished silently. Found 2026-09-08 while tracing a different dead-click.
     *
     * Out of range clamps to the opening rather than refusing: a stale deep
     * link should start the tour, not nothing.
     */
    const start = Math.min(Math.max(at, 0), Math.max(all.length - 1, 0));
    const first = all[start];
    if (!first) return;
    /*
     * Announced BEFORE the first push, and unconditionally: what is on the
     * canvas at this instant is the viewer's, and the host has to have that
     * recorded before a step adds to it. Not an entry snapshot in the old sense
     * — nothing is restored from it on exit; it is simply the host learning
     * which half of the selection is whose.
     */
    onTourStart?.();
    setTourIndex(start);
    /*
     * Deep-linking replays every change up to the target, not just its own:
     * a step's canvas is what the steps before it built, and a step whose own
     * `Change:` is absent inherits entirely. Same fold `goToStep` uses, and
     * the host applies it as one update.
     */
    const changes = all.slice(0, start + 1)
      .filter(p => p.change != null)
      .map(p => ({ query: p.change!, replace: p.replace }));
    if (start > 0 && onJumpChanges) onJumpChanges(changes, 0);
    else if (first.change != null && onPushChange) onPushChange(first.change, first.replace);
  }, [content, onPushChange, onJumpChanges, onTourStart]);

  /**
   * Ending the tour unwinds every frame it still has pushed.
   *
   * This REPLACED a snapshot-and-restore. Restoring an entry snapshot put the
   * viewer back where they started but threw away anything they did during the
   * tour — the thing the yellow "your changes will be discarded" warning was
   * apologising for. Unwinding removes only what the tour added, so a mid-tour
   * edit is simply still there afterwards.
   *
   * Runs on every exit path (done, ✕, Escape, `?`): they are the same event
   * from the viewer's side, and any one of them that skipped the unwind would
   * strand the tour's selections in their canvas.
   */
  const endTour = useCallback(() => {
    setTourIndex(null);
    /*
     * The NAME goes too, or "which tour is running" answers a tour that ended.
     *
     * It survived every exit until 2026-09-08, harmlessly while the only
     * reader was the popover (which does not render outside a tour anyway).
     * The tour map reads it to decide whether a clicked step needs
     * `startTour` first or is a jump within the running tour — so a stale
     * name sent every step of the last tour down the jump path, into a
     * `goToStep` that returns immediately on `tourIndex === null`. The map
     * closed and no tour began: Siggie, *"clicking a step just dismisses the
     * overview map but brings up no tour"*.
     */
    setTourName(undefined);
    onTourEnd?.();
  }, [onTourEnd]);

  const nextStep = useCallback(() => {
    if (tourIndex === null) return;
    if (tourIndex + 1 >= positions.length) endTour();
    else goTo(tourIndex + 1);
  }, [tourIndex, positions.length, goTo, endTour]);
  const prevStep = useCallback(() => {
    if (tourIndex !== null && tourIndex > 0) goBack(tourIndex - 1);
  }, [tourIndex, goBack]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      /*
       * `?` opens the tours Overview (Siggie, 2026-09-10: "instead of having
       * ? bring up tour 1 have it bring up the tour overview"); a second `?`
       * closes it. Until then it started the first tour (2026-08-28), which
       * was right when there was one tour and wrong once there were five: the
       * reader pressing `?` wants to see what walks exist, not be dropped
       * into whichever is first in the file.
       *
       * During a tour `?` still ENDS it, matching Escape — a toggle, so the
       * key never restarts a tour in progress.
       */
      if (e.key === '?' && !isInputFocused()) {
        e.preventDefault();
        if (tourIndex === null) setOverviewOpen(v => !v); else endTour();
        return;
      }
      if (tourIndex === null) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        endTour();
        return;
      }
      if (e.key === 'ArrowRight') { e.preventDefault(); nextStep(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); prevStep(); }
    }
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [tourIndex, endTour, nextStep, prevStep]);

  const api = useMemo<TourApi>(() => ({
    tourIndex, startTour, endTour, nextStep, prevStep, goToStep,
    positions, position: tourIndex === null ? undefined : positions[tourIndex],
    stepCount, tours, tourName, tourMeta: content.tourMeta,
    overviewOpen, setOverviewOpen,
    authoringAids, showAddresses: addressesOn, toggleAddresses,
    content,
    ...(centerOn ? { centerOn } : {}),
  }), [tourIndex, startTour, endTour, nextStep, prevStep, goToStep, positions,
       stepCount, tours, tourName, overviewOpen, authoringAids, addressesOn,
       toggleAddresses, content, centerOn]);

  return <TourContext.Provider value={api}>{children}</TourContext.Provider>;
}
