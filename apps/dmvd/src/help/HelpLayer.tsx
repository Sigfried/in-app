/**
 * Everything the help/tour system draws beyond the popover itself: hint dots,
 * and the tour's chrome (label, action band, counter, reveal dots, nav buttons,
 * address tag, map).
 *
 * The popover, its anchoring, rings, placement and `Once:` handling are
 * `<AnchoredPopover>` from `@sigfried/in-app-anchor`; this layer decides WHAT
 * it shows and supplies the chrome around the body. Being split between the
 * tour package and dmvd's help-mode remainder (docs/PLAN.md §3.1).
 *
 * Hint dots need per-element anchor names: many are on screen at once, each
 * anchored to a different element. They get `--help-hint-<n>`, from one write
 * per element.
 */

import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import Markdown from 'react-markdown';
import { MARKDOWN_COMPONENTS } from '@sigfried/in-app-markdown';
import { AnchoredPopover, resolveAnchor } from '@sigfried/in-app-anchor';
import { useHelp } from './helpContext';
import { stepAddressOf } from './parseHelpContent';
import TourMap from './TourMap';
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
  const {
    helpMode, tourIndex, position, positions, stepCount, content, activeId,
    dismissEntry, nextStep, prevStep, endTour, showEntry, centerOn,
    showAddresses, tourName, tourMeta,
  } = useHelp();

  /*
   * The tour a step belongs to, shown before its title (TASKS 1c). Siggie,
   * 2026-09-09: *"Tour steps don't tell you what tour you're on."* `TourAbbr:`
   * in the tour's metadata replaces the full name when one is authored.
   */
  const tourLabel = tourName === undefined
    ? undefined
    : tourMeta.get(tourName)?.abbr ?? tourName;

  const [mapOpen, setMapOpen] = useState(false);

  const inTour = tourIndex !== null;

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
   * `beatIndex: 0, beatCount: 0` (`tourPositions` in parseHelpContent.ts), so
   * `beatIndex >= 0` alone is true for every ordinary step and would flatten
   * all of them. Only `beatCount > 0` distinguishes a step that has beats,
   * and within one `beatIndex === -1` is its opening position.
   */
  const onBeat = inTour && !!position
    && position.beatCount > 0 && position.beatIndex >= 0;

  /*
   * The map does not outlive the tour it maps. The layer stays mounted across
   * tours, so without this a map left open at exit (the ✕, `?`, "done") came
   * back up with the next tour (Siggie, 2026-09-10).
   */
  useEffect(() => { if (!inTour) setMapOpen(false); }, [inTour]);
  const entry = activeId ? content.entries.get(activeId) : undefined;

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
        className="help-tour-dots"
        title={`Screen ${revealed + 1} of ${position.beatCount + 1} in this step`}
      >
        {Array.from({ length: position.beatCount }, (_, i) => (
          <span
            key={i}
            className={i < revealed ? 'help-dot help-dot-on' : 'help-dot'}
          />
        ))}
      </span>
    );
  };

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

  /*
   * During a tour the POSITION supplies what the popover shows and where, so a
   * beat can override its step; outside one it is the entry's own. Only the
   * tour honours `Position:`/`OffsetX:`/`Width:` -- help mode's job is to point
   * at things.
   */
  const title = (
    <>
      {inTour && tourLabel && (
        <span className="help-popover-tour">{tourLabel}</span>
      )}
      {/* Always wrapped, so the beat layout has something to style:
          `-inline` in help.css sizes and spaces this span against the
          tour label beside it. */}
      <span className="help-popover-title-text">{entry?.title}</span>
    </>
  );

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
        showing={entry ? entry.id : null}
        placementKey={inTour ? (position?.address ?? 'tour') : (activeId ?? 'none')}
        /* Which authored position is on screen, for tests -- `rows-and-dots` or
           `rows-and-dots~4`. In every build, unlike the visible address tag
           below: `e2e/placement.spec.ts` navigates by it. See `stepAddressOf`. */
        address={inTour
          ? (position ? stepAddressOf(position.entry.id, position.beatIndex) : undefined)
          : entry?.id}
        anchor={inTour ? position?.anchor : entry?.anchor}
        spotlight={inTour ? position?.spotlight : entry?.spotlight}
        highlight={inTour ? position?.highlight : entry?.highlight}
        side={inTour ? position?.position : undefined}
        offsetX={inTour ? position?.offsetX : undefined}
        width={inTour ? position?.width : undefined}
        minWidth={inTour ? navMinWidth() : undefined}
        centerOn={centerOn}
        /* A position that pushes a `Change:` waits for the element the change
           creates, rather than appearing centred and then jumping to it
           (Siggie, 2026-08-28). */
        waitForAnchor={inTour && position?.change != null}
        once={entry?.once}
        /* In a tour the body is everything the position has revealed so far,
           oldest first; outside one it is the entry's description. */
        blocks={inTour ? position?.blocks ?? [] : [entry?.description ?? '']}
        title={title}
        titleClassName={onBeat ? 'help-popover-title-inline' : undefined}
        beforeBody={
          /*
            The ACTION band: what the tour just did, in its own voice.

            This is the bug that made Siggie misread step 2 entirely -- the
            tour ticked Participant, the canvas changed, and the popover read
            as a description of whatever had appeared. It gets its own band,
            above the body and visually unlike it, because "what I did" and
            "what you are looking at" are different kinds of sentence.
          */
          inTour && position?.action && (
            <div className="help-popover-action">
              <span className="help-popover-action-mark" aria-hidden="true">✓</span>
              <div><Markdown>{position.action}</Markdown></div>
            </div>
          )
        }
        afterBody={entry && (
          <>
            {/*
              Interactions, shortcut and context render in the tour too: the
              tour is exactly where someone is learning what they can do here.
              If a step's popover grows too long, the fix is to shorten that
              entry, not to hide a field the author deliberately wrote.
            */}
            {entry.interactions.length > 0 && (
              <ul className="help-popover-interactions">
                {entry.interactions.map((it, i) => <li key={i}><Markdown components={MARKDOWN_COMPONENTS}>{it}</Markdown></li>)}
              </ul>
            )}
            {entry.shortcut && (
              <p className="help-popover-shortcut">Shortcut: <kbd>{entry.shortcut}</kbd></p>
            )}
            {entry.context && (
              <div className="help-popover-context"><Markdown>{entry.context}</Markdown></div>
            )}

            {inTour ? (
              <div className="help-tour-nav">
                <span className="help-tour-count" title={`Position ${tourIndex! + 1} of ${positions.length}`}>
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
                  className="help-tour-map-btn"
                  onClick={() => setMapOpen(v => !v)}
                  aria-expanded={mapOpen}
                  title="Show the tour outline"
                >⊞</button>
                <span className="help-tour-spacer" />
                {/*
                  The keyboard bindings are announced HERE because nothing else
                  announces them: `←` / `→` / `Esc` work (see the keydown
                  handler in HelpProvider), but the buttons looked like the
                  only way to move.
                */}
                <button
                  onClick={prevStep}
                  disabled={tourIndex === 0}
                  title="Previous (← arrow key)"
                >← back</button>
                <button onClick={nextStep} className="help-tour-next" title="Next (→ arrow key)">
                  {tourIndex! + 1 === positions.length ? 'done' : 'next →'}
                </button>
                <button onClick={endTour} title="End the tour and undo what it added (Esc)">✕</button>
              </div>
            ) : (
              <div className="help-tour-nav">
                <span className="help-tour-spacer" />
                <button onClick={() => { setPinned(false); dismissEntry(); }}>close</button>
              </div>
            )}

            {/*
              Authoring aid -- where this popover is WRITTEN, so an author who
              sees something wrong on screen can find the block that produced
              it. Off unless the Help menu's `Show content ids` is on, and that
              item only exists when the host passes `authoringAids`.
            */}
            {showAddresses && (
              <AddressTag
                address={inTour ? position?.address : entry.id}
                searchFor={inTour ? position?.searchFor : `### ${entry.id}`}
              />
            )}
          </>
        )}
      />
      {/* Rendered beside the popover rather than inside it: it is a panel, and
          nesting it in the card is exactly the cramped thing it exists to
          avoid. Only in a tour — outside one there is no outline to show. */}
      {mapOpen && inTour && <TourMap scope="tour" onClose={() => setMapOpen(false)} />}
    </>
  );
}

/**
 * Authoring aid: the popover's address in
 * help-content.md, click-to-copy.
 *
 * It SHOWS the address (`relationship-kinds \u25b82`) and COPIES the markdown
 * header (`### relationship-kinds`) -- different strings for different jobs.
 * The shown one carries the beat ordinal, which is what tells you where you
 * are; the copied one is what pastes into a file search and matches exactly
 * one line. A bare `relationship-kinds` would also hit every prose mention of
 * it, and appending the ordinal would match nothing at all.
 *
 * Siggie, 2026-09-07, on both halves: *"just give me the beat number. it's
 * easy enough to count the beat bullets by eye"*, and *"what you should copy
 * to clipboard, say for id==entities is `### entities`"*.
 *
 * `navigator.clipboard` is absent on an insecure origin and can reject when
 * the document is not focused, so the failure is swallowed and the tag simply
 * does not confirm. Selecting the text by hand still works either way.
 *
 * Delete this with the rest of the toggle once the tours are written.
 */
function AddressTag({ address, searchFor }: {
  address: string | undefined;
  searchFor: string | undefined;
}) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1200);
    return () => clearTimeout(t);
  }, [copied]);

  if (!address || !searchFor) return null;
  return (
    <button
      type="button"
      className="help-popover-address"
      title={`Copy \u201c${searchFor}\u201d \u2014 search help-content.md for it`}
      onClick={() => {
        navigator.clipboard?.writeText(searchFor).then(
          () => setCopied(true),
          () => { /* insecure origin or unfocused document: no confirmation */ },
        );
      }}
    >
      {address}{copied ? ' \u2713' : ''}
    </button>
  );
}

/**
 * The width the tour's nav ROW needs, which is not a function of the text.
 *
 * `autoWidth` sizes the popover from its prose and can legitimately land on
 * the 320 floor for a one-line beat. The row underneath carries a fixed set of
 * controls — counter, reveal dots, the map ⊞, back, next, ✕ — that do not
 * shrink with the text, and at 320 it mangled: Siggie, 2026-09-08, of the
 * 11-screen `admin-study` step, *"too narrow popover mangling the status
 * line"*.
 *
 * Measured at dmvd's 16px base, the CONTROLS come to roughly 295px — they
 * just fit at 320. **It was the dots that broke it**, and that is what decides
 * the design here: the dots are the one elastic part, they WRAP
 * (`.help-tour-dots` in help.css), and the popover is not widened to keep them
 * on one line. A progress hint must not drive the layout — Siggie, same day:
 * *"i don't know about limiting the dot number. better might be to allow the
 * dots to wrap"*.
 *
 * So the floor buys the controls their room plus a short first run of dots,
 * and anything past that wraps onto a second line:
 *
 * | part | px |
 * |---|---|
 * | counter, ⊞, three buttons, gaps | 295 |
 * | popover horizontal padding | 28 |
 * | room for a first line of dots | 70 |
 *
 * (A first version added ~8px of floor per dot and capped the total at twelve.
 * Two mechanisms for one job: wrapping already handles any count, so the
 * per-dot floor only widened popovers that did not need it and the cap was an
 * arbitrary number covering for it.)
 *
 * Deliberately an ESTIMATE in the same spirit as `CHAR_W` — the real fix for
 * both is measuring, which costs a second layout pass per position. Being a
 * little generous is cheap: it only ever raises a floor, and a step whose
 * prose already wants more is untouched.
 */
export function navMinWidth(): number {
  return 295 + 28 + 70;
}
