/**
 * Where a popover goes and how wide it is: the authored placement fields
 * (`Highlight:`, `Position:`, `Width:`, `OffsetX:`) and the inline style they
 * become.
 *
 * Placement itself is CSS anchor positioning (`anchor.css`): nothing here reads
 * a screen position to set another element's. What stays numeric is the
 * popover's OWN width -- a choice about how wide prose should be, not a
 * measurement of anything on screen.
 */

/**
 * How much emphasis the anchor gets, as authored by `Highlight:`.
 *
 *  - `dim` (the default): the ring PLUS the scrim over everything else.
 *  - `ring`: the ring alone. For a step whose anchor is one control among
 *    several the reader is meant to compare, where dimming the rest hides the
 *    context the step is talking about.
 *  - `none`: draw nothing. The anchor still resolves, so it still POSITIONS
 *    the popover -- which is the point: a step can point the popover at
 *    something without visually seizing it.
 */
export type Highlight = 'dim' | 'ring' | 'none';

/**
 * Where the popover goes, as authored by `Position:` — a CSS `position-area`.
 *
 * `left`, `right`, `top` and `bottom` are this format's own shorthands, mapped
 * by `popoverPosition`; anything else is passed to CSS verbatim, so an author can
 * write any value the property takes (`center`, `span-all`, `block-end
 * span-inline-start`, …) without this package tracking the grammar. A string
 * rather than a union for that reason — there is no list to keep current.
 *
 * An invalid value is dropped by the browser and the popover falls back to its
 * automatic placement, so a typo costs the override rather than the tour. The
 * content test is what catches it: it checks every authored `Position:` with
 * `CSS.supports`, the browser's own grammar.
 */
export type PopoverSide = string;

/**
 * A parsed `OffsetX:` — pixels, or a multiple of one of the anchor's own
 * dimensions.
 *
 * Deliberately NOT a general expression. `anchor.width * 1.3` is the shape
 * Siggie asked for, and a closed grammar that covers it is a regex; anything
 * that would evaluate authored arithmetic is a code path taking input from a
 * markdown file, for no reader-visible gain.
 */
export type Offset =
  | { px: number }
  | { of: 'width' | 'height'; times: number };

/**
 * `Width: 480` — the popover's width in CSS pixels for this step.
 *
 * Clamped to a sane band rather than trusted: below ~240 the prose is a column
 * of single words, and a popover wider than the viewport is not a popover.
 * The upper bound is applied at render, where the viewport width is known.
 */
export function parseWidth(value: string | undefined): number | undefined {
  const n = Number(value?.trim());
  return Number.isFinite(n) && n >= 240 ? n : undefined;
}

/**
 * `Highlight: ring|dim|none`. Like `Position:`, an unrecognised value is
 * ignored rather than throwing, so a typo costs the override and not the tour.
 */
export function parseHighlight(value: string | undefined): Highlight | undefined {
  const v = value?.trim().toLowerCase();
  return v === 'dim' || v === 'ring' || v === 'none' ? v : undefined;
}

/**
 * `Position: left|right|top|bottom`, or any CSS `position-area` value.
 *
 * Passed through rather than checked against a keyword list: `position-area`
 * has a large grammar, a list of it would go stale, and the browser already
 * owns the real one. An unknown value reaches CSS, is dropped there, and the
 * popover falls back to automatic placement — a typo costs the override, not
 * the tour. `helpContent.test` validates the authored values with
 * `CSS.supports` so a typo fails a test rather than only looking wrong.
 */
export function parsePosition(value: string | undefined): PopoverSide | undefined {
  const v = value?.trim().toLowerCase();
  return v || undefined;
}

/**
 * `OffsetX: 260` | `OffsetX: anchor.width * 1.3` | `OffsetX: -anchor.height`.
 *
 * `parentBox` is accepted as a synonym for `anchor`: that is the word Siggie
 * used when asking for the field, and an author who writes it means the thing
 * the popover is anchored to.
 */
export function parseOffset(value: string | undefined): Offset | undefined {
  const v = value?.trim();
  if (!v) return undefined;

  const num = Number(v);
  if (Number.isFinite(num)) return { px: num };

  const m = v.match(/^(-)?(?:anchor|parentBox)\.(width|height)(?:\s*\*\s*(-?[\d.]+))?$/i);
  if (!m) return undefined;
  const [, neg, dim, mult] = m;
  const times = mult === undefined ? 1 : Number(mult);
  if (!Number.isFinite(times)) return undefined;
  return { of: dim.toLowerCase() as 'width' | 'height', times: neg ? -times : times };
}

/**
 * Default popover width, used only when nothing better can be worked out —
 * a step with no text at all. `Width:` overrides it, and so does `autoWidth`.
 */
const POPOVER_W = 320;

/**
 * The band `autoWidth` picks from.
 *
 * The floor is the OLD flat default, deliberately: auto width replaces a
 * constant 320, and a step that used to get 320 must not come out narrower
 * than it was. 800 is the widest any authored step asks for.
 *
 * (300 was tried as the floor first. Every existing unauthored step is short
 * enough to land on the floor, so it just narrowed all fifteen of them —
 * a change with no upside.)
 */
const AUTO_MIN = 320;
const AUTO_MAX = 800;

/**
 * Rough px of horizontal room one character of body text occupies, and the
 * line height that goes with it.
 *
 * Sized for the ~16px body dmvd actually renders (`--help-font-size` in
 * `explore/helpTheme.css`), not the package's 13px default: a lowercase
 * average runs a bit over half the em. A host that sets a very different
 * font size gets a proportionally wrong estimate — acceptable, because these
 * only ever feed a CLAMPED square root, so being off by a fifth moves the
 * result by a tenth and the floor and ceiling absorb the rest. Measuring the
 * real text would mean rendering it twice and a layout pass per beat.
 */
const CHAR_W = 8;
const LINE_H = 24;
/**
 * Wideness knob: how much wider than tall the text block is aimed to be.
 *
 * Tuned against the resulting HEIGHT rather than by eye, since height is the
 * thing that actually goes wrong, and then against LINE COUNT once real model
 * descriptions started arriving.
 *
 * Raised from 2.0 to 3.0 on 2026-09-08 (Siggie, of a 435-character class
 * description: "i think that popover should have been wider anyway"). At 2.0
 * that paragraph got a 409px column and ran to ten lines — a narrow, tall
 * block for one paragraph of prose. At 3.0 it is 501px and eight lines, while
 * the short authored beats are untouched: they were already sitting on the 320
 * floor and stay there (17 of the 33 real blocks measured, against 20 at 2.0).
 *
 * 1.2 was the first attempt and far too timid; 4.0+ starts widening text short
 * enough not to need it.
 */
const ASPECT = 3.0;

/**
 * Pick a width from how much text there is.
 *
 * **Why area rather than length buckets.** The popover's real problem is
 * HEIGHT: text that overflows gets clamped by `maxHeight` and scrolls, or
 * shoves the popover away from the thing it is pointing at. Width is the only
 * lever that trades height away. So the question is not "is this text long"
 * but "how wide must this be to stay under a sane height", which is an area
 * problem: `chars × CHAR_W × LINE_H` is roughly the area the text needs, and
 * for a box of that area with aspect ratio `ASPECT` the width is its square
 * root. That is smooth — one character more never jumps the width 150px the
 * way a bucket boundary does — and it has one tunable instead of three
 * thresholds.
 *
 * **Markdown is counted, not stripped.** Syntax characters (`**`, `- `, `|`)
 * cost width in a table or a list even though they are not rendered as text,
 * so counting them is closer to right than not, and stripping markdown here
 * would mean parsing it twice.
 *
 * **Beats are not smoothed.** With `Keep:` the blocks grow as beats reveal, so
 * this recomputes and the popover can widen mid-step. Deliberate for now
 * (Siggie, 2026-09-08: "let's see how it works without worrying about width
 * changes across beats"); if it reads as jumpy the fix is to take the max over
 * the step's positions rather than to reintroduce buckets.
 */
export function autoWidth(text: string): number {
  const chars = text.trim().length;
  if (chars === 0) return POPOVER_W;
  return Math.round(
    Math.min(AUTO_MAX, Math.max(AUTO_MIN, Math.sqrt(chars * CHAR_W * LINE_H * ASPECT))),
  );
}

/**
 * The popover's style: its WIDTH, and either "centre it here" or "let CSS
 * anchor it".
 *
 * There is no arithmetic about the anchor left in here, because there is no
 * anchor rect to do arithmetic with. When the step has an anchor, everything
 * about where the popover goes -- which side, flipping when that side does not
 * fit, staying on screen, tracking the element through scrolls and relayouts --
 * is `position-anchor` / `position-area` / `position-try-fallbacks` in
 * `help.css`, and all this returns is the couple of values CSS cannot know:
 * how wide the author wants the box, and which side to prefer.
 *
 * The two branches are more alike than they look, and the UNANCHORED one is
 * the model: `top: 50%` plus a `-50%` translate centres on the popover's real
 * height, which the browser knows and this function does not. The anchored
 * branch now says the same kind of thing about both axes at once.
 */
export function popoverPosition(
  anchored: boolean,
  side?: PopoverSide,
  offsetX?: Offset,
  width?: number,
  region?: DOMRect | null,
  /** `'below'` when the anchor is a box in an LR diagram; see `anchorSide`. */
  growth?: 'below',
): React.CSSProperties {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // An authored width is capped to the viewport: a step should be able to ask
  // for a wide popover, not for one that does not fit on the screen.
  const W = Math.min(width ?? POPOVER_W, vw - 16);

  /*
   * No anchor: centre it, BOTH ways.
   *
   * This used to subtract a hardcoded `EST_H = 260` from the viewport height,
   * which is only correct for a popover that happens to be 260px tall. The
   * tour's intro step is nearer 670 and sat visibly low (Siggie, 2026-08-28).
   *
   * A `-50%` translate centres on the popover's REAL height, which the browser
   * knows and this function does not — no measurement, no re-render, exact at
   * any height. `maxHeight` keeps a very tall one on screen, and the body
   * scrolls inside it.
   *
   * Centred on the HOST'S REGION when it named one (`centerOn`), not the
   * viewport: an unanchored step centred on the whole window sits half over
   * the left panel, which is usually what the step is talking about. Falls
   * back to the viewport when no region is named or it is not mounted.
   */
  if (!anchored) {
    const box = region ?? new DOMRect(0, 0, vw, vh);
    /*
     * Clamped to the VIEWPORT, not to the region. A narrow region would
     * otherwise push a wide popover off-screen, and a popover taller than the
     * region should overflow it rather than be squeezed — the region says
     * where to centre, not how big the popover may be.
     */
    const cx = box.left + box.width / 2;
    /*
     * Vertically the region is IGNORED and the viewport's midline used.
     *
     * The popover's height is unknown here — that is what the `-50%` translate
     * buys — so a centre near the top or bottom of a short region cannot be
     * clamped without it. The viewport midline is the one line that is safe at
     * every height, and the panels this centres over are full-height anyway,
     * so their midline IS the viewport's. Horizontal is where the difference
     * actually lay.
     */
    const left = Math.max(8, Math.min(cx - W / 2, vw - W - 8));
    /*
     * `Position: bottom` on an unanchored step pins it to the viewport's
     * bottom edge instead, for a step that wants the diagram above it clear.
     * Any other value keeps the centring: there is no anchor for it to name
     * a side of.
     */
    if (side === 'bottom') {
      return { left, top: 'auto', bottom: 16, maxHeight: `${vh - 32}px`, width: W };
    }
    return {
      left,
      top: '50%',
      transform: 'translateY(-50%)',
      maxHeight: `${vh - 16}px`,
      width: W,
    };
  }

  /*
   * Anchored. `position-area` picks the side; the rest is in `help.css`.
   *
   * An authored `Position:` beats the automatic rule (Siggie, 2026-08-28): the
   * automatic rule knows about the diagram's growth axis, and cannot know that
   * a step is about to open a menu into the space it just chose. It is still
   * only a PREFERENCE -- `position-try-fallbacks` will flip out of it rather
   * than let the popover hang off the screen, which is the same "an override
   * should be able to pick a bad side, not push it off-screen" the clamp used
   * to enforce by hand.
   *
   * An authored `Position:` IS a `position-area`, passed to CSS verbatim --
   * `left`, `right`, `top` and `bottom` are already valid values of it, so
   * there is no mapping table. They used to be rewritten to span one END of
   * the cross axis (`inline-end span-block-end`); a bare keyword means
   * `span-all`, which centres the popover along the anchor instead of hanging
   * it off one corner (Siggie, 2026-09-20: "i would be ok with everything
   * changing from end to all and if it looks bad we add the extra bit").
   * An author who wants the old behaviour writes it out.
   */
  /*
   * No authored side. In LR the diagram grows rightwards, so go BELOW the box;
   * otherwise beside it. `position-try-fallbacks` supplies the "and if there is
   * no room there" half that used to be an explicit `below + wantH <= vh - 8`
   * test.
   */
  const area = side
    ?? (growth === 'below' ? 'block-end span-inline-end' : 'inline-end span-block-end');

  return {
    positionArea: area,
    width: W,
    ...offsetStyle(offsetX),
  } as React.CSSProperties;
}

/**
 * An authored `OffsetX:`, as a margin.
 *
 * `anchor.width * 1.3` is the form Siggie asked for and the reason the offset
 * is relative rather than a constant: every entity box is the same width, so
 * that clears one box plus a gutter and leaves room for the box the step is
 * about to add -- and it stays correct if NODE_W changes.
 *
 * `anchor-size()` states that relationship directly, where the old code had to
 * read `r.width` off a measurement to multiply it. A margin rather than an
 * adjusted `left`, because the popover no longer HAS a `left` to adjust: it is
 * placed by `position-area`, and a margin nudges it within that placement --
 * and, unlike the old code, keeps working when a fallback flips it.
 */
function offsetStyle(offsetX: Offset | undefined): React.CSSProperties {
  if (!offsetX) return {};
  const dx = 'px' in offsetX
    ? `${offsetX.px}px`
    : `calc(anchor-size(${offsetX.of}) * ${offsetX.times})`;
  return { marginLeft: dx };
}
