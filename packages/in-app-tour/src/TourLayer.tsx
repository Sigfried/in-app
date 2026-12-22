/**
 * `<TourLayer>` — the running tour's popover and its chrome: tour label,
 * action band, step counter, reveal dots, nav buttons, address tag, and the
 * tour map behind the ⊞.
 *
 * The popover itself — anchoring, rings, placement, `Once:` — is
 * `<AnchoredPopover>`; this decides what it shows at the current position.
 * Renders nothing visible outside a tour. Must sit inside `<TourProvider>`.
 */

import { useEffect, useState } from 'react';
import Markdown from 'react-markdown';
import { AnchoredPopover } from '@sigfried/in-app-anchor';
import { useTour } from './tourContext';
import { stepAddressOf } from './content';
import { AddressTag, EntryExtras } from './EntryExtras';
import { navMinWidth } from './navMinWidth';
import { useNarrowScreen } from './useNarrowScreen';
import TourMap from './TourMap';
import './tour.css';

export default function TourLayer() {
  const {
    tourIndex, position, positions, stepCount, nextStep, prevStep, endTour,
    centerOn, targetAttr, preferBelow, showAddresses, tourName, tourMeta,
  } = useTour();

  /*
   * The tour a step belongs to, shown before its title (TASKS 1c). Siggie,
   * 2026-09-09: *"Tour steps don't tell you what tour you're on."* `TourAbbr:`
   * in the tour's metadata replaces the full name when one is authored.
   */
  const tourLabel = tourName === undefined
    ? undefined
    : tourMeta.get(tourName)?.abbr ?? tourName;

  const [mapOpen, setMapOpen] = useState(false);
  const narrow = useNarrowScreen();

  const inTour = tourIndex !== null && !!position;
  const entry = inTour ? position.entry : undefined;

  /*
   * The map does not outlive the tour it maps. The layer stays mounted across
   * tours, so without this a map left open at exit (the ✕, Escape, "done") came
   * back up with the next tour (Siggie, 2026-09-10).
   */
  useEffect(() => { if (!inTour) setMapOpen(false); }, [inTour]);

  /*
   * On a BEAT, the step title joins the tour label on one line instead of
   * sitting on its own above the prose (Siggie, 2026-09-17): across a run of
   * beats the title repeats itself unchanged while the text underneath
   * changes, which both distracts and costs a line of height.
   *
   * The step's OPENING position keeps the stacked layout -- that is where the
   * title is doing real work introducing the step, and it should stay
   * prominent. So this is beats only.
   *
   * ⚠️ `beatCount > 0` is load-bearing. A BEATLESS step parses to
   * `beatIndex: 0, beatCount: 0` (`tourPositions`), so `beatIndex >= 0` alone
   * is true for every ordinary step and would flatten all of them. Only
   * `beatCount > 0` distinguishes a step that has beats, and within one
   * `beatIndex === -1` is its opening position.
   */
  const onBeat = inTour && position.beatCount > 0 && position.beatIndex >= 0;

  /*
   * The counter always counts STEPS -- `2 / 6` for the whole of step 2,
   * however many beats it has. Beat progress is shown separately as reveal
   * dots, because a fraction that mixes the two scales cannot be read: Siggie,
   * 2026-08-28, on `2.1 / 2` and `2.1 / 2.2` -- "neither of those are very
   * clear". A step number that changes meaning halfway through a step is worse
   * than a second widget.
   */
  const beatDots = () => {
    if (!position || position.beatCount === 0) return null;
    // beatIndex -1 is the opening position: nothing revealed yet.
    const revealed = position.beatIndex + 1;
    /* "beat" is the content file's FIELD NAME, not a word to put in front of a
       viewer (Siggie, 2026-09-08: "don't use the term 'beats'"). The dots
       count screens within the step, and the opening position is one of them
       -- hence the +1, which also makes this agree with the map's badge. */
    return (
      <span
        className="ia-tour-dots"
        title={`Screen ${revealed + 1} of ${position.beatCount + 1} in this step`}
      >
        {Array.from({ length: position.beatCount }, (_, i) => (
          <span
            key={i}
            className={i < revealed ? 'ia-dot ia-dot-on' : 'ia-dot'}
          />
        ))}
      </span>
    );
  };

  return (
    <>
      <AnchoredPopover
        showing={entry ? entry.id : null}
        /* One popover ELEMENT per position; see `placementKey`. */
        placementKey={position?.address ?? 'tour'}
        /* Which authored position is on screen, for tests -- `rows-and-dots` or
           `rows-and-dots~4`. In every build, unlike the visible address tag:
           an e2e suite navigates by it. See `stepAddressOf`. */
        /* A step with no beats has one position, and `beatIndex` 0 there:
           its address is the bare id, like any step's opening position. */
        address={position
          ? stepAddressOf(position.entry.id, position.beatCount ? position.beatIndex : -1)
          : undefined}
        anchor={position?.anchor}
        spotlight={position?.spotlight}
        highlight={position?.highlight}
        side={position?.position}
        offsetX={position?.offsetX}
        width={position?.width}
        minWidth={navMinWidth()}
        centerOn={centerOn}
        targetAttr={targetAttr}
        preferBelow={preferBelow}
        /* A position that pushes a `Change:` waits for the element the change
           creates, rather than appearing centred and then jumping to it
           (Siggie, 2026-08-28). */
        waitForAnchor={position?.change != null}
        once={entry?.once}
        docked={narrow}
        /* Everything the position has revealed so far, oldest first. Beats
           REPLACE by default, so this is usually one block; a `Keep: true`
           beat keeps the earlier ones, dimmed. */
        blocks={position?.blocks ?? []}
        title={(
          <>
            {tourLabel && <span className="ia-popover-tour">{tourLabel}</span>}
            {/* Always wrapped, so the beat layout has something to style:
                `-inline` in tour.css sizes and spaces this span against the
                tour label beside it. */}
            <span className="ia-popover-title-text">{entry?.title}</span>
          </>
        )}
        titleClassName={onBeat ? 'ia-popover-title-inline' : undefined}
        beforeBody={
          /*
            The ACTION band: what the tour just did, in its own voice.

            The bug it fixes: the tour ticked Participant, the canvas changed,
            and the popover read as a description of whatever had appeared.
            It gets its own band, above the body and visually unlike it,
            because "what I did" and "what you are looking at" are different
            kinds of sentence.
          */
          position?.action && (
            <div className="ia-popover-action">
              <span className="ia-popover-action-mark" aria-hidden="true">✓</span>
              <div><Markdown>{position.action}</Markdown></div>
            </div>
          )
        }
        afterBody={entry && (
          <>
            <EntryExtras entry={entry} />
            <div className="ia-tour-nav">
              <span className="ia-tour-count" title={`Position ${tourIndex! + 1} of ${positions.length}`}>
                {position?.step} / {stepCount}
              </span>
              {beatDots()}
              {/*
                The way OUT of the tour's linear path: where am I, what is
                coming, let me skip ahead. On the counter line because it is
                a bigger version of the counter, and quiet because it is not
                a step in the walk.
              */}
              <button
                className="ia-tour-map-btn"
                onClick={() => setMapOpen(v => !v)}
                aria-expanded={mapOpen}
                title="Show the tour outline"
              >⊞</button>
              <span className="ia-tour-spacer" />
              {/*
                The keyboard bindings are announced HERE because nothing else
                announces them: `←` / `→` / `Esc` work (see the keydown handler
                in TourProvider), but the buttons looked like the only way to
                move.
              */}
              <button
                onClick={prevStep}
                disabled={tourIndex === 0}
                title="Previous (← arrow key)"
              >← back</button>
              <button onClick={nextStep} className="ia-tour-next" title="Next (→ arrow key)">
                {tourIndex! + 1 === positions.length ? 'done' : 'next →'}
              </button>
              <button onClick={endTour} title="End the tour and undo what it added (Esc)">✕</button>
            </div>
            {/*
              Authoring aid -- where this popover is WRITTEN, so an author who
              sees something wrong on screen can find the block that produced
              it. Off unless the host offers authoring aids and they are on.
            */}
            {showAddresses && (
              <AddressTag address={position?.address} searchFor={position?.searchFor} />
            )}
          </>
        )}
      />
      {/* Rendered beside the popover rather than inside it: it is a panel, and
          nesting it in the card is exactly the cramped thing it exists to
          avoid. */}
      {mapOpen && inTour && <TourMap scope="tour" onClose={() => setMapOpen(false)} />}
    </>
  );
}
