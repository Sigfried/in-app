/**
 * `Once:` — alerts a viewer may put away for good.
 *
 * Only alerts, and only when the author asks: a `> blockquote` with no `Once:`
 * key is permanent, which is right for a caution that is true every time. A
 * `Once:` key is for the orientation note a first-time visitor needs and a
 * returning one should not have to dismiss again. The KEY is authored rather
 * than derived, so one note written into several places is silenced by all of
 * them at once, and renaming an entry does not resurrect a dismissed note.
 *
 * Lives in the anchor package because any popover body can carry one, and the
 * popover's width has to be computed from the text after stripping.
 */

/**
 * localStorage, defensively. It can throw in private mode or with site data
 * disabled, and a dismissed-note preference is never worth breaking a popover
 * over.
 */
function lsGet(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}
function lsSet(key: string, value: string): void {
  try { localStorage.setItem(key, value); } catch { /* best-effort */ }
}

/** Namespace for `Once:` keys, so a help preference is identifiable in a
 *  storage inspector and cannot collide with a host's own keys. */
const ONCE_PREFIX = 'help-once-';

export function isDismissedOnce(key: string): boolean {
  return lsGet(ONCE_PREFIX + key) === '1';
}
export function dismissOnce(key: string): void {
  lsSet(ONCE_PREFIX + key, '1');
}

/**
 * Drop every blockquote line from a markdown block.
 *
 * How a dismissed `Once:` alert stops appearing. Done on the TEXT rather than
 * by rendering nothing from the `blockquote` component, because react-markdown
 * would still have parsed the quote and the surrounding paragraphs would be
 * left with the alert's blank-line separators around a hole. Removing the
 * lines first leaves a block that reads as though the alert had never been
 * written.
 *
 * Blockquote continuation ("lazy") lines are NOT handled: a quote whose second
 * line omits its `>` would leave that line behind. The spec tells authors to
 * prefix every line.
 */
export function stripAlerts(block: string): string {
  return block
    .split('\n')
    .filter(line => !/^\s{0,3}>/.test(line))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * The markdown component overrides for a body that carries `Once:`: every
 * alert grows a "Don't show this again" checkbox.
 *
 * Built per popover rather than at module scope because the dismiss callback
 * is per key — the alternative was a context just to thread it through
 * react-markdown.
 */
export function onceComponents(onDismiss: () => void) {
  return {
    blockquote: ({ children }: { children?: React.ReactNode }) => (
      <div className="help-popover-alert" role="note">
        <span className="help-popover-alert-mark" aria-hidden="true">!</span>
        <div>
          {children}
          {/*
            An explicit control, not a silent show-once counter. Silent is
            worse in both directions: a viewer who wanted to reread the note
            cannot get it back, and one who never read it has already spent
            their single showing. A checkbox says what is about to happen and
            leaves the choice with them.
          */}
          <label className="help-popover-alert-once">
            <input type="checkbox" onChange={onDismiss} />
            Don't show this again
          </label>
        </div>
      </div>
    ),
  };
}
