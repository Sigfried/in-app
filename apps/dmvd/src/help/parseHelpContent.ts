/**
 * dmvd's content file, parsed the way the tour parses it, with dmvd's own
 * prose sections skipped.
 *
 * The parser is `@sigfried/in-app-tour`'s `parseTourContent`; this module only
 * names the sections dmvd's content file keeps for authors rather than
 * readers, so the name lives on dmvd's side of the seam.
 */

import { parseTourContent, type TourContent } from '@sigfried/in-app-tour';

/**
 * `## ` sections of `help-content.md` that are prose, not entries: `Format`
 * (an inline spec, where dmvd's lived before it moved out of the content file) and `TODO`,
 * the authoring scratchpad at the top of the file.
 */
export const HELP_SKIP_SECTIONS = ['Format', 'TODO'];

export function parseHelpContent(markdown: string): TourContent {
  return parseTourContent(markdown, { skipSections: HELP_SKIP_SECTIONS });
}
