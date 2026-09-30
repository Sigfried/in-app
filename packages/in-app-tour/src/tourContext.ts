/**
 * The tour context and its hook, kept out of `TourProvider.tsx` so that file
 * exports only a component — Fast Refresh cannot hot-reload a module that
 * mixes components with other exports.
 */

import { createContext, useContext } from 'react';
import type { TourContent, TourMeta, TourPosition } from './content';

export interface TourApi {
  /**
   * Index into `positions`, or null when no tour is running. This counts
   * BEATS, not steps: a four-step tour whose third step has three beats has
   * six positions. The displayed counter comes from `position.step`.
   */
  tourIndex: number | null;
  /**
   * Start a tour by name; no name runs the first one in the file.
   *
   * The name is one of `tours`. An unknown name yields an empty tour and so
   * starts nothing — it cannot half-enter.
   *
   * `at` deep-links to a position other than the opening one, replaying every
   * change up to it — what the Overview map's "start this tour there" needs.
   * It belongs here rather than in a `startTour` + `goToStep` pair because
   * everything outside this call reads a `positions` memo that still holds the
   * OUTGOING tour until React re-renders. Out of range clamps to the opening.
   */
  startTour: (tour?: string, at?: number) => void;
  endTour: () => void;
  /** Every tour in the content file, in file order. The Help menu lists these. */
  tours: string[];
  /**
   * A one-line description per tour, from the `TourMetadata:` block in the
   * section that declares it. Missing for a tour whose section carries none —
   * the chooser then shows the name alone.
   */
  tourMeta: Map<string, TourMeta>;
  /** Which tour is running, or undefined for the file's first. */
  tourName: string | undefined;
  /**
   * The all-tours Overview (TourMap scope "all"). Held here rather than in the
   * chooser so the `?` shortcut can open it (Siggie, 2026-09-10: "instead of
   * having ? bring up tour 1 have it bring up the tour overview").
   */
  overviewOpen: boolean;
  setOverviewOpen: (open: boolean) => void;
  nextStep: () => void;
  prevStep: () => void;
  /**
   * Jump to any position in the running tour, in one move — what the tour map
   * clicks. Index into `positions`, like `tourIndex`.
   *
   * A no-op outside a tour, and for a host that did not pass `onJumpChanges`
   * (the popover moves but the canvas would not follow, so it does not move
   * either).
   */
  goToStep: (i: number) => void;
  /**
   * Every navigable position in the tour, flattened by the parser. The
   * mechanism navigates this list and never handles nesting; `back` is
   * `positions[i - 1]`, reached by POPPING what the position being left
   * pushed rather than by re-applying anything.
   */
  positions: TourPosition[];
  /** The position now showing, or undefined outside a tour. */
  position: TourPosition | undefined;
  /** Total number of tour STEPS, for the `4.2 / 6` counter's denominator. */
  stepCount: number;
  /**
   * Whether the host offers the authoring aids at all — today, the popover's
   * content-file address and the menu item that toggles it.
   *
   * ⚠️ **The host decides this**, via `<TourProvider authoringAids>`. This
   * package ships as an external dependency, so the consuming app's build
   * environment is not its to read — and "is this a dev build" is the wrong
   * question anyway, since the e2e suite drives a dev server.
   */
  authoringAids: boolean;
  /**
   * Whether popovers are currently showing their content-file address. False
   * whenever `authoringAids` is. TEMPORARY.
   */
  showAddresses: boolean;
  /** Flip `showAddresses` and remember it. TEMPORARY. */
  toggleAddresses: () => void;
  /** The parsed content file, placeholders filled. */
  content: TourContent;
  /**
   * Where an UNANCHORED popover centres, as an anchor string, or undefined for
   * the viewport. Set by `<TourProvider centerOn={...}>`; measured by
   * `<AnchoredPopover>` at render.
   */
  centerOn?: string;
}

/** Exported so a test can supply a stub API; hosts use `<TourProvider>`. */
export const TourContext = createContext<TourApi | null>(null);

export function useTour(): TourApi {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error('useTour must be used inside <TourProvider>');
  return ctx;
}
