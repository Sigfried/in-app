/**
 * The help-mode context and its hook, kept out of HelpProvider.tsx so that
 * file exports only a component — Fast Refresh cannot hot-reload a module
 * that mixes components with other exports.
 *
 * This is dmvd's context-help REMAINDER after the tour moved to
 * `@sigfried/in-app-tour`: help mode, hint dots and the single-entry popover
 * the Help menu opens. It becomes `@sigfried/in-app-help` later (PLAN §6).
 */

import { createContext, useContext } from 'react';

/**
 * Help MODE is off; the tour is not.
 *
 * Turned off 2026-08-27 after Siggie reviewed it (the whole help system was
 * written before the tour work and never reviewed). It was not one bug but a
 * cluster, several of them structural — see §6 "Help mode"
 * of docs/PLAN.md (in the monorepo root) for the full list and the fix plan.
 *
 * NOTHING is deleted: every entry, anchor and popover still works, and the
 * tour reads the same registry. This flag only removes the way IN to
 * help mode — the `help mode` toggle and the `?` shortcut. Set it back to
 * true to get the mode back exactly as it was, which is the point: the fixes
 * are worth doing, just not before the tour ships.
 */
export const HELP_MODE_ENABLED = false;

/**
 * The attribute dmvd writes on every element help or a tour may point at. The
 * packages take its NAME (`targetAttr`) and never assume one.
 */
export const HELP_TARGET_ATTR = 'data-help-id';

/**
 * dmvd's preferred-side hint for the popovers: below a box in an LR diagram
 * (`data-graph-direction="RIGHT"` on the canvas), where the graph grows
 * rightwards and "beside" is where the next box will be laid out.
 * `closest()` because the question is whether the element is INSIDE that
 * canvas, which stays right for a box scrolled out of view.
 */
export function preferBelow(anchorEl: Element): boolean {
  return anchorEl.closest('[data-graph-direction]')
    ?.getAttribute('data-graph-direction') === 'RIGHT';
}

export interface HelpApi {
  helpMode: boolean;
  toggleHelpMode: () => void;
  exitHelpMode: () => void;
  /** The help entry whose popover is open, or null. Never a tour step. */
  activeId: string | null;
  /**
   * Open one entry's popover. Callers must not offer this while a tour runs:
   * a tour and a help popover are never open together, and the app enforces
   * it by disabling its entry points (PLAN §3.2).
   */
  showEntry: (id: string) => void;
  dismissEntry: () => void;
}

export const HelpContext = createContext<HelpApi | null>(null);

export function useHelp(): HelpApi {
  const ctx = useContext(HelpContext);
  if (!ctx) throw new Error('useHelp must be used inside <HelpProvider>');
  return ctx;
}
