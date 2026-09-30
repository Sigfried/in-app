/**
 * Context help's drawing: hint dots in help mode, and the single-entry popover
 * the Help menu (or a hint) opens.
 *
 * The popover is `<AnchoredPopover>` from `@sigfried/in-app-anchor`, with the
 * entry's extras and a close button as its chrome. The tour draws its own,
 * through `<TourLayer>`. What stays here becomes `@sigfried/in-app-help`
 * later (PLAN §6).
 *
 * Hint dots need per-element anchor names: many are on screen at once, each
 * anchored to a different element. They get `--help-hint-<n>`, from one write
 * per element.
 */

import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { AnchoredPopover, resolveAnchor } from '@sigfried/in-app-anchor';
import { AddressTag, EntryExtras, useTour } from '@sigfried/in-app-tour';
import { useHelp } from './helpContext';
import './help.css';

/**
 * Hint dots need the OTHER shape from the popover's anchor: a name per element,
 * because every dot is on screen at once pointing somewhere different, so there
 * is nothing to move.
 *
 * The attribute carries the name (`data-help-hint="--help-hint-3"`) and
 * `help.css` declares one `anchor-name` rule per index. A fixed run of rules is
 * the price of `anchor-name` being a CSS value rather than something an
 * attribute can supply -- `attr()` is not usable here -- and `HINT_MAX` is that
 * run's length. It is generous: help mode shows one dot per help ENTRY whose
 * element is on screen, which is a dozen or so in practice.
 */
const HINT_ATTR = 'data-help-hint';
const HINT_NAME = '--help-hint';
const HINT_MAX = 40;

export default function HelpLayer() {
  const { helpMode, activeId, dismissEntry, showEntry } = useHelp();
  const { content, tourIndex, showAddresses, centerOn } = useTour();
  const inTour = tourIndex !== null;
  const entry = activeId ? content.entries.get(activeId) : undefined;

  /** A hovered entry is transient; a clicked one stays until dismissed. */
  const [pinned, setPinned] = useState(false);

  // Leaving help mode, or starting a tour, drops any pin -- otherwise a
  // previously pinned popover outlives the mode that produced it.
  useEffect(() => {
    if (!helpMode || inTour) setPinned(false);
  }, [helpMode, inTour]);

  /*
   * One hint per entry whose anchor is currently on screen, and a per-element
   * anchor NAME for each -- the one place a single moved name will not do,
   * since every dot is on screen at once pointing somewhere different.
   *
   * The names are positional (`--help-hint-0`, `--help-hint-1`, ...) rather
   * than derived from the entry id: `anchor-name` takes a `<dashed-ident>`, so
   * an id would have to be sanitised into one, and the index is already unique
   * across a single pass. `help.css` declares a fixed run of them, which is
   * what caps the dot count -- see `HINT_MAX` there.
   *
   * Recomputed on every render of a help-mode pass. That is one
   * `querySelector` per entry, not a measurement: it asks whether the element
   * EXISTS, and the browser places the dot on it from there.
   */
  const hints = useMemo(
    () => (helpMode && !inTour
      ? [...content.entries.values()]
        .filter(e => resolveAnchor(e.anchor))
        .slice(0, HINT_MAX)
        .map((e, i) => ({ id: e.id, title: e.title, name: `${HINT_NAME}-${i}` }))
      : []),
    [helpMode, inTour, content],
  );

  /*
   * Tag each hinted element with its dot's anchor name: a write per element
   * when the set changes, after which the browser keeps every dot on its own
   * element with no further involvement from here. A dot that is anchored
   * does not have a position of its own to go stale.
   */
  useLayoutEffect(() => {
    const tagged = hints
      .map(h => {
        const el = resolveAnchor(content.entries.get(h.id)?.anchor);
        el?.setAttribute(HINT_ATTR, h.name);
        return el;
      })
      .filter(Boolean) as Element[];
    return () => tagged.forEach(el => el.removeAttribute(HINT_ATTR));
  }, [hints, content]);

  return (
    <>
      {/* Hints: one dot per tagged element, so help mode SHOWS what is
          helpable instead of relying on swapped native tooltips. */}
      {hints.map(({ id, title: hintTitle, name }) => (
        <button
          key={id}
          className="help-hint"
          title={hintTitle ?? id}
          /* The ONE thing the dot must say for itself: which of the declared
             hint anchors is its own. Everything else about its placement is
             in `help.css`, off this name. */
          style={{ positionAnchor: name } as React.CSSProperties}
          /*
           * Hover previews, click pins (Siggie: "when hovering over ? icons
           * would be nice to show popover, then click to make it stay").
           * A previewed entry is dismissed on mouse-out; a pinned one is not,
           * so moving the mouse away to read it does not close it.
           */
          onMouseEnter={() => { if (!pinned) showEntry(id); }}
          onMouseLeave={() => { if (!pinned) dismissEntry(); }}
          onClick={ev => { ev.stopPropagation(); setPinned(true); showEntry(id); }}
        >
          ?
        </button>
      ))}

      <AnchoredPopover
        /* Not showing while a tour runs, even for the one commit before
           HelpProvider's effect clears `activeId`: this popover's cleanup would
           otherwise run AFTER the tour's popover tagged its anchor, and strip
           the tag from an element both point at. */
        showing={entry && !inTour ? entry.id : null}
        placementKey={activeId ?? 'none'}
        address={entry?.id}
        anchor={entry?.anchor}
        spotlight={entry?.spotlight}
        highlight={entry?.highlight}
        centerOn={centerOn}
        once={entry?.once}
        blocks={[entry?.description ?? '']}
        title={<span className="help-popover-title-text">{entry?.title}</span>}
        afterBody={entry && (
          <>
            <EntryExtras entry={entry} />
            <div className="help-tour-nav">
              <span className="help-tour-spacer" />
              <button onClick={() => { setPinned(false); dismissEntry(); }}>close</button>
            </div>
            {/* Authoring aid: the entry's own id, as the tour shows a step's
                address. A help-only entry is one `###` block with no beats. */}
            {showAddresses && <AddressTag address={entry.id} searchFor={`### ${entry.id}`} />}
          </>
        )}
      />
    </>
  );
}
