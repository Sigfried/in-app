/**
 * Keeping the targets in view above a DOCKED popover.
 *
 * A sheet along the bottom covers part of the page, so `scrollIntoView`'s
 * centre is not enough: the target has to land in the space ABOVE the sheet,
 * across every scroller it sits in (a wide table scrolls sideways inside a
 * page that scrolls down). `scrollIntoView` does that walk, so it is told
 * about the sheet (`scroll-padding`) and about the other targets
 * (`scroll-margin`) rather than being redone by hand.
 *
 * It also follows the VISUAL viewport. A page with content wider than a phone
 * can widen the layout viewport that `position: fixed` is measured in, which
 * would leave a bottom sheet off the screen.
 */

import { useEffect, type RefObject } from 'react';

/** Gap kept between a target and the edges of the free space. */
const EDGE = 8;
/** Smaller than this either way is a hidden element, nothing to scroll to. */
const TINY = 8;
/**
 * When to look again. A step's app change can still be loading or animating
 * when the popover opens, and the target moves with it.
 */
const PASSES = [0, 350, 900, 1800];
/** The visual viewport, as CSS variables for the docked rules. */
const VARS = ['left', 'top', 'width', 'height'] as const;

function followViewport() {
  const vv = window.visualViewport;
  if (!vv) return;
  const root = document.documentElement.style;
  const box = { left: vv.offsetLeft, top: vv.offsetTop, width: vv.width, height: vv.height };
  for (const key of VARS) root.setProperty(`--ia-vv-${key}`, `${box[key]}px`);
}

type Box = { left: number; top: number; right: number; bottom: number };

/** What to keep in view: the spotlit elements if any, else the anchor. */
function targets(): Element[] {
  const spotlit = [...document.querySelectorAll('[data-ia-spotlight]')];
  return spotlit.length ? spotlit : [...document.querySelectorAll('[data-ia-anchor]')];
}

/** Whether something else (a sticky header, say) is painted over `el`. */
function covered(el: Element): boolean {
  const r = el.getBoundingClientRect();
  const hit = document.elementFromPoint?.(r.left + r.width / 2, r.top + r.height / 2);
  return !!hit && !el.contains(hit) && !hit.contains(el);
}

/**
 * The sticky header `el` is in, such as a table's column headings, if any.
 * Only what sticks to the TOP: a column stuck to the side still scrolls up and
 * down with its rows.
 */
function stickyAround(el: Element | null): Element | null {
  for (; el; el = el.parentElement) {
    const { position, top } = getComputedStyle(el);
    if (position === 'sticky' && top !== 'auto') return el;
  }
  return null;
}

/** How much of a header's left is taken by a column stuck there, which would
 *  hide a target scrolled under it. */
function stuckWidth(header: Element, target: Element): number {
  return Math.max(0, ...[...header.querySelectorAll('*')]
    .filter((node) => {
      const { position, left } = getComputedStyle(node);
      return position === 'sticky' && left !== 'auto' && !node.contains(target);
    })
    .map(node => node.getBoundingClientRect().width));
}

/** `scrollIntoView` on `el`, but aiming at `box`, which need not be its own. */
function scrollBoxIntoView(el: Element, box: Box, options: ScrollIntoViewOptions) {
  const r = el.getBoundingClientRect();
  const style = (el as HTMLElement).style;
  const before = style.scrollMargin;
  style.scrollMargin = [
    r.top - box.top, box.right - r.right, box.bottom - r.bottom, r.left - box.left,
  ].map(px => `${px + EDGE}px`).join(' ');
  el.scrollIntoView({ ...options, behavior: 'instant' });
  style.scrollMargin = before;
}

function reveal(pop: HTMLElement) {
  followViewport();
  const shown = targets()
    .map(el => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width >= TINY && r.height >= TINY);
  /* A target that is not on show (a link inside a closed menu): the top of
     the page, where an app keeps its menus. */
  if (!shown.length) {
    if (targets().length) {
      document.body.scrollIntoView({ block: 'start', inline: 'start', behavior: 'instant' });
    }
    return;
  }
  const { el, r } = shown[0];
  const box = {
    left: Math.min(...shown.map(s => s.r.left)),
    top: Math.min(...shown.map(s => s.r.top)),
    right: Math.max(...shown.map(s => s.r.right)),
    bottom: Math.max(...shown.map(s => s.r.bottom)),
  };
  const view = window.visualViewport;
  const width = view?.width ?? window.innerWidth;
  const height = (view?.height ?? window.innerHeight) - pop.offsetHeight - 2 * EDGE;
  const sideways = box.left < (view?.offsetLeft ?? 0) || box.right > (view?.offsetLeft ?? 0) + width;

  const inline: ScrollLogicalPosition = !sideways ? 'nearest'
    : box.right - box.left > width - 2 * EDGE ? 'start' : 'center';

  /*
   * In a sticky header, `scrollIntoView` aims at where the element would sit
   * unstuck, throwing its scroller thousands of rows away. So: move only
   * sideways inside the scrollers, then bring what HOLDS the header to the top.
   */
  const sticky = stickyAround(el);
  if (sticky) {
    let holder = sticky.parentElement ?? sticky;
    const stuck = stuckWidth(sticky, el);
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(a);
      if (overflowY !== 'visible' && a.scrollHeight > a.clientHeight) holder = a;
      if (sideways && overflowX !== 'visible' && a.scrollWidth > a.clientWidth) {
        const now = el.getBoundingClientRect();
        const start = now.left - (r.left - box.left);
        const span = box.right - box.left;
        const room = width - stuck;
        a.scrollBy({
          left: span > room - 2 * EDGE ? start - stuck - EDGE : start - stuck - (room - span) / 2,
          behavior: 'instant',
        });
      }
    }
    /* The targets keep their places relative to the first of them. */
    const now = el.getBoundingClientRect();
    const dx = now.left - r.left;
    const dy = now.top - r.top;
    scrollBoxIntoView(
      holder,
      { left: box.left + dx, right: box.right + dx, top: box.top + dy, bottom: box.bottom + dy },
      { block: 'start', inline },
    );
    return;
  }

  if (box.bottom - box.top > height - 2 * EDGE) scrollBoxIntoView(el, box, { block: 'start', inline });
  else {
    scrollBoxIntoView(el, box, { block: 'center', inline });
    /* Lower down, clear of whatever sticks to the top. */
    if (covered(el)) scrollBoxIntoView(el, el.getBoundingClientRect(), { block: 'end', inline: 'nearest' });
  }
}

export function useDockedReveal({ active, popRef, placementKey, anchored, spotlitCount }: {
  active: boolean;
  popRef: RefObject<HTMLElement | null>;
  placementKey: string;
  anchored: boolean;
  spotlitCount: number;
}) {
  useEffect(() => {
    if (!active) return;
    followViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', followViewport);
    vv?.addEventListener('scroll', followViewport);
    return () => {
      vv?.removeEventListener('resize', followViewport);
      vv?.removeEventListener('scroll', followViewport);
      for (const key of VARS) document.documentElement.style.removeProperty(`--ia-vv-${key}`);
    };
  }, [active]);

  useEffect(() => {
    const pop = popRef.current;
    if (!active || !pop) return;
    const root = document.documentElement.style;
    const before = { pad: document.body.style.paddingBottom, scroll: root.scrollPaddingBottom };
    const room = `${pop.offsetHeight + 2 * EDGE}px`;
    /* Room under the page's end, so its last elements can clear the sheet. */
    document.body.style.paddingBottom = room;
    root.scrollPaddingBottom = room;
    const timers = PASSES.map(ms => window.setTimeout(() => reveal(pop), ms));
    /* Once the reader takes hold of the page, leave it where they put it. */
    const stop = (e: Event) => {
      if (e.target instanceof Node && pop.contains(e.target)) return;
      timers.forEach(window.clearTimeout);
    };
    window.addEventListener('touchstart', stop, true);
    window.addEventListener('wheel', stop, true);
    return () => {
      timers.forEach(window.clearTimeout);
      window.removeEventListener('touchstart', stop, true);
      window.removeEventListener('wheel', stop, true);
      document.body.style.paddingBottom = before.pad;
      root.scrollPaddingBottom = before.scroll;
    };
  }, [active, popRef, placementKey, anchored, spotlitCount]);
}
