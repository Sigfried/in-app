/**
 * Context help: help mode and the single-entry popover, over the content the
 * tour already parsed.
 *
 * This is what stayed in dmvd when the tour moved to `@sigfried/in-app-tour`
 * (PLAN §3.1). It becomes `@sigfried/in-app-help` later (PLAN §6), which is
 * also when its known defects get fixed. Must sit inside `<TourProvider>`: it
 * reads the parsed, placeholder-filled `content` from there rather than
 * parsing the file a second time. That dependency is temporary.
 *
 *  - **help mode** — every anchor is marked; click any; self-directed.
 *    Switched off (`HELP_MODE_ENABLED`).
 *  - **the Help menu's popover** — one entry, opened by `showEntry`. With help
 *    mode off, this is the only way into a help-only entry.
 *
 * A tour and a help popover are two popovers now. Picking a help entry ends a
 * running tour, and starting a tour closes the help popover and leaves help
 * mode, so the two are never on screen together.
 *
 * Kept from the icd11-playground original because they are real edge cases:
 * capture-phase click interception (so a help click doesn't fall through and
 * actually operate the app), two-stage Escape (close the popover, then leave
 * the mode), and exit-on-window-blur.
 */

import {
  useCallback, useEffect, useMemo, useState, type ReactNode,
} from 'react';
import { useTour } from '@sigfried/in-app-tour';
import { HelpContext, HELP_MODE_ENABLED, type HelpApi } from './helpContext';

export function HelpProvider({ children }: { children: ReactNode }) {
  const { tourIndex, endTour } = useTour();
  const [helpMode, setHelpMode] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  const exitHelpMode = useCallback(() => {
    setHelpMode(false);
    setActiveId(null);
  }, []);
  const dismissEntry = useCallback(() => setActiveId(null), []);
  const showEntry = useCallback((id: string) => {
    if (tourIndex !== null) endTour();
    setActiveId(id);
  }, [tourIndex, endTour]);

  // A tour starting takes the screen: close the help popover and leave the mode.
  useEffect(() => {
    if (tourIndex !== null) { setHelpMode(false); setActiveId(null); }
  }, [tourIndex]);

  const toggleHelpMode = useCallback(() => {
    // Leaving a tour this way is still leaving the tour, so it has to restore
    // like every other exit.
    if (tourIndex !== null) endTour();
    setActiveId(null);
    // Gated rather than removed: with help mode off this is the only door,
    // so closing it here means no caller can open the mode by accident.
    if (!HELP_MODE_ENABLED) return;
    setHelpMode(v => !v);
  }, [tourIndex, endTour]);

  // Cursor affordance; also what the hint dots key off in CSS.
  useEffect(() => {
    document.body.classList.toggle('help-mode', helpMode);
    return () => { document.body.classList.remove('help-mode'); };
  }, [helpMode]);

  // Leaving the window while in help mode strands the user in a mode they
  // cannot see the entry point for. Tour mode deliberately survives a blur:
  // it is a deliberate sequence, not a transient inspection.
  useEffect(() => {
    if (!helpMode) return;
    window.addEventListener('blur', exitHelpMode);
    return () => window.removeEventListener('blur', exitHelpMode);
  }, [helpMode, exitHelpMode]);

  /*
   * Capture-phase interception. Without capture, a help-mode click on a button
   * would ALSO press the button — you would be operating the app while trying
   * to read about it.
   */
  useEffect(() => {
    if (!helpMode) return;
    function onClick(e: MouseEvent) {
      const target = e.target as Element | null;
      if (!target) return;
      const el = target.closest('[data-help-id]');
      if (el) {
        e.stopPropagation();
        e.preventDefault();
        showEntry(el.getAttribute('data-help-id')!);
      } else if (!target.closest('[data-help-popover]')) {
        dismissEntry();
      }
    }
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [helpMode, showEntry, dismissEntry]);

  /*
   * Escape, when a help popover is open or help mode is on. Two-stage: close
   * the popover first, leave the mode only if there is no popover to close.
   *
   * `activeId` is in the condition because a popover opened from the Help
   * MENU is not help mode — with help mode off that is the only way most
   * entries are reachable. A running tour's Escape is the tour's
   * (`TourProvider`), and never reaches a state this acts on: a tour closes
   * the help popover and leaves the mode when it starts.
   */
  useEffect(() => {
    if (!helpMode && !activeId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (activeId) dismissEntry();
      else toggleHelpMode();
    }
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [helpMode, activeId, dismissEntry, toggleHelpMode]);

  const api = useMemo<HelpApi>(() => ({
    helpMode, toggleHelpMode, exitHelpMode, activeId, showEntry, dismissEntry,
  }), [helpMode, toggleHelpMode, exitHelpMode, activeId, showEntry, dismissEntry]);

  return <HelpContext.Provider value={api}>{children}</HelpContext.Provider>;
}
