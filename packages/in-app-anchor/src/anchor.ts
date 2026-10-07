/**
 * Anchors: what a piece of content points at, as authored, and the element
 * that answers it at runtime.
 *
 * THE SEAM. Content says `Anchor: kind:arg`. This package splits the pair and
 * matches the whole string against an attribute the HOST wrote on the
 * element, under a name the host chooses (`targetAttr`). It never interprets a kind: the host decides what each kind means
 * by choosing which elements to tag with it.
 */

/**
 * What a step points at. The parser deliberately does NOT interpret the
 * `kind:argument` form: knowing what an `entity-row` IS belongs to the host, and
 * this file has to stay host-agnostic for the package extraction. It splits the
 * pair and stops; the host decides what each kind means by choosing which
 * elements to tag with it. A content format's default (dmvd: an entry's own id) is the caller's.
 */
export type Anchor =
  /** No anchor: centre the popover, ring nothing. Authored as `Anchor: none`. */
  | { kind: 'none' }
  /** `kind:argument`, matched at runtime against the host's target attribute. */
  | { kind: string; arg: string };

/** Parse an `Anchor:` value into an Anchor. `fallbackId` is the entry id. */
export function parseAnchor(raw: string | undefined, fallbackId: string): Anchor {
  const value = raw?.trim();
  // Omitted: point at the element tagged with this entry's own id. This is
  // what every pre-Anchor help entry means, so they keep working untouched.
  if (!value) return { kind: 'help-id', arg: fallbackId };
  if (value === 'none') return { kind: 'none' };
  const colon = value.indexOf(':');
  // A bare id with no colon is shorthand for `help-id:<id>`.
  if (colon === -1) return { kind: 'help-id', arg: value };
  return { kind: value.slice(0, colon).trim(), arg: value.slice(colon + 1).trim() };
}

/**
 * Parse a `Spotlight:` value: one anchor, or several separated by `,` or `~`.
 *
 * An HTML comment is stripped first — authors leave notes beside the field
 * (`Spotlight: node-box:Visit <!-- and QuestionnaireItem -->`) and the comment
 * would otherwise become part of the last anchor's `arg`.
 *
 * Returns undefined for an absent or empty field, so "no spotlight" stays
 * distinct from "a spotlight that resolved to nothing".
 */
export function parseSpotlight(
  raw: string | undefined, fallbackId: string,
): Anchor[] | undefined {
  const value = raw?.replace(/<!--[\s\S]*?-->/g, '').trim();
  if (!value) return undefined;
  const parts = value.split(/[,~]/).map(s => s.trim()).filter(Boolean);
  return parts.length ? parts.map(p => parseAnchor(p, fallbackId)) : undefined;
}

/**
 * Resolve an anchor to its element: ONE `querySelectorAll` for the whole
 * anchor string, whatever kind it names.
 *
 * Every anchorable element carries its own anchor in the host's target
 * attribute (`targetAttr`, e.g. `data-help-id`) -- `node-box:Participant`,
 * `slot-row:MeasurementObservation.observation_type` -- written by the host at
 * its render site. The host names the attribute; the package never assumes one. `help-id:<id>` is the degenerate
 * case where the kind prefix is the anchor, hence the shape below.
 *
 * Returning null is normal, not an error: the element may be collapsed, not
 * part of the current view, or simply not rendered yet. Callers degrade to an
 * unringed popover; nothing throws.
 *
 * `CSS.escape` because a hand-authored anchor is arbitrary text and must not
 * be able to break out of the selector.
 */
export function resolveAnchor(anchor: Anchor | undefined, targetAttr: string): Element | null {
  // Destructured rather than narrowed on `anchor.kind`: the union's second
  // member is `{ kind: string; arg: string }`, so `kind === 'none'` does not
  // exclude it and TS keeps `arg` off the narrowed type.
  if (!anchor) return null;
  const { kind } = anchor;
  if (kind === 'none') return null;
  const { arg } = anchor as { kind: string; arg: string };
  const tag = kind === 'help-id' ? arg : `${kind}:${arg}`;
  const found = document.querySelectorAll(`[${targetAttr}="${CSS.escape(tag)}"]`);
  /*
   * `querySelectorAll`, not `querySelector`, because a tag is NOT unique.
   *
   * A host may legitimately render one thing twice: dmvd lists three classes
   * in two categories each, so `entity-row:BodySite` matches two rows. Taking
   * the first in document order picks whichever sorts first, and if THAT one
   * is inside a collapsed section it is a zero-height element -- the popover
   * then anchors to a line with no height at an arbitrary place.
   *
   * So: the first match that is actually showing, falling back to the first
   * match at all (every copy collapsed is still a better answer than null).
   */
  if (found.length < 2) return found[0] ?? null;
  return [...found].find(el => el.getBoundingClientRect().height > 0)
    ?? found[0];
}
