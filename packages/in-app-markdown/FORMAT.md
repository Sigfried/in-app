# Content file and prose format

What `@sigfried/in-app-markdown` parses and renders: the **structure** of an
in-app content file (sections, entries, fields), and the **prose** that goes
inside a field or any other authored string.

The fields themselves belong to the packages that read them:
[in-app-anchor](../in-app-anchor/FORMAT.md) (`Anchor:`, placement, `Once:`)
and [in-app-tour](../in-app-tour/FORMAT.md) (`Tour:`, `Change:`, beats, …).
One file serves both, so an entry that is explained by context help and
visited by a tour is written once.

Examples use a made-up project tracker, with projects and their tasks.

- [The content file](#the-content-file)
  - [Structure](#structure) — `## ` sections, `### ` entries, `<details>` folding, skipped sections
  - [Fields](#fields) — how a field is spelled; one-line, block and list fields
  - [Disabling a field](#disabling-a-field) — strike a field through to park it; unknown names are reported
- [Prose](#prose)
  - [Pulling in host text — `{{kind:arg}}`](#pulling-in-host-text--kindarg)
  - [Inline widgets](#inline-widgets) — `![alt](widget:name:arg)`
  - [Styling a span or a block — `:s[…]{…}`](#styling-a-span-or-a-block--s)
  - [Where a link opens — `{{target:…}}`](#where-a-link-opens--target)
  - [Subtitles](#subtitles)
  - [Alerts](#alerts) — a `>` blockquote is an amber alert band
- [Using it from code](#using-it-from-code)

## The content file

### Structure

```
## Section Title          — groups entries; body text before the first ###
### entry-id              — one entry
- **Field:** value        — the entry's fields
```

A section runs from its `## ` heading to the next one; the heading is the
boundary. A `---` line is decorative. Anything before the first `## ` (a
`# Title`, say) is skipped, and HTML comments are removed everywhere, so
authors can leave notes beside entries.

An entry runs from its `### ` heading to the next `### ` or `## `. The heading
text is the entry's **id**: unique, required, and unaffected by reordering.
Entries are numbered in file order across sections, which is what a tour's
step order comes from.

The lines between a section's `## ` heading and its first `### ` entry are the
section's **body**. A section body can carry fields too (a tour's metadata is
written there); ordinary prose in it is shown nowhere.

**Wrap each section in `<details>` so the file folds when read on GitHub**, if
it is long. The parser finds the `## ` heading wherever it sits, and a
multi-line field stops at `<details>`, `</details>` or `<summary>` as well as
at the next field, so the closing tag after a section's last entry is not
swallowed into that entry's prose. Keep the `## ` heading under a `<summary>`
that repeats it: the heading is what the parser reads.

**A skipped section** is a `## ` section the parser ignores by name, for notes
that belong beside the content rather than in it — an inline copy of a spec, an
authoring TODO list. Its `###` sub-headings would otherwise parse as entries.
The host names them (`parseDocument(md, { skipSections })`; the tour passes its
`skipSections` prop through).

### Fields

Written as `- **Field:** value`. The `**` is optional and field names are
case-insensitive, so `- width: 500` works as well as `- **Width:** 500`. A
field name is a single word; a bullet whose text before the colon is not one
word is prose, not a field.

**A field at the margin ends any open block**; indented lines belong to the
field above them. That is how a block field holds its own bullet list, and how
a tour's beats keep their fields apart from the entry's.

Three shapes of field, each read by its own function:

| Shape | Reads | Example |
|---|---|---|
| one line | the text after the colon | `- **Title:** Project cards` |
| block | the text after the colon plus every following line up to the next margin field; continuation lines are dedented, blank lines do not end it | `- **Description:**` followed by paragraphs and lists |
| list | the bullet items under the field, up to the next margin field or a blank line | `- **Interactions:**` followed by `  - drag a card` lines |

A block keeps paragraphs, lists and links, so prose can be written the way it
should be read:

```markdown
- **Description:** A card per project — its name and how far along it is.

  Open one to see:

  - its tasks, grouped by status;
  - who owns each.
- **Anchor:** project-board
```

Continuation lines are indented to show they belong to the field; the common
indent is stripped before the markdown is rendered, since four leading spaces
would otherwise be a code block.

**Markdown belongs to the value.** The `**` around a field NAME is the
format's punctuation and is removed; anything after the colon, `**bold**`
included, reaches the renderer untouched.

### Disabling a field

**Strike a field through to park it.** It is still read as a field — it ends a
block and is not reported as a misspelling — but every lookup treats it as
absent. Any of these spellings works, with the bold inside or outside the
tildes:

```markdown
- ~~**Tour:**~~ Onboarding    <- the whole field is parked
- **~~Change~~:** sel=Apollo
- ~~**Width:** 500~~          <- the whole line after the bullet
```

Strikethrough rather than a prefix because it renders as what it means; a
`_Tour:` prefix reads as the start of italics in a markdown editor.

**A field name the format does not know is reported, not ignored**, so a typo
(`- Anchr: none`) cannot look like a parked field. Each package declares the
field names it reads at each level (entry, section body, beat), and a margin
field whose name is none of them is a problem string (`unknownFields`). The
tour collects them in `TourContent.problems` and logs them; a host's content
test should fail on any. A prose bullet inside a block is indented, so it is
never checked.

## Prose

Everything here works in any block field, in a one-line field's value, and in
any string a component renders with `<Prose>`.

### Pulling in host text — `{{kind:arg}}`

Prose can quote the host's data instead of restating it. A `{{kind:arg}}`
placeholder is replaced with whatever the host looks up for that kind:

```markdown
- **Description:** What the team wrote about this project:

  {{project-summary:Apollo}}

  It has {{task-count:Apollo}} open tasks.
```

The kinds are **registered by the host, not known to this package** —
`<ProseProvider textResolvers={…}>`, or `setTextResolvers` from `useProse()`
for a host whose data loads after the provider mounts. A resolver takes the
arg and returns text, or `undefined` for "not mine".

- **The arg is optional.** `{{today}}` passes `''`. Only the first colon
  separates kind from arg, so an arg may hold dots and colons.
- **It composes.** The placeholder is replaced in place, so a step can frame
  the host's words with its own.
- **An unresolved placeholder stays visible.** `{{project-summary:Gone}}`
  renders as those literal characters rather than as nothing, so a name the
  data lost names itself on screen. `placeholdersIn` lists every placeholder in
  a string, for a test that asserts they all resolve.
- **Substituted text is markdown.**
- ⚠️ **Never hand-type a number the data can move.** Register a count kind
  and write the placeholder.

### Inline widgets

A markdown image whose URL is `widget:<name>:<arg>` is drawn by the host's
widget of that name instead of loading a picture:

```markdown
Marked ![done](widget:status:done) when every task is closed.
```

Widgets are registered with `<ProseProvider widgets={{ status: arg => … }}>`.
The package knows the URL shape and nothing about what a widget draws. The alt
text is shown when the host has no such widget. Authors usually write a
placeholder whose resolver produces the image, rather than hand-writing the
URL. A widget element should carry the `help-inline-widget` class, which sits
it in the line of text like a word.

### Styling a span or a block — `:s[…]{…}`

Markdown directives style a run of prose or a block of it, with the markdown
inside still working:

```markdown
Plain, then :s[small, **bold**, `code`]{size=.7em bg=pink opacity=.4} plain again.

:::s{color=blue}
A whole paragraph, or several, in blue.
:::
```

`:s[content]{attrs}` is inline (a `<span>`); `:::s{attrs}` … `:::` on lines of
their own is a block (a `<div>`). Attributes are `name=value`, space-separated;
a bare name (`nowrap`) needs no value.

| attribute | becomes |
|---|---|
| `size` | `font-size` |
| `color` | `color` |
| `bg` | `background-color` |
| `opacity` | `opacity` |
| `nowrap` | `white-space: nowrap` |
| `sup` | a footnote marker: raised, smaller and bold. Write the same `:s[*]{sup}` at the marker and at the head of the note |
| `center` | `text-align: center` — **block form only**; an inline span has no line of its own to centre within |

**`color` and `bg` take a name from the host's palette** as well as a CSS
colour: `<ProseProvider colors={{ urgent: '#b91c1c' }}>` lets prose wear the
colours the app draws with, and follow them when they change. A name not in
the map is passed through as CSS, so `color=blue` still works.

```markdown
An :s[overdue]{color=urgent} task is shown first.

conveying a blocker:s[*]{sup} relationship.

:s[*]{sup}:s[A task that must close before another can start.]{size=.7em}
```

That list is the whole of it: any other attribute, and any value with
characters outside the plain CSS value set, is dropped, so the content cannot
become a general CSS surface. A directive of another name renders its content
unstyled, so a typo loses the styling and not the text. An argument-less
directive the package does not know (`:foo`) is put back as the literal text,
so it cannot eat part of an unresolved `{{kind:arg}}`.

### Where a link opens — `{{target:…}}`

**A link opens in a new tab by default**, because following one in the same
tab would leave the app mid-tour. A link back INTO the app wants to navigate in
place, so the target is written after the link:

```markdown
the [onboarding tour](./?tour=onboarding){{target:replace}} covers the basics
```

| Written | Means |
|---|---|
| *(nothing)* | opens in a new tab — the default |
| `{{target:replace}}` | navigates in place |
| `{{target:_blank}}` | a new tab, said explicitly |
| `{{target:<name>}}` | any other value becomes the `target` attribute |

- **The marker may be on the next line**; whitespace between link and marker
  is consumed.
- **A marker that follows no link is left visible**, so writing one where it
  does nothing is something you can see.
- **A title you wrote is kept.**

It is not a `{{kind:arg}}` placeholder despite the spelling: it annotates the
link before it, and is applied whether or not the host registered any
resolvers.

### Subtitles

`### text` inside a block renders as a **subtitle**, set apart from the body.
**Every heading level renders identically**, so pick whichever reads best in
the file: authored prose is a few short paragraphs, and a heading hierarchy the
reader cannot see is not worth authoring. For emphasis inside a sentence use
`**bold**`.

### Alerts

**A blockquote is an alert**: an amber, ruled-left band with a `!`, for what a
reader has to notice rather than read past.

```markdown
- **Description:** Ordinary prose.

  > Nothing here is saved until you press **Publish**.
```

An alert is part of the prose, not a property of the entry, so it is markdown
rather than a field: `>` goes wherever the sentence belongs. **Prefix every
line with `>`**; an alert that can be dismissed (the anchor package's `Once:`)
is removed line by line, so a lazily continued line would stay behind.

## Using it from code

- `<Prose>{string}</Prose>` renders one string with everything above. It adds
  no wrapper: put the `help-prose` class on the container to get the package's
  block styles (paragraphs, lists, code, links, subtitles, alerts).
- `<ProseProvider textResolvers widgets colors>` supplies the host's
  enrichments. Outside one, `<Prose>` still renders; placeholders stay visible
  and widgets fall back to their alt text.
- `parseDocument(markdown, { skipSections })` returns sections with their body
  lines and entries with `id`, `order` and raw `lines`; `readField`,
  `readBlockField`, `readBulletList`, `fieldOf`, `isMarginField` and
  `unknownFields` read them.
- `fillPlaceholders(text, resolvers)` fills a string without rendering it.
