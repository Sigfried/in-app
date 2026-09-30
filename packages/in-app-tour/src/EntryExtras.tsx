/**
 * Pieces of an entry's popover that a tour and context help both render:
 * the `Interactions:`, `Shortcut:` and `Context:` fields, and the authoring
 * aid's address tag.
 */

import { useEffect, useState } from 'react';
import Markdown from 'react-markdown';
import { MARKDOWN_COMPONENTS } from '@sigfried/in-app-markdown';
import type { TourEntry } from './content';
import './tour.css';

/**
 * `Interactions:`, `Shortcut:` and `Context:`, below the body.
 *
 * They render in a tour too: the tour is exactly where someone is learning
 * what they can do here. If a step's popover grows too long, the fix is to
 * shorten that entry, not to hide a field the author deliberately wrote.
 */
export function EntryExtras({ entry }: { entry: TourEntry }) {
  return (
    <>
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
    </>
  );
}

/**
 * Authoring aid: the popover's address in the content file, click-to-copy.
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
export function AddressTag({ address, searchFor }: {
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
      title={`Copy \u201c${searchFor}\u201d \u2014 search the content file for it`}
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
