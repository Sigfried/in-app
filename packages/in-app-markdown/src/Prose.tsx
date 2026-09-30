/**
 * `<Prose>` — authored markdown, callable on ANY string by any component.
 *
 * What a caller gets, identical to what a tour popover gets:
 * - `{{kind:arg}}` placeholders, through the host's text resolvers
 * - `![alt](widget:name:arg)` inline widgets, through the host's widget map
 * - `:s[…]{color=…}` style directives, against the host's colour names
 * - links that open in a new tab (or in place, with `{{target:replace}}`),
 *   and blockquotes styled as alerts
 *
 * All three host-supplied pieces are read off `<ProseProvider>`, so a caller
 * passes a string and nothing else. Outside a provider the markdown still
 * renders and only the enrichments are missing — see `useProse`.
 *
 * Named `Prose` rather than `Markdown` so it cannot clash with react-markdown's
 * default import at a call site. The component renders no wrapper: a caller
 * that wants the package's block styles puts the `help-prose` class on its own
 * container.
 */

import { useMemo } from 'react';
import Markdown from 'react-markdown';
import { useProse } from './proseContext';
import { fillPlaceholders } from './placeholders';
import {
  MARKDOWN_COMPONENTS, remarkPluginsFor, urlTransform, widgetImg,
} from './markdownParts';

/**
 * Render one markdown string.
 *
 * **Placeholders are filled HERE**, at render. A caller handing us an arbitrary
 * string has been through no fill pass, and this is cheap — `fillPlaceholders`
 * returns the input untouched when it holds no `{{`. A package that parses a
 * whole content file (the tour) fills once at parse time instead, and a second
 * fill here finds nothing left to do.
 *
 * `components` merges over the defaults rather than replacing them, so a caller
 * overriding one element (a dismissable alert box is the one real case) keeps
 * the link and widget handling it did not ask about.
 */
export default function Prose({ children, components }: {
  children: string;
  /** Overrides merged over the defaults — link, alert and widget handling. */
  components?: Record<string, React.ComponentType<never>>;
}) {
  const { widgets, colors, textResolvers } = useProse();
  const remarkPlugins = useMemo(() => remarkPluginsFor(colors), [colors]);
  const table = useMemo(
    () => ({ ...MARKDOWN_COMPONENTS, img: widgetImg(widgets), ...components }),
    [widgets, components],
  );
  const filled = useMemo(
    () => fillPlaceholders(children, textResolvers),
    [children, textResolvers],
  );
  return (
    <Markdown components={table} urlTransform={urlTransform} remarkPlugins={remarkPlugins}>
      {filled}
    </Markdown>
  );
}
