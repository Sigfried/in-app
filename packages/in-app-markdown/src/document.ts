/**
 * The content-file DOCUMENT STRUCTURE: `## sections` of `### entries`, each
 * entry a run of `- **Field:** value` lines.
 *
 * Owned here rather than by the packages that read the fields, so that one
 * entry can be a help topic and a tour step at once and is written once
 * (Siggie, 2026-09-30). This file knows the STRUCTURE and nothing about any
 * field's meaning: tour and help each declare the fields they read and parse
 * them with the readers below.
 *
 * Pure functions, no dependencies.
 */

/** One `### entry`: its id, where it sits in the file, and its raw lines. */
export interface DocEntry {
  /** The `### ` heading text, trimmed. */
  id: string;
  /**
   * Position in the file, counted ACROSS sections. A tour is ordered by it,
   * so it must not restart per section.
   */
  order: number;
  /** Every line after the `### ` heading, up to the next entry or section. */
  lines: string[];
}

/** One `## section`. */
export interface DocSection {
  /** The heading slugified: lower-case, non-alphanumerics collapsed to `-`. */
  id: string;
  /** The `## ` heading text, or `'Unknown'` for a block with none. */
  title: string;
  /**
   * Lines between the `## ` heading and the first `### ` entry, with the
   * `<details>`/`<summary>` wrapper markup removed. Where section-level
   * fields (a tour's metadata, say) are authored.
   */
  bodyLines: string[];
  /** `bodyLines` joined and trimmed. */
  body: string;
  entries: DocEntry[];
}

export interface ParseDocumentOptions {
  /**
   * `## ` headings whose `###` sub-headings are prose, not entries, and so
   * are skipped whole — an inline format spec, an authoring TODO list.
   * Without this a heading like `### Original unfinished draft text` parses
   * as an entry.
   */
  skipSections?: Iterable<string>;
}

/**
 * Structural markup that ends a multi-line field: the `<details>`/`</details>`
 * wrappers that let each `## Section` fold when the file is read on GitHub,
 * and their `<summary>`. These sit in the file for the READER; they are never
 * part of an entry's content.
 */
export const SECTION_MARKUP = /^<\/?(?:details|summary)\b[^>]*>$/i;

/**
 * Split a content file into sections and entries.
 *
 * HTML comments are removed first — authors leave notes beside entries.
 *
 * Sections are split on their own `## ` heading, the way entries split on
 * `### ` — the heading IS the boundary. It used to split on `^---$`, so a
 * `## ` heading with no separator above it was absorbed into the section
 * before it and its section-level fields were silently dropped. A heading
 * cannot be left out — it is the thing being written — so this makes that
 * class of bug impossible rather than catchable. `---` is decorative.
 *
 * A block before the first `## ` (the file's `# title`, say) is skipped.
 */
export function parseDocument(markdown: string, options: ParseDocumentOptions = {}): DocSection[] {
  const skip = new Set(options.skipSections ?? []);
  const cleaned = markdown.replace(/<!--[\s\S]*?-->/g, '').trim();
  const sectionBlocks = cleaned.split(/(?=^## )/m).map(b => b.trim()).filter(Boolean);

  const sections: DocSection[] = [];
  let order = 0;
  for (const block of sectionBlocks) {
    if (!block.match(/^## /m)) continue;
    const heading = block.match(/^##\s+(.+)$/m)?.[1].trim();
    if (heading && skip.has(heading)) continue;
    sections.push(parseSection(block, () => order++));
  }
  return sections;
}

function parseSection(block: string, nextOrder: () => number): DocSection {
  const lines = block.split('\n');
  // FIND the heading rather than assuming line 0. Each section may be wrapped
  // in `<details>`/`<summary>` so the file folds on GitHub, which puts two
  // lines above the `## `.
  const headerIdx = lines.findIndex(l => /^##\s+/.test(l));
  const titleMatch = headerIdx === -1 ? null : lines[headerIdx].match(/^##\s+(.+)$/);
  const title = titleMatch ? titleMatch[1].trim() : 'Unknown';
  const id = title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const bodyLines: string[] = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    if (lines[i].startsWith('### ')) break;
    // The wrapper's own markup is not section prose.
    if (SECTION_MARKUP.test(lines[i].trim())) continue;
    bodyLines.push(lines[i]);
  }

  const entries: DocEntry[] = [];
  for (const entryBlock of block.split(/(?=^### )/m)) {
    if (!entryBlock.startsWith('### ')) continue;
    const [header, ...rest] = entryBlock.trim().split('\n');
    const match = header.match(/^###\s+(.+)$/);
    if (!match) continue;
    entries.push({ id: match[1].trim(), order: nextOrder(), lines: rest });
  }

  return { id, title, bodyLines, body: bodyLines.join('\n').trim(), entries };
}

// ── Field readers ──────────────────────────────────────────────────────────

/** A `- Field: value` line, read. */
export interface Field {
  /** Lower-cased field name. */
  name: string;
  /** The text after the colon, with the author's own markdown intact. */
  value: string;
  /** Struck through (`~~Field:~~`): written down but treated as absent. */
  parked: boolean;
}

/**
 * Split `- **Field:** value` into a lower-cased name and its value, with the
 * format's `**` gone. Returns undefined for any line that is not a field
 * bullet — ordinary prose bullets inside a block field included.
 *
 * **Tolerant by design.** Bold markers are optional and names are
 * case-insensitive: two spellings of one field used to mean two outcomes, and
 * an entry field written the "wrong" way parsed as NOTHING — no error, the
 * field simply absent.
 *
 * Strikethrough marks the field PARKED. Three spellings, all read the same:
 * `~~Field:~~ value`, `~~Field~~: value`, and the whole line after the bullet
 * `~~Field: value~~`. Bold may sit inside or outside the tildes. A parked field
 * still ends a block like any field and is not reported as a misspelling, but
 * no lookup matches it.
 *
 * ⚠️ **The `**` strip applies to the NAME only, never the value.** Stripping
 * the whole line silently ate an author's own bold in a one-line field.
 */
export function fieldOf(line: string): Field | undefined {
  const m = line.trimStart().match(/^-\s+(.*)$/);
  if (!m) return undefined;
  /*
   * Two views of the same line: `rest` with every `**` gone, used ONLY to find
   * the name and the colon that ends it, and `raw` untouched, which the value
   * is sliced from.
   */
  const raw = m[1].trim();
  let rest = raw.replace(/\*\*/g, '').trim();
  let parked = false;
  if (rest.startsWith('~~')) {
    const close = rest.indexOf('~~', 2);
    if (close === -1) return undefined;
    parked = true;
    rest = close === rest.length - 2
      ? rest.slice(2, close)                                    // ~~Field: value~~
      : `${rest.slice(2, close)}${rest.slice(close + 2)}`;     // ~~Field:~~ value, ~~Field~~: value
  }
  const colon = rest.indexOf(':');
  if (colon === -1) return undefined;
  const name = rest.slice(0, colon).trim();
  // A field name is a single word; anything else is prose that has a colon in
  // it, which is common in a block field's bullet list.
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return undefined;
  return { name: name.toLowerCase(), value: valueOf(raw, name), parked };
}

/**
 * The text after `<name>:` in the ORIGINAL line, with the format's own `**` and
 * `~~` around the name removed but the author's markdown left alone.
 */
function valueOf(raw: string, name: string): string {
  const at = raw.toLowerCase().indexOf(name.toLowerCase());
  if (at === -1) return raw.replace(/\*\*/g, '').trim();   // unreachable in practice
  const after = raw.slice(at + name.length);
  // Whatever punctuation closes the name -- `**`, `~~`, the colon -- then the
  // value. A `~~Field: value~~` closes with tildes at the END of the line too.
  const val = after.replace(/^(?:\*\*|~~)*\s*:\s*(?:\*\*|~~)*/, '');
  return val.replace(/~~$/, '').trim();
}

/** The name of a LIVE (not parked) field on this line, for lookups by name. */
const liveName = (line: string): string | undefined => {
  const f = fieldOf(line);
  return f && !f.parked ? f.name : undefined;
};

/**
 * Is this line a MARGIN field — one that ends whatever block is open?
 *
 * Decided by INDENT, not by the bold markers: an entry's fields sit at the
 * margin, while a block's continuation lines, a nested list's own fields and a
 * prose bullet inside a description are all indented. Every block reader
 * shares this one rule so the same line cannot end one kind of block and not
 * another.
 */
export function isMarginField(line: string): boolean {
  return line.length > 0 && !/^\s/.test(line) && fieldOf(line) !== undefined;
}

/**
 * A one-line field's value: the first LIVE field of that name in `lines`, at
 * any indent. `undefined` when absent or parked; `''` when present and empty,
 * which a caller may read as meaningful.
 */
export function readField(lines: string[], name: string): string | undefined {
  const key = name.toLowerCase();
  for (const line of lines) {
    const field = fieldOf(line);
    if (field && field.name === key && !field.parked) return field.value;
  }
  return undefined;
}

/**
 * A field read as a multi-line MARKDOWN BLOCK: the text after the colon, plus
 * every following line up to the next margin field or section markup.
 *
 * A blank line does NOT end it: a field can hold two paragraphs, and stopping
 * at the blank would silently drop the second.
 *
 * Continuation lines are DEDENTED by the block's common indent, because
 * markdown reads four leading spaces as a code block — the authored indent is
 * there to show the lines belong to the field, and must not survive into the
 * markdown.
 */
export function readBlockField(lines: string[], name: string): string | undefined {
  const key = name.toLowerCase();
  const idx = lines.findIndex(l => liveName(l) === key);
  if (idx === -1) return undefined;

  const first = fieldOf(lines[idx])!.value;
  const rest: string[] = [];
  for (let i = idx + 1; i < lines.length; i++) {
    if (isMarginField(lines[i])) break;
    // A `</details>` after a section's LAST entry sits inside that entry's
    // block, since nothing else ends it; without this it renders as literal
    // text.
    if (SECTION_MARKUP.test(lines[i].trim())) break;
    rest.push(lines[i]);
  }
  // Trailing blanks are the gap before the next field, not part of the value.
  while (rest.length && rest[rest.length - 1].trim() === '') rest.pop();
  if (rest.length === 0) return first;
  const body = dedent(rest);
  // The first line is already dedented (it followed the colon), so it joins
  // the block at column 0 whatever the continuation's indent was.
  return first ? `${first}\n${body}` : body;
}

/** Lines joined with their common leading indent removed. Blank lines ignored for the minimum. */
export function dedent(lines: string[]): string {
  const indents = lines.filter(l => l.trim() !== '')
    .map(l => l.length - l.trimStart().length);
  const cut = Math.min(...indents);
  return lines.map(l => l.slice(cut)).join('\n');
}

/**
 * The bullet items under a field header like `- **Interactions:**`, up to the
 * next margin field or blank line.
 */
export function readBulletList(lines: string[], name: string): string[] {
  const key = name.toLowerCase();
  const headerIdx = lines.findIndex(l => liveName(l) === key);
  if (headerIdx === -1) return [];

  const results: string[] = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const trimmed = lines[i].trimStart();
    if (isMarginField(lines[i]) || trimmed === '') break;
    if (trimmed.startsWith('- ')) results.push(trimmed.slice(2).trim());
  }
  return results;
}

/**
 * One problem string per margin field in `lines` whose name is not in
 * `known` — a misspelling (`Anchr:`), which would otherwise be silently
 * ignored and indistinguishable from a field deliberately parked.
 *
 * `where` prefixes each message: an entry id, `section "…"`.
 */
export function unknownFields(lines: string[], known: ReadonlySet<string>, where: string): string[] {
  const problems: string[] = [];
  for (const line of lines) {
    if (!isMarginField(line)) continue;
    const f = fieldOf(line)!;
    if (!f.parked && !known.has(f.name)) problems.push(unknownFieldMessage(where, f.name));
  }
  return problems;
}

/** The message for an unknown field, shared so every reader words it alike. */
export function unknownFieldMessage(where: string, name: string): string {
  return `${where}: unknown field "${name}" (a misspelling? to park a field, strike it through: ~~${name}:~~)`;
}
