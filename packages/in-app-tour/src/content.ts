/**
 * Parse a tour content file into typed data, and flatten a tour into the
 * positions the tour mechanism navigates.
 *
 * The document STRUCTURE (sections, entries, field lines) is read by
 * `@sigfried/in-app-markdown`'s `parseDocument` and field readers, and the
 * anchor and placement fields by `@sigfried/in-app-anchor`'s parsers; this
 * file composes them and adds the tour's own fields and beats.
 *
 * One entry can be a context-help topic and a tour step at once, so the
 * parsed entry carries the help fields (`Interactions:`, `Shortcut:`,
 * `Context:`) too. The CONTENT belongs to the host app.
 */

import {
  parseAnchor, parseHighlight, parseOffset, parsePosition, parseSpotlight, parseWidth,
  type Anchor, type Highlight, type Offset, type PopoverSide,
} from '@sigfried/in-app-anchor';
import {
  dedent, fieldOf, isMarginField, parseDocument, readBlockField, readBulletList, readField,
  unknownFieldMessage, unknownFields, type DocEntry, type DocSection,
} from '@sigfried/in-app-markdown';

/**
 * One beat within a tour step: the step keeps its popover and advances
 * through these before moving on. Covers both nested sub-steps and
 * reveal-the-next-bullet, which are the same mechanism.
 */
export interface TourBeat {
  /** Markdown shown for this beat. */
  /**
   * The numbered line. An AUTHORING LABEL — it names the beat in the file and
   * is NOT rendered (2026-09-08). Free to be terse or repetitive; write for
   * whoever is editing, not for a viewer.
   */
  text: string;
  /** The beat's viewer-facing prose. Multi-line. This is what renders. */
  description?: string;
  /**
   * Keep what is already showing and add this beat below it, instead of
   * replacing the popover's contents with this beat alone.
   *
   * **Beats REPLACE by default; `Keep: true` is the opt-in to accumulate.**
   *
   * This is the inverse of what shipped earlier the same day, and the reason
   * is that accumulation did not do the one job it was for. Under
   * accumulate-by-default the newest text sits at the BOTTOM of a growing
   * block, and however hard the old text is dimmed the eye still has to find
   * where to start -- a blue rule and an entrance animation were both tried
   * first (see WORKLOG). Siggie, 2026-08-28: *"the blue line isn't quite doing
   * it. let's change the default to Clear: true."* A beat that replaces has no
   * such problem: what is on screen IS the new thing.
   *
   * Accumulation stays available because a genuine reveal-the-list step still
   * wants it -- it just is not what most beats are.
   */
  keep?: boolean;
  /** Overrides the step's anchor while this beat is showing. */
  anchor?: Anchor;
  /** Overrides the step's `Spotlight:` while this beat is showing. */
  spotlight?: Anchor[];
  /** What the tour DID on entering this beat; rendered in its own band. */
  action?: string;
  /** What this beat ADDS to the app state, as a URL query. See `TourEntry.change`. */
  change?: string;
  /** True when the beat's change came from `Only:`. See `TourEntry.replace`. */
  replace?: boolean;
  /** Overrides the step's `Highlight:` for this beat. */
  highlight?: Highlight;
  /** Overrides the step's `Width:` for this beat. */
  width?: number;
  /** Overrides the step's `Position:` for this beat. */
  position?: PopoverSide;
  /** Overrides the step's `OffsetX:` for this beat. */
  offsetX?: Offset;
}

export interface TourEntry {
  id: string;
  title: string;
  description: string;
  interactions: string[];
  shortcut?: string;
  context?: string;
  /**
   * What this entry points at. Omitted in the markdown means "the element
   * whose target attribute is `<id>`", which is normalised here to
   * `{ kind: 'help-id', arg: id }` so consumers never special-case the
   * default. `Anchor: none` gives `{ kind: 'none' }`.
   */
  anchor: Anchor;
  /**
   * One sentence saying what the tour just did to the app, in the tour's own
   * voice. A step that changes the view without saying so reads as a
   * description of whatever appeared -- the bug this field exists to fix.
   */
  action?: string;
  /**
   * Storage key under which this entry's ALERTS may be dismissed for good.
   *
   * Only alerts, and only when the author asks for it: a `> blockquote` in an
   * entry with no `Once:` is permanent, which is what you want for a caution
   * that is true every time you read the step. `Once:` is for the other kind
   * — the orientation note a first-time visitor needs and a returning one
   * should not have to dismiss again.
   *
   * The KEY is authored rather than derived from the entry id so that the same
   * "you can leave with Escape" note can be written into several entries and
   * silenced by all of them at once, and so renaming an entry does not
   * resurrect a note the viewer already put away.
   */
  once?: string;
  /**
   * What this step ADDS to the app state, as a URL query in the same
   * vocabulary as a share link (e.g. `sel=BodySite~Person`).
   *
   * A DELTA, not a state: a param the step does not name is a param the step
   * does not touch. Entering the step pushes this onto the tour's stack and
   * `back` pops it, so `back` is exact without the step having to describe the
   * whole world — and so a field no step mentions is never disturbed.
   *
   * This was `state`, a full absolute query, until 2026-08-27. The rename is
   * load-bearing: the values look identical either way, and reading an old one
   * as a delta inverts its meaning (docs/TASKS.md item 2).
   *
   * Also set by `Only:`, which carries the same query but replaces rather than
   * adds — see `replace`.
   */
  change?: string;
  /**
   * True when this step's `change` was authored as `Only:` rather than
   * `Change:`: the named selection REPLACES the canvas instead of adding to it.
   *
   * **One field, two verbs, rather than two fields.** `change` is threaded as a
   * bare query string from the parser through `TourPosition` to the host's
   * push handler; a parallel `only?: string` would double every one of those
   * sites and let a step declare both at once. A mode flag beside the query
   * cannot express that contradiction.
   *
   * **Why it exists.** `Change:` is additive by design, which is right for a
   * step that grows a picture one box at a time. It is wrong for a step whose
   * copy describes a specific small canvas — the category content views (8-14
   * classes each) and the two/three-box examples in the Ownership tour. Those
   * accumulated into each other, so by the last category step the canvas was
   * most of the schema while the popover still named one category. Same
   * failure `showCategoryView` already fixed for the ⊞ control, with the same
   * reasoning: a view named "Clinical" has to BE Clinical.
   *
   * **Scalars are unaffected.** `Only: sel=A~B&dir=DOWN` replaces the
   * SELECTION and sets `dir` exactly as `Change:` would. Replacing means
   * "these are the classes on the canvas", not "reset the whole app" — that
   * absolute-state model is the one deliberately removed on 2026-08-27, and
   * nothing here brings it back.
   */
  replace?: boolean;
  /**
   * Which SIDE of the anchor the popover goes on: `left`, `right`, `top` or
   * `bottom`. Authored as `Position: bottom`.
   *
   * Unset means the automatic rule (across the diagram's growth axis inside
   * the canvas, otherwise the side of the anchor with more room). This is the
   * override for when that rule picks badly — Siggie, 2026-08-28, after the
   * relation-menu anchor put the popover straight over the menu it was
   * describing.
   */
  position?: PopoverSide;
  /**
   * How hard to point at the anchor: `Highlight: ring` draws the ring without
   * the scrim, `none` draws nothing at all. Unset means ring-plus-scrim.
   *
   * `none` still resolves the anchor, so the anchor keeps positioning the
   * popover. Emphasis and placement are separate jobs and a step should be
   * able to ask for one without the other (Siggie, 2026-08-28).
   */
  highlight?: Highlight;
  /**
   * `Spotlight: slot-row:Condition.affected_body_site` — the element the ring
   * is drawn around, when that is NOT the anchor. `Anchor:` keeps placing the
   * popover; this only moves the emphasis (Siggie, 2026-09-10: "highlight the
   * affected_body_site row while staying anchored on Condition"). Same
   * grammar as `Anchor:`; `Highlight:` still says how hard to draw it, so
   * `Highlight: none` draws nothing here either.
   *
   * **A list rings several elements at once**, comma- or `~`-separated, the
   * separators `sel=` and `cat=` already take. That needs `Highlight: ring`:
   * the default spotlight dims the page with a `0 0 0 9999px` shadow, and N of
   * those stack into N layers of dimming, each ring's hole darkened by the
   * others. One scrim with several holes wants `clip-path`, which is a bigger
   * change than this was (2026-09-16); `helpContent.test.ts` fails a
   * multi-target spotlight that does not ask for the ring.
   */
  spotlight?: Anchor[];
  /**
   * How wide the popover is for this step, in CSS pixels. `Width: 480`.
   *
   * The default 320 is sized for a step's worth of prose. A step that carries
   * real exposition -- the intro, which explains what the app IS -- reads badly
   * in a narrow column (Siggie, 2026-08-28). Values below 240 are ignored, and
   * the width is capped to the viewport at render.
   */
  width?: number;
  /**
   * Horizontal nudge in CSS pixels, applied after placement. `OffsetX: 260`,
   * or in terms of the anchor's own size: `OffsetX: anchor.width * 1.3`.
   *
   * The multiplier form is the useful one for the canvas: every entity box is
   * the same width today, so `anchor.width * 1.3` clears one box plus a gutter
   * and leaves room for the box the step is about to add (Siggie's own
   * example). Writing it relative to the anchor rather than as a constant
   * keeps it correct if NODE_W changes.
   */
  offsetX?: Offset;
  /**
   * Which tour this entry is a step of, e.g. `Tour: Walkthrough`. Entries
   * without it are help-only: reachable in help mode, never visited by a tour.
   *
   * **The name is the whole field; ORDER COMES FROM THE FILE.** This was a
   * 1-based number until 2026-08-28, which made inserting a step a
   * renumbering of every step after it, and made a duplicate or a gap a silent
   * reorder. Position is now the entry's position in `help-content.md`, so
   * moving a step is moving its block and there is no number to collide.
   *
   * A bare `- **Tour:**` with no value means the default tour, so a file with
   * one tour never has to name it.
   */
  tour?: string;
  /**
   * Where this entry sits in the source file. The tour is ordered by it, so
   * the parser has to record it: `content.entries` is a Map and sections are
   * parsed block by block, neither of which preserves a usable index on its
   * own.
   */
  order: number;
  /**
   * Ordered beats within this step. Absent means the step is a single
   * implicit beat, which is how every step written before beats existed
   * continues to behave.
   */
  beats?: TourBeat[];
}

/**
 * A `## Section` grouping. Organises the source file; nothing in the app
 * renders a section's `title` or `body` today — the popover shows one entry at
 * a time, and both the tour and help mode reach entries through
 * `TourContent.entries`, never through sections.
 *
 * **`body` is unused, not unsupported.** It is parsed and kept for a help mode
 * that wants section intros. Do not conclude from "nothing reads it" that
 * sections can be flattened away: their `## ` headings are what
 * `parseDocument` splits on, a section body is where `TourMetadata:`
 * lives, and they keep the content file legible.
 */
export interface TourSection {
  id: string;
  title: string;
  /** Text between the `##` heading and the first `###` entry. Rendered nowhere. */
  body: string;
  entries: TourEntry[];
  /**
   * The tour this section describes, when its body carries a
   * `- **TourMetadata:**` line. See `TourMeta`.
   */
  tourMeta?: TourMeta;
}

/**
 * What a tour IS, as opposed to what its steps say — the name and a sentence
 * describing it, for a chooser that offers several tours.
 *
 * **Authored in a section's body, not on an entry**, because it belongs to the
 * tour as a whole and a tour has no entry of its own; its steps are entries.
 * Written between the `## ` heading and the first `### ` entry:
 *
 * ```markdown
 * ## The BioData Catalyst Harmonized Model
 * - **TourMetadata:** The BioData Catalyst Harmonized Model
 * - **Description:** Introduction to the model: what it contains and what it's for
 * ```
 *
 * `TourMetadata:` names the tour, and the name must match the `Tour:` field on
 * the steps — that is what ties the description to the walk. A section with no
 * `TourMetadata:` is an ordinary grouping section and gets none of this.
 *
 * A tour with steps but no metadata still runs; the chooser falls back to its
 * name and shows no description. Metadata naming a tour with no steps is the
 * error worth catching, and a test does.
 */
export interface TourMeta {
  /** The tour's name, matching the `Tour:` field on its steps. */
  name: string;
  /** One sentence for the chooser. Markdown allowed. */
  description: string;
  /**
   * A short form of the name for the popover, which prefixes every step's
   * title with the tour it belongs to (TASKS 1c, Siggie 2026-09-09: *"Tour
   * steps don't tell you what tour you're on"*). Absent, the full name is
   * used -- so a tour only authors one when its name is too long to sit in
   * front of a title.
   */
  abbr?: string;
}

export interface TourContent {
  sections: TourSection[];
  entries: Map<string, TourEntry>;
  /**
   * Tour descriptions, keyed by tour name, gathered from every section that
   * carries a `TourMetadata:` block. What a tour chooser reads.
   */
  tourMeta: Map<string, TourMeta>;
  /**
   * What the parser could read but not accept: a field line whose name is
   * not one the file's format knows at that level (`- Anchr: x`). Empty for
   * a clean file. Optional so a test can build a content literal without it.
   */
  problems?: string[];
}

/**
 * One navigable position in the tour: a step, plus which of its beats is
 * showing. This is the shape the tour mechanism (S3b) navigates -- flattening
 * happens here so the mechanism never has to know that beats are nested.
 */
export interface TourPosition {
  entry: TourEntry;
  /**
   * 1-based step number WITHIN ITS TOUR, computed from file order rather than
   * read off the entry — `entry.tour` is the tour's name now, not a position.
   */
  step: number;
  /**
   * 0-based index into `entry.beats`; **-1 at a step's opening position**,
   * which shows the description alone before any beat has revealed. A step
   * with no beats has exactly that one position.
   */
  beatIndex: number;
  /**
   * How many beats this step has, for the reveal dots beside the counter.
   * 0 when the step has none, in which case the popover shows no dots.
   */
  beatCount: number;
  /** The beat itself, if this step has any. */
  beat?: TourBeat;
  /** Elements to ring INSTEAD of the anchor; a beat's wins over its step's. */
  spotlight?: Anchor[];
  /** Emphasis for this position; a beat's wins over its step's. */
  highlight?: Highlight;
  /** Popover width for this position; a beat's wins over its step's. */
  width?: number;
  /** Placement override for this position; a beat's wins over its step's. */
  position?: PopoverSide;
  /** Horizontal nudge for this position; a beat's wins over its step's. */
  offsetX?: Offset;
  /**
   * Everything showing at this position, oldest first: the step's description
   * followed by each beat revealed so far. The LAST block is the one that just
   * appeared; the popover renders the earlier ones dimmed, so a reveal reads as
   * "and now this" rather than as a page of equal-weight prose.
   *
   * A step with no beats has exactly one block. A beat with `Clear: true`
   * starts the list over at itself.
   */
  blocks: string[];
  /**
   * `blocks` joined, which is what a consumer that just wants the text of this
   * position should read. Kept because it is the older shape and because
   * nothing outside the popover needs to know about the reveal.
   */
  text: string;
  /**
   * Where this position is WRITTEN, for finding it in the content file:
   * the entry's `###` slug, plus the 1-based beat ordinal when a beat is
   * showing (`relationship-kinds \u25b82`). Shown only by the authoring
   * toggle -- see `showAddresses` in `TourApi`.
   *
   * The slug is the address because it is the one identifier here that is
   * already unique, already required, and already survives reordering.
   * Explicit `Tour: 3` numbers were removed on 2026-08-28 precisely because
   * inserting a step renumbered every step after it; a derived address must
   * not reintroduce that.
   *
   * Beats get an ordinal and nothing more. They have no anchor of their own
   * in the file -- a beat is a markdown list item -- so there is nothing
   * finer to point at, and Siggie's call (2026-09-07) is that counting the
   * bullets by eye is easier than any string a beat could offer.
   */
  address: string;
  /**
   * What clicking the address copies: the entry's markdown HEADER, `### id`.
   *
   * Not the same string as `address`, deliberately. `address` is for READING
   * on screen, where the beat ordinal is the useful half; this is for PASTING
   * into a file search, where `### entities` lands on the one heading and a
   * bare `entities` also hits every prose mention of the word. Siggie,
   * 2026-09-07: *"what you should copy to clipboard, say for id==entities is
   * `### entities`"*.
   *
   * The beat ordinal is deliberately NOT in here — it is a count you read off
   * the bullets once the search has taken you to the header, and appending it
   * would break the match.
   */
  searchFor: string;
  /** Beat's anchor if it overrides, else the step's. */
  anchor: Anchor;
  /** Beat's action if it has one, else the step's. */
  action?: string;
  /**
   * What this POSITION pushes onto the tour's state stack, or undefined if it
   * pushes nothing. A beat's own `Change:` if it declares one; otherwise the
   * step's, but only on its first beat — see `tourPositions`.
   */
  change?: string;
  /**
   * Whether this position's `change` REPLACES the selection rather than adding
   * to it (`Only:` rather than `Change:`). Travels with `change` and is
   * meaningless without it.
   */
  replace?: boolean;
}

/**
 * The tour a bare `- **Tour:**` joins. Named tours exist so one file can hold
 * several walks over the same entries (Siggie, 2026-08-28), but the common
 * case is one tour, and making every step write its name would be noise.
 */
export const DEFAULT_TOUR = 'Walkthrough';

/**
 * Sections whose `###` headings are prose, not entries, and so are skipped by
 * name. `Format` is where an app may keep its spec inline in the content file.
 * Without this a heading like `### Original unfinished draft text` parses as
 * an entry with an anchor pointing at nothing.
 */
const DEFAULT_SKIP_SECTIONS = ['Format'];

export interface ParseTourOptions {
  /**
   * `## ` sections to skip whole, because their `###` headings are prose, not
   * entries. Default `['Format']`, for a spec kept inline in the content
   * file; a host with its own prose sections (dmvd's `TODO`) lists them all.
   */
  skipSections?: string[];
}

/**
 * Field names each level of the file may carry. A margin-level `- Name: value`
 * line whose name is in none of these is a misspelling (`Anchr:`), and until
 * 2026-09-11 it was silently ignored, indistinguishable from a field
 * deliberately parked. `parseTourContent` reports every such line in
 * `TourContent.problems`, and the content test fails on any.
 */
const ENTRY_FIELDS = new Set([
  'title', 'description', 'interactions', 'shortcut', 'context', 'anchor',
  'spotlight', 'action', 'once', 'change', 'only', 'highlight', 'width',
  'position', 'offsetx', 'tour', 'beats',
]);
const BEAT_FIELDS = new Set([
  'description', 'anchor', 'spotlight', 'action', 'change', 'only',
  'highlight', 'width', 'position', 'offsetx', 'keep',
]);
const SECTION_FIELDS = new Set(['tourmetadata', 'tourabbr', 'description']);

/**
 * Split an entry's lines at its `Beats:` header, parked or not, into the
 * entry's OWN field lines and the beats block.
 *
 * Done before any field reader sees the lines, so no reader has to know that
 * beats exist: a beat's `- Change: x` must not read as the entry's (caught by
 * "pushes its change exactly once"). Beats are always last in an entry, so
 * everything above the header is the entry's own field list.
 */
function cutAtBeats(lines: string[]): { own: string[]; beats?: string[] } {
  const at = lines.findIndex(l => fieldOf(l)?.name === 'beats');
  return at === -1 ? { own: lines } : { own: lines.slice(0, at), beats: lines.slice(at) };
}

/**
 * Parse the `- **Beats:**` block: an ordered list, each item optionally
 * followed by indented `- Field: value` lines.
 *
 * Beat fields follow the same spelling rules as entry fields (`fieldOf`):
 * bold optional, case-insensitive. What tells a beat's fields apart from the
 * entry fields after the block is indent alone — see `isMarginField`. Until
 * 2026-09-10 a beat's `- **Description:**` was silently ignored because this
 * reader matched the plain form only.
 */
export function extractBeats(lines: string[], entryId: string, problems: string[]): TourBeat[] | undefined {
  // `- Beats:` and `- **Beats:**` both open the block; see `fieldOf`. A
  // parked `~~Beats:~~` opens nothing, so its beats drop out with it.
  const headerIdx = lines.findIndex(l => {
    const f = fieldOf(l);
    return f?.name === 'beats' && !f.parked;
  });
  if (headerIdx === -1) return undefined;

  const beats: TourBeat[] = [];
  let current: TourBeat | null = null;
  const push = () => { if (current) beats.push(current); };

  for (let i = headerIdx + 1; i < lines.length; i++) {
    const trimmed = lines[i].trimStart();
    // An entry-level field ends the block; blank lines are allowed inside it.
    if (isMarginField(lines[i])) break;
    /*
     * Raw HTML at the margin ends the block too. `help-content.md` wraps its
     * tours in `<details>`/`<div>` for readability in an editor, and those
     * closing tags sit after the last beat with nothing between them — so
     * without this they were swallowed as that beat's prose and rendered as
     * literal `</details> </div>` in the popover.
     */
    if (lines[i].length > 0 && !/^\s/.test(lines[i]) && /^<\/?[a-z]/i.test(trimmed)) break;
    if (trimmed === '') continue;

    const numbered = trimmed.match(/^(\d+)\.\s+(.*)$/);
    if (numbered) {
      push();
      current = { text: numbered[2].trim() };
      continue;
    }

    // `- Field: value` attached to the beat above it, bold or not. A parked
    // one is skipped; an unknown one is reported.
    const field = fieldOf(trimmed);
    if (field?.parked) continue;
    if (field && current) {
      const { name: key, value } = field;
      if (!BEAT_FIELDS.has(key)) {
        problems.push(unknownFieldMessage(`${entryId} beat ${beats.length + 1}`, key));
        continue;
      }
      /*
       * `Description:` is the beat's viewer-facing prose, and the ONLY field
       * here that runs to more than one line — a beat used to be its numbered
       * line and nothing else, so it could not hold a paragraph or a list.
       * Continuation is by indent, like the entry-level block fields: every
       * following line indented deeper than this `-` belongs to it.
       */
      if (key === 'description') {
        const bulletIndent = lines[i].length - lines[i].trimStart().length;
        const body: string[] = [];
        let j = i + 1;
        for (; j < lines.length; j++) {
          if (lines[j].trim() === '') { body.push(''); continue; }
          const ind = lines[j].length - lines[j].trimStart().length;
          if (ind <= bulletIndent) break;
          body.push(lines[j]);
        }
        while (body.length && body[body.length - 1].trim() === '') body.pop();
        if (body.length) {
          const rest = dedent(body);
          current.description = value ? `${value}\n${rest}` : rest;
        } else {
          current.description = value;
        }
        i = j - 1;
        continue;
      }
      if (key === 'anchor') current.anchor = parseAnchor(value, entryId);
      else if (key === 'spotlight') current.spotlight = parseSpotlight(value, entryId);
      else if (key === 'action') current.action = value.trim();
      else if (key === 'change') current.change = value.trim();
      // `Only:` is `Change:` with the replace flag set. Both write the same
      // field, so a beat declaring both keeps whichever came last rather than
      // pushing two frames.
      else if (key === 'only') { current.change = value.trim(); current.replace = true; }
      else if (key === 'highlight') current.highlight = parseHighlight(value);
      else if (key === 'width') current.width = parseWidth(value);
      else if (key === 'position') current.position = parsePosition(value);
      else if (key === 'offsetx') current.offsetX = parseOffset(value);
      // `- Keep: true`. A bare `- Keep:` counts too: it is a marker, and an
      // author who writes it without a value plainly means it.
      else if (key === 'keep') current.keep = value.trim() !== 'false';
      continue;
    }

    // A plain continuation line wraps the beat's text.
    if (current && !trimmed.startsWith('-')) {
      current.text = `${current.text} ${trimmed}`.trim();
    }
  }
  push();

  return beats.length > 0 ? beats : undefined;
}

function parseEntry({ id, order, lines: all }: DocEntry, problems: string[]): TourEntry {
  problems.push(...unknownFields(all, ENTRY_FIELDS, id));
  const { own: lines, beats: beatLines } = cutAtBeats(all);
  const title = readField(lines, 'Title') ?? id;
  // Description is the one field read as a multi-line block, so a step can
  // hold the prose as drafted. The rest stay single-line by design.
  const description = readBlockField(lines, 'Description') ?? '';
  const interactions = readBulletList(lines, 'Interactions');
  const shortcut = readField(lines, 'Shortcut');
  const context = readField(lines, 'Context');
  const anchor = parseAnchor(readField(lines, 'Anchor'), id);
  const spotlight = parseSpotlight(readField(lines, 'Spotlight'), id);
  const action = readField(lines, 'Action');
  const once = readField(lines, 'Once');
  /*
   * `Only:` is `Change:` carrying a replace flag, so the two share one field.
   * `Change:` wins when both are written: an empty `Change:` is meaningful
   * (push an empty frame), so "which did the author write" cannot be decided
   * by truthiness — only by which field is PRESENT.
   */
  const onlyRaw = readField(lines, 'Only');
  const changeRaw = readField(lines, 'Change');
  const change = changeRaw ?? onlyRaw;
  const replace = changeRaw === undefined && onlyRaw !== undefined ? true : undefined;
  const highlight = parseHighlight(readField(lines, 'Highlight'));
  const width = parseWidth(readField(lines, 'Width'));
  const position = parsePosition(readField(lines, 'Position'));
  const offsetX = parseOffset(readField(lines, 'OffsetX'));
  const beats = beatLines && extractBeats(beatLines, id, problems);
  const tourRaw = readField(lines, 'Tour');
  // `Tour:` names a tour; a bare `- **Tour:**` with no value joins the default
  // one, so a file with a single tour never has to write its name. A parked
  // `~~Tour:~~` does not match at all and leaves this undefined, which is what
  // drops the entry out of the tour while keeping it as help.
  const tour = tourRaw === undefined ? undefined : (tourRaw || DEFAULT_TOUR);

  return {
    id, title, description, interactions, shortcut, context,
    anchor, action, once, change, replace, highlight, width, position, offsetX, tour, order, beats,
    ...(spotlight ? { spotlight } : {}),
  };
}

function parseSection(doc: DocSection, problems: string[]): TourSection {
  const { id, title, body, bodyLines } = doc;
  /*
   * A section whose body names a tour describes that tour, for the chooser.
   * Reuses the entry field readers on the body's lines: the syntax is the same
   * `- **Field:** value`, so a section's metadata is authored exactly like an
   * entry's fields rather than in a second spelling.
   *
   * `Description:` is read as a BLOCK, so a tour description can run to a
   * paragraph the way a step's can.
   */
  problems.push(...unknownFields(bodyLines, SECTION_FIELDS, `section "${title}"`));
  const declared = readField(bodyLines, 'TourMetadata');
  const tourMeta: TourMeta | undefined = declared === undefined
    ? undefined
    // A BARE `- **TourMetadata:**` takes the section's `## ` heading as the
    // tour name. The name would otherwise be written three times per tour --
    // `<summary>`, `## heading`, `TourMetadata:` -- all of which have to agree,
    // with only the first two checked. Omitting the value removes the copy
    // that nothing else pins.
    : {
      name: declared || title,
      description: readBlockField(bodyLines, 'Description')?.trim() ?? '',
      abbr: readField(bodyLines, 'TourAbbr')?.trim() || undefined,
    };

  const entries = doc.entries.map(e => parseEntry(e, problems));
  return { id, title, body, entries, tourMeta };
}

/**
 * Every tour named in the file, in the order their first step appears.
 * One tour is the normal case; the list exists so a second one can be offered
 * without the host hardcoding its name.
 */
export function tourNames(content: TourContent): string[] {
  const seen = new Set<string>();
  for (const e of [...content.entries.values()].sort((a, b) => a.order - b.order)) {
    if (e.tour) seen.add(e.tour);
  }
  return [...seen];
}

/**
 * A tour's name as it travels in a URL: lowercase, non-alphanumerics collapsed
 * to `-`. "Using the Explorer" -> `using-the-explorer`.
 *
 * DERIVED rather than authored, so there is no third spelling of a tour name
 * to keep in agreement (the section heading and `TourMetadata:` are already
 * two, and `parseSection` collapses those with a bare `TourMetadata:`).
 *
 * The cost of deriving: renaming a tour's heading silently invalidates links
 * to it. `tourBySlug` answers `undefined` in that case, and the caller falls
 * back to the first tour rather than guessing at a near match -- a stale link
 * should land somewhere predictable, not somewhere that looks intended. If
 * tour names start churning, the fix is an authored `TourSlug:` field, not
 * fuzzy matching.
 */
export function tourSlug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/**
 * The tour a slug names, or `undefined` if none matches.
 *
 * Compares slug to slug rather than trying to reverse the slugify, which is
 * not invertible. Linear over five tours.
 */
export function tourBySlug(content: TourContent, slug: string): string | undefined {
  const want = tourSlug(slug);
  return tourNames(content).find(n => tourSlug(n) === want);
}

/**
 * Steps of one tour, in FILE ORDER. Entries with no `Tour:` field are
 * help-only.
 *
 * Ordering by file position rather than an authored number is what makes
 * inserting a step a paste rather than a renumber, and what makes a gap or a
 * duplicate impossible to write.
 */
export function tourSteps(content: TourContent, tour?: string): TourEntry[] {
  const name = tour ?? tourNames(content)[0];
  return [...content.entries.values()]
    .filter(e => e.tour !== undefined && e.tour === name)
    .sort((a, b) => a.order - b.order);
}

/**
 * Every navigable position in the tour, in order: each step expanded into its
 * beats, a beatless step contributing exactly one position.
 *
 * This is the seam with the tour mechanism -- it navigates this flat list and
 * never has to know beats are nested. `back` is `positions[i - 1]`, reached by
 * popping the `change` the position being LEFT pushed, so the two directions
 * are inverses rather than both being an absolute apply.
 */
/**
 * A position's address: the entry slug, plus `\u25b8N` for the Nth beat.
 *
 * `beatIndex` is -1 at a step's OPENING position, which addresses as the bare
 * slug -- the opening is the step's own text, so the step's own id names it.
 * Beats are 1-based here to match the ordered list they are authored as.
 */
function addressOf(entryId: string, beatIndex: number): string {
  return beatIndex < 0 ? entryId : `${entryId} \u25b8${beatIndex + 1}`;
}

/**
 * The same address, spelled for a machine: `rows-and-dots` or
 * `rows-and-dots~4`. Rendered as `data-step-address` on every popover, in
 * EVERY build.
 *
 * Separate from `addressOf` because the readers differ: that one feeds the
 * visible tag, which is dev-only.
 * This one is ungated, so `e2e/placement.spec.ts` can navigate by it in a
 * production build, and ASCII, so there is no `\u25b8` to paste into a
 * selector.
 *
 * Derived from the same `entryId`/`beatIndex` rather than being a second
 * string so the two renderings cannot drift apart.
 */
export function stepAddressOf(entryId: string, beatIndex: number): string {
  return beatIndex < 0 ? entryId : `${entryId}~${beatIndex + 1}`;
}

/**
 * The markdown header that declares an entry, which is what the address tag
 * copies: a string that finds exactly one line in the content file.
 */
function searchForEntry(entryId: string): string {
  return `### ${entryId}`;
}

export function tourPositions(content: TourContent, tour?: string): TourPosition[] {
  const positions: TourPosition[] = [];
  tourSteps(content, tour).forEach((entry, i) => {
    // The step number is the entry's rank in this tour, not a field on it.
    const step = i + 1;
    if (!entry.beats || entry.beats.length === 0) {
      positions.push({
        entry, step, beatIndex: 0, beatCount: 0,
        address: addressOf(entry.id, -1),
        searchFor: searchForEntry(entry.id),
        blocks: [entry.description],
        text: entry.description,
        anchor: entry.anchor,
        ...(entry.spotlight ? { spotlight: entry.spotlight } : {}),
        action: entry.action,
        change: entry.change,
        replace: entry.replace,
        highlight: entry.highlight,
        width: entry.width,
        position: entry.position,
        offsetX: entry.offsetX,
      });
      return;
    }
    /*
     * The step's own text IS the first beat, and beats ADD to what is showing
     * rather than replacing it (Siggie, 2026-08-28: "the stuff outside the
     * Beats section is actually the first beat / by default, the beat text is
     * additive on top of that").
     *
     * The old model replaced the body with each beat's text, which forced the
     * author to repeat the description in beat one to avoid it vanishing --
     * `relationship-kinds` does exactly that, and the note beside it asks
     * whether the repetition "reads as a stutter". Under this model it is not
     * a stutter to fix, it is a beat to delete.
     */
    let showing = entry.description ? [entry.description] : [];

    /*
     * THE OPENING POSITION: the step's own text, alone, before any beat has
     * revealed. If the description is beat one then it needs a position of its
     * own -- without one the step opens on description+beat-1 together and the
     * setup can never be read by itself, which is the bug Siggie caught in the
     * `selection-tree` screenshot ("the popover starts on Beat 1, it should
     * start on the stuff before Beat 1").
     *
     * `beatIndex: -1` marks it: it is not one of the authored beats, and the
     * counter shows a bare `2 / 6` there while the beats add reveal dots.
     */
    if (showing.length > 0) {
      positions.push({
        entry, step, beatIndex: -1, beatCount: entry.beats!.length,
        address: addressOf(entry.id, -1),
        searchFor: searchForEntry(entry.id),
        blocks: showing,
        text: showing.join('\n\n'),
        anchor: entry.anchor,
        ...(entry.spotlight ? { spotlight: entry.spotlight } : {}),
        action: entry.action,
        // The step's own change belongs to the position that opens it.
        change: entry.change,
        replace: entry.replace,
        highlight: entry.highlight,
        width: entry.width,
        position: entry.position,
        offsetX: entry.offsetX,
      });
    }

    /*
     * `Width:` is STICKY across beats (Siggie, 2026-09-08): a beat that sets it
     * governs every later beat until another one changes it, rather than each
     * beat falling back to the step's width.
     *
     * The reasoning is that a width is a property of the PICTURE a run of beats
     * is building, not of one popover — a step that narrows to show a checkbox
     * and then keeps narrating that checkbox should not snap back to 800 on the
     * next beat. Only `Width:` is sticky; `Anchor:`, `Position:` and `OffsetX:`
     * still inherit from the step, because those say WHERE this one popover
     * goes and a stale one strands it away from what it points at.
     */
    let stickyWidth = entry.width;

    entry.beats.forEach((beat, beatIndex) => {
      // A beat REPLACES what is showing unless it asks to `Keep:` it.
      /*
       * The DESCRIPTION is what renders; the numbered line is a label and is
       * never shown.
       *
       * No fallback to the label: a beat with no `Description:` renders NO
       * text, which is a shape worth having (Siggie, 2026-09-08) — a beat that
       * only moves the anchor or pushes a `Change:` is a real thing to author,
       * and a fallback would leak the label to the viewer with no way to
       * suppress it. An empty block is filtered out downstream, so such a beat
       * shows its title and whatever the previous beat kept.
       */
      const shown = beat.description ?? '';
      showing = beat.keep ? [...showing, shown] : [shown];
      if (beat.width !== undefined) stickyWidth = beat.width;
      positions.push({
        entry, step, beatIndex, beat, beatCount: entry.beats!.length,
        address: addressOf(entry.id, beatIndex),
        searchFor: searchForEntry(entry.id),
        blocks: showing,
        text: showing.join('\n\n'),
        anchor: beat.anchor ?? entry.anchor,
        ...((beat.spotlight ?? entry.spotlight)
          ? { spotlight: (beat.spotlight ?? entry.spotlight)! } : {}),
        action: beat.action,
        // Inherited like `anchor`: a beat that does not move the popover keeps
        // the step's placement rather than snapping back to automatic.
        highlight: beat.highlight ?? entry.highlight,
        width: stickyWidth,
        position: beat.position ?? entry.position,
        offsetX: beat.offsetX ?? entry.offsetX,
        /*
         * A beat inherits the step's anchor and action, but NOT its `change`
         * or `action`: the OPENING position above owns both, and a beat pushes
         * only a `change` it declares itself.
         *
         * Under absolute state every beat re-applied the step's full query,
         * which was harmless because re-applying the same absolute state is
         * idempotent. Pushing the same delta once per beat is NOT — a
         * four-beat step would push four frames and `back` would crawl out of
         * them one useless pop at a time. Since 2026-08-28 the step opens on
         * its own position, so that is where its change belongs; letting beat
         * 0 also push it would double-count the very thing this guards.
         */
        change: beat.change,
        replace: beat.replace,
      });
    });
  });
  return positions;
}

/**
 * The POSITION index that opens step `step` (1-based), for a caller that has a
 * step number and needs the index `startTour`/`goToStep` take.
 *
 * The two are not the same number once a step has beats: `tourPositions`
 * expands each step into its beats, so step 3 of a tour whose first two steps
 * have four beats each is position 10. Everything that navigates works in
 * positions; everything a reader SEES -- the `n / N` counter, the map's step
 * column, a `?step=` link -- is a step number. This is the one conversion
 * between them.
 *
 * Returns the step's FIRST position, which is its opening (the state before
 * any beat is revealed), matching what the map's rows point at.
 *
 * `undefined` when no such step exists, leaving "what should a bad step number
 * do" to the caller rather than silently clamping here.
 */
export function positionOfStep(
  content: TourContent, tour: string | undefined, step: number,
): number | undefined {
  const i = tourPositions(content, tour).findIndex(p => p.step === step);
  return i === -1 ? undefined : i;
}

export function parseTourContent(markdown: string, options: ParseTourOptions = {}): TourContent {
  const problems: string[] = [];
  const sections = parseDocument(markdown, { skipSections: options.skipSections ?? DEFAULT_SKIP_SECTIONS })
    .map(s => parseSection(s, problems));
  const entries = new Map<string, TourEntry>();
  for (const section of sections) {
    for (const entry of section.entries) entries.set(entry.id, entry);
  }

  // Tour descriptions, gathered across sections and keyed by the tour they
  // name — so a chooser looks a tour up by name rather than walking sections.
  const tourMeta = new Map<string, TourMeta>();
  for (const section of sections) {
    if (section.tourMeta) tourMeta.set(section.tourMeta.name, section.tourMeta);
  }

  // Loud in the console while authoring, red in the content test.
  if (problems.length) console.warn(`[tour-content] ${problems.length} problem(s):\n  ${problems.join('\n  ')}`);

  return { sections, entries, tourMeta, problems };
}
