/**
 * The help context and its hook, kept out of HelpProvider.tsx so that file
 * exports only a component — Fast Refresh cannot hot-reload a module that
 * mixes components with other exports.
 */

import { createContext, useContext } from 'react';
import type { HelpAnchor, HelpContent, TourMeta, TourPosition } from './parseHelpContent';

/**
 * Help MODE is off; the tour is not.
 *
 * Turned off 2026-08-27 after Siggie reviewed it (the whole help system was
 * written before the tour work and never reviewed). It was not one bug but a
 * cluster, several of them structural — see §6 "Help mode"
 * of docs/HELP_PACKAGE_PLAN.md for the full list and the fix plan.
 *
 * NOTHING is deleted: every entry, anchor and popover still works, and the
 * tour reads the same registry. This flag only removes the way IN to
 * help mode — the `help mode` toggle and the `?` shortcut. Set it back to
 * true to get the mode back exactly as it was, which is the point: the fixes
 * are worth doing, just not before the tour ships.
 */
export const HELP_MODE_ENABLED = false;

export interface HelpApi {
  helpMode: boolean;
  toggleHelpMode: () => void;
  exitHelpMode: () => void;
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
   * ⚠️ **The host decides this**, via `<HelpProvider authoringAids>`. This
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
  content: HelpContent;
  activeId: string | null;
  showEntry: (id: string) => void;
  dismissEntry: () => void;
  /**
   * Resolve an anchor to the element it names: one `querySelector` for the
   * `data-help-id` the host wrote at its own render site.
   */
  resolveAnchor: (anchor: HelpAnchor | undefined) => Element | null;
  /**
   * Rect of the region an UNANCHORED popover centres on, measured now, or null
   * to centre on the viewport. Set by `<HelpProvider centerOn={...}>`.
   */
  centerRect: () => DOMRect | null;
}

export const HelpContext = createContext<HelpApi | null>(null);

export function useHelp(): HelpApi {
  const ctx = useContext(HelpContext);
  if (!ctx) throw new Error('useHelp must be used inside <HelpProvider>');
  return ctx;
}

