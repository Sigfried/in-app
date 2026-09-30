/**
 * `<AnchoredPopover>` — a popover pointed at an element the content names,
 * with a ring (or several) around what it is about. All props, no context.
 *
 * **Positioning is CSS anchor positioning** (`anchor-name` / `position-anchor`,
 * Baseline January 2026). Nothing here reads a screen position to set another
 * element's: the browser holds the anchor relationship and keeps it true
 * through scrolls, resizes and relayouts, with no listener, no timer and no
 * re-render. Siggie, 2026-09-08, on why: *"finding the screen position of one
 * thing and then using that to set the position of another thing is kludgy and
 * css should make it so we don't have to do that."*
 *
 * **How the active anchor is named.** `position-anchor` names ONE anchor, but
 * the anchor is dynamic — whichever element `resolveAnchor` returns. So the
 * ACTIVE element is tagged `data-help-anchor`, and one rule in `anchor.css`
 * gives that attribute `anchor-name: --help-anchor`; the popover and the ring
 * both point at `--help-anchor`. That is a WRITE to one element when the
 * anchor changes, not a per-frame read, and it is why there are no per-kind
 * `anchor-name` rules: any kind a host invents works the same way.
 *
 * The popover is PORTALLED into whichever registered container encloses its
 * anchor (`mountPoints.ts`), so it shares that container's coordinate system —
 * inside a zoomed canvas it scales with the zoom and scrolls with the boxes.
 *
 * What a caller supplies: what is showing (`showing`, `blocks`, `title`), where
 * it points (`anchor`, `spotlight`, the placement fields), and whatever chrome
 * it wants above and below the body (`beforeBody`, `afterBody`). A tour and
 * context help render the same popover with different chrome.
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Prose } from '@sigfried/in-app-markdown';
import { parseAnchor, resolveAnchor, type Anchor } from './anchor';
import { mountFor } from './mountPoints';
import { useDragged } from './useDragged';
import { dismissOnce, isDismissedOnce, onceComponents, stripAlerts } from './once';
import { autoWidth, popoverPosition, type Highlight, type Offset, type PopoverSide } from './placement';
import './anchor.css';

/**
 * The attribute that marks the CURRENT anchor, and the anchor name
 * `anchor.css` gives it. One name, moved from element to element: nothing
 * needs two popovers anchored at once, so a name per element buys nothing.
 */
const ANCHOR_ATTR = 'data-help-anchor';
/**
 * Written on each `Spotlight:` element, carrying the anchor name `anchor.css`
 * gives it (`data-help-spotlight="--help-spotlight-0"`). Indexed because
 * several may be ringed at once, all on screen together, so they cannot
 * share one name.
 */
const SPOTLIGHT_ATTR = 'data-help-spotlight';
const SPOTLIGHT_NAME = '--help-spotlight';
/** Length of the `--help-spotlight-N` run in `anchor.css`; the two must agree. */
const SPOTLIGHT_MAX = 8;

/**
 * How long a popover waits for its anchor to appear before showing centred.
 * See `waitForAnchor`.
 */
const WAIT_MS = 600;

export interface AnchoredPopoverProps {
  /**
   * Identity of what is showing — an entry id — or null for nothing. The
   * anchor is re-tagged and re-scrolled, and a dragged popover snaps home,
   * when this changes.
   */
  showing: string | null;
  /**
   * Key of the popover ELEMENT: pass one per placement (a tour passes one per
   * position).
   *
   * CSS anchor positioning remembers an element's last successful
   * `position-try` fallback and keeps applying it while it still fits, before
   * it reconsiders the base `position-area`. Reusing one element across steps
   * let step N's flipped placement override step N+1's authored `Position:` —
   * "if i come to this step from the step before the position doesn't work,
   * but if i navigate straight to it, it does" (Siggie, 2026-09-10). A fresh
   * element per placement starts with no remembered fallback.
   */
  placementKey: string;
  /** Rendered as `data-step-address`, for tests and e2e to navigate by. */
  address?: string;
  /**
   * What the popover points at. Undefined or unresolved centres it (on the
   * `centerOn` region, else the viewport); `{ kind: 'none' }` is the authored
   * way to say so.
   */
  anchor?: Anchor;
  /** Ring THESE instead of the anchor, when any resolves. The anchor still places the popover. */
  spotlight?: Anchor[];
  /**
   * How hard to point: `dim` (default) rings and dims the rest, `ring` rings
   * only, `none` draws nothing — the anchor still positions the popover.
   */
  highlight?: Highlight;
  /** Authored `Position:`, a CSS `position-area`. */
  side?: PopoverSide;
  /** Authored `OffsetX:`. */
  offsetX?: Offset;
  /** Authored width in px. Unset, the width follows the body text (`autoWidth`). */
  width?: number;
  /** A floor under the automatic width, for chrome that needs room whatever the text. */
  minWidth?: number;
  /**
   * Where an UNANCHORED popover is centred horizontally, in the same
   * `kind:arg` grammar as an anchor. Omitted, or not mounted, falls back to
   * the viewport.
   */
  centerOn?: string;
  /**
   * Hold the popover hidden until its anchor resolves, for at most `WAIT_MS`.
   *
   * For a caller that has just changed the app so that the anchor will exist
   * (a tour step's `Change:`): without the wait the popover appears centred,
   * then the element appears, then the popover jumps to it — three movements
   * for one step. Only applies when there is a resolvable anchor to wait for.
   * The cap matters: an anchor with a wrong argument resolves to null forever,
   * and showing centred is far better than showing nothing.
   */
  waitForAnchor?: boolean;
  /** `Once:` storage key: the body's alerts get a "Don't show this again" box. */
  once?: string;
  /**
   * The body's markdown blocks, oldest first. Every block but the last is
   * rendered dimmed (`help-beat-past`), so a reveal reads as "and now this".
   * Empty blocks are dropped.
   */
  blocks: string[];
  /** Title content. The title element is the drag handle. */
  title: ReactNode;
  /** Extra class on the title element. */
  titleClassName?: string;
  /** Rendered between the title and the body. */
  beforeBody?: ReactNode;
  /** Rendered after the body. */
  afterBody?: ReactNode;
}

/**
 * Render `node` inside `mount`, or in place when there is none.
 *
 * A portal rather than moving the whole layer, because only the POPOVER wants
 * the container's coordinate system. The rings are positioned ON their targets
 * by `anchor()` and need no shared container.
 */
function mountInto(mount: HTMLElement | null, node: ReactNode): ReactNode {
  return mount ? createPortal(node, mount) : node;
}

export default function AnchoredPopover({
  showing, placementKey, address, anchor, spotlight, highlight: authoredHighlight,
  side, offsetX, width: authoredWidth, minWidth, centerOn, waitForAnchor, once,
  blocks, title, titleClassName, beforeBody, afterBody,
}: AnchoredPopoverProps) {
  const highlight = authoredHighlight ?? 'dim';

  /**
   * The popover is draggable by its title. Nothing recomputes its position, so
   * a dragged coordinate has nothing to stomp it. RESET whenever what is
   * showing changes: a dragged position answers "this one is covering the
   * thing I want to see", and the next step points somewhere else.
   */
  const drag = useDragged();

  /*
   * Whether the anchor RESOLVED. An unresolved anchor means `Anchor: none` or
   * an element not on screen, and the popover centres instead of pointing. A
   * boolean, not a rect, because nothing here needs the numbers.
   */
  const [anchored, setAnchored] = useState(false);
  /**
   * How many `Spotlight:` elements resolved. 0 means none did, and the single
   * ring falls back to the anchor; N means N rings, one per resolved element.
   */
  const [spotlitCount, setSpotlitCount] = useState(0);
  const spotlit = spotlitCount > 0;
  /** Preferred side for an anchored popover: `'below'` in an LR diagram, where
   *  the graph grows rightwards. Published by the tagging effect. */
  const [anchorSide, setAnchorSide] = useState<'below' | undefined>(undefined);
  /**
   * The registered mount point enclosing the anchor, or null for body-level.
   * Resolved by the tagging effect rather than a memo: the anchor element
   * often does not exist when the popover opens, and a memo would answer too
   * early and cache the wrong container. See `mountPoints.ts`.
   */
  const [mount, setMount] = useState<HTMLElement | null>(null);
  const popRef = useRef<HTMLDivElement>(null);

  /*
   * `Once:` — read at render, not once at mount, because the key changes as
   * the caller moves between entries. The counter is only a re-render trigger:
   * the checkbox writes to localStorage, which React cannot observe.
   */
  const [, setOnceTick] = useState(0);
  const onceDone = once !== undefined && isDismissedOnce(once);
  const components = useMemo(
    () => (once === undefined ? undefined : onceComponents(() => {
      dismissOnce(once);
      setOnceTick(n => n + 1);
    })),
    [once],
  );

  /*
   * The blocks the body will render, resolved ONCE so the width and the render
   * cannot disagree about what is showing. A dismissed `Once:` alert is
   * stripped here as it is there — a body that is mostly a note the reader has
   * already dismissed should not keep that note's width — and a block that was
   * NOTHING BUT a dismissed alert is dropped rather than left as a gap.
   */
  const bodyBlocks = blocks
    .map(b => (onceDone ? stripAlerts(b) : b))
    .filter(Boolean);

  /*
   * An authored width wins; otherwise the width follows the text. An authored
   * width is a deliberate statement, so it is never second-guessed here.
   */
  const width = authoredWidth
    ?? Math.max(autoWidth(bodyBlocks.join('\n\n')), minWidth ?? 0);

  /** Whether this anchor has already been scrolled into view. Reset when what
   *  is showing (or its anchor) changes, so each one scrolls exactly once. */
  const scrolled = useRef(false);
  useEffect(() => { scrolled.current = false; }, [showing, anchor]);

  /* A dragged popover goes back to its anchor when what is showing changes.
   * Keyed on identity, not on `anchor` like the scroll above: a relayout can
   * hand back a new anchor object for the same step, and snapping the popover
   * home under the reader's cursor mid-drag is exactly what that would do.
   * `resetDrag` is a `useCallback([])`; `drag` itself is new every render. */
  const resetDrag = drag.reset;
  useEffect(() => { resetDrag(); }, [showing, placementKey, resetDrag]);

  /*
   * Tag the anchor's element as THE anchor, and scroll it into view.
   *
   * RE-RESOLVED as the DOM changes, not tagged once: the element often does
   * not exist yet when this first runs (it is created by the render the
   * caller's app change causes), and an element can LEAVE the document under
   * the popover, taking its tag with it. A relayout alone does not need
   * re-tagging if the host keys its elements stably.
   *
   * A `MutationObserver` because the question is "has the element been
   * replaced" — an event the DOM announces — not "where is it now".
   */
  useLayoutEffect(() => {
    if (!showing) { setAnchored(false); setAnchorSide(undefined); setMount(null); return; }
    let tagged: Element | null = null;
    const sync = () => {
      const el = resolveAnchor(anchor);
      if (el === tagged) return;
      tagged?.removeAttribute(ANCHOR_ATTR);
      tagged = el;
      setAnchored(!!el);
      /*
       * The preferred side is published from here rather than computed in a
       * memo, because it asks "is this element inside an LR canvas" -- a
       * question about the ELEMENT, which may not exist yet. It is only a
       * PREFERENCE; `anchor.css`'s fallbacks are where placement is
       * guaranteed.
       */
      setAnchorSide(el?.closest('[data-graph-direction]')
        ?.getAttribute('data-graph-direction') === 'RIGHT' ? 'below' : undefined);
      /* WHERE THE POPOVER MOUNTS, resolved from the same element at the same
         moment. Null means body-level. */
      setMount(mountFor(el));
      if (!el) return;
      el.setAttribute(ANCHOR_ATTR, '');
      /*
       * Scrolled into view only the FIRST time an anchor resolves, so a
       * relayout that swaps the element out cannot keep yanking the view back
       * while the viewer is reading.
       */
      if (!scrolled.current) {
        scrolled.current = true;
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
    };
    sync();
    const obs = new MutationObserver(sync);
    /*
     * `childList` for insertions and removals; the `data-help-id` filter for
     * an element that stays put and RETAGS itself. `ANCHOR_ATTR` is
     * deliberately NOT in the filter: this effect's own write would wake it.
     */
    obs.observe(document.body, {
      childList: true, subtree: true,
      attributes: true, attributeFilter: ['data-help-id'],
    });
    return () => {
      obs.disconnect();
      tagged?.removeAttribute(ANCHOR_ATTR);
      setAnchored(false);
      setAnchorSide(undefined);
      setMount(null);
    };
  }, [showing, anchor]);

  /*
   * The `Spotlight:` elements, tagged `data-help-spotlight` the same way the
   * anchor is tagged, for the same reasons. The attribute VALUE is the anchor
   * name (`--help-spotlight-2`), read back by a fixed run of rules in
   * `anchor.css` — `anchor-name` is a CSS value and `attr()` cannot supply it.
   * More than `SPOTLIGHT_MAX` are silently dropped.
   */
  useLayoutEffect(() => {
    if (!showing || !spotlight?.length) { setSpotlitCount(0); return; }
    let tagged: Element[] = [];
    const sync = () => {
      const els = spotlight
        .map(s => resolveAnchor(s))
        .filter((el): el is Element => !!el)
        .slice(0, SPOTLIGHT_MAX);
      if (els.length === tagged.length && els.every((el, i) => el === tagged[i])) return;
      for (const el of tagged) el.removeAttribute(SPOTLIGHT_ATTR);
      tagged = els;
      els.forEach((el, i) => el.setAttribute(SPOTLIGHT_ATTR, `${SPOTLIGHT_NAME}-${i}`));
      setSpotlitCount(els.length);
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.body, {
      childList: true, subtree: true,
      attributes: true, attributeFilter: ['data-help-id'],
    });
    return () => {
      obs.disconnect();
      for (const el of tagged) el.removeAttribute(SPOTLIGHT_ATTR);
      setSpotlitCount(0);
    };
  }, [showing, spotlight]);

  /*
   * Wait for the anchor before showing — see `waitForAnchor`. Narrowly
   * scoped: only a popover that asks to wait AND names a resolvable anchor
   * waits at all, so an anchor already on screen shows immediately.
   */
  const waits = !!waitForAnchor && anchor !== undefined && anchor.kind !== 'none';
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!waits) { setSettled(true); return; }
    setSettled(false);
    const t = window.setTimeout(() => setSettled(true), WAIT_MS);
    return () => window.clearTimeout(t);
  }, [waits, placementKey]);
  const ready = settled || anchored;

  /*
   * IS THE POPOVER SHOWN: rendered as `[data-open]`, which `anchor.css` keys
   * `display` off. Shown whenever there is something to show, NOT only when
   * the anchor resolved: an unresolved anchor centres the popover instead.
   */
  const open = !!showing && ready;

  /*
   * IS A SCRIM UP, published on the document so a host can dim its OWN
   * elements instead of being dimmed by the ring's shadow. A host that styles
   * off this attribute sets `.help-spotlight { --help-scrim: transparent }`.
   */
  const scrimUp = (spotlit || anchored) && !!showing && highlight === 'dim';
  useLayoutEffect(() => {
    if (!scrimUp) return;
    document.documentElement.setAttribute('data-help-scrim', '');
    return () => document.documentElement.removeAttribute('data-help-scrim');
  }, [scrimUp]);

  const centerRect = (): DOMRect | null =>
    centerOn ? resolveAnchor(parseAnchor(centerOn, centerOn))?.getBoundingClientRect() ?? null : null;

  const ringClass = `help-spotlight${highlight === 'ring' ? ' help-spotlight-ring' : ''}`;

  return (
    <>
      {/*
        Ring around the anchor, or one per resolved `Spotlight:` element.
        Without it a popover reads as appearing in space. Drawn as a fixed
        overlay rather than by restyling the element, so it cannot disturb the
        app's own layout; its whole geometry is `anchor()` calls in
        `anchor.css`.
      */}
      {(spotlit || anchored) && showing && highlight !== 'none' && (
        spotlit
          ? Array.from({ length: spotlitCount }, (_, i) => (
            <div key={i} className={ringClass} data-on-spotlight={i} />
          ))
          : <div className={ringClass} />
      )}

      {mountInto(mount,
      <div
        key={placementKey}
        ref={popRef}
        data-open={open ? '' : undefined}
        data-help-popover=""
        data-step-address={address}
        /* Scopes the anchor machinery in `anchor.css` -- `position-anchor` and
           `position-try-fallbacks` apply ONLY here. An unanchored popover is
           placed by inline style, and a position-try fallback would beat that
           inline style outright. A DRAGGED popover is unanchored too, for the
           same reason: while a fallback is in effect its `position-area`
           overrides the inline one, and the dragged `left`/`top` were read
           inside the anchor's cell -- "moves in the opposite direction to my
           cursor" (Siggie, 2026-09-10). */
        data-anchored={anchored && !drag.offset ? '' : undefined}
        className="help-popover"
        style={{
          ...popoverPosition(anchored, side, offsetX, width,
                             anchored ? null : centerRect(),
                             anchorSide),
          /*
           * DRAGGED: viewport coordinates ON TOP of the ordinary placement, so
           * width, `maxHeight` and the rest still apply. `positionArea: 'none'`,
           * `margin: 0` and `transform: none` go with them: each is an offset
           * from a placement this box no longer has.
           */
          ...(drag.offset ? {
            positionArea: 'none',
            left: drag.offset.left,
            top: drag.offset.top,
            right: 'auto',
            bottom: 'auto',
            margin: 0,
            transform: 'none',
          } : {}),
        }}
      >
        {showing && (
          <>
            {/* The title is the drag handle: always there, always at the top,
                with no control of its own. */}
            <h4
              className={titleClassName ? `help-popover-title ${titleClassName}` : 'help-popover-title'}
              onPointerDown={drag.onPointerDown}
              style={{ cursor: drag.offset ? 'grabbing' : 'grab', userSelect: 'none' }}
              title="Drag to move"
            >
              {title}
            </h4>

            {beforeBody}

            {bodyBlocks.length > 0 && (
              /* `help-prose`: the markdown package's block styles. */
              <div className="help-popover-body help-prose">
                {bodyBlocks.map((block, i, all) => (
                  <div key={i} className={i === all.length - 1 ? undefined : 'help-beat-past'}>
                    <Prose components={components}>{block}</Prose>
                  </div>
                ))}
              </div>
            )}

            {afterBody}
          </>
        )}
      </div>)}
    </>
  );
}
