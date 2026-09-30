/**
 * `<ProseProvider>` — the host's enrichments for authored prose, for every
 * `<Prose>` below it and for any package (a tour, context help) that fills
 * placeholders in its own content.
 */

import { useMemo, useState, type ReactNode } from 'react';
import { ProseContext, type ProseApi, type WidgetRenderer } from './proseContext';
import type { ColorMap } from './styleDirectives';
import type { TextResolver } from './placeholders';

export function ProseProvider({ textResolvers, widgets, colors, children }: {
  /**
   * Resolvers for the host's own TEXT kinds: what a `{{kind:arg}}` placeholder
   * is replaced with. `{{model-description:Participant}}` means knowing what a
   * class is, which this package must not, so the host answers it.
   *
   * An unregistered kind, or one returning undefined, leaves the placeholder
   * visible rather than blanking it; see `fillPlaceholders`.
   */
  textResolvers?: Record<string, TextResolver>;
  /** Inline widgets for `![alt](widget:<name>:<arg>)` images in content. */
  widgets?: Record<string, WidgetRenderer>;
  /**
   * Colour names content may use in `:s[…]{color=<name>}` / `{bg=<name>}`,
   * as `{name: css colour}`. The host's palette, so prose can wear the same
   * colours the app draws with. Pass a STABLE object; a fresh one every
   * render rebuilds the markdown plugin list every render.
   */
  colors?: ColorMap;
  children: ReactNode;
}) {
  /*
   * Text resolvers can arrive either way: as a PROP, for a host whose data is
   * ready before the provider mounts, or through `setTextResolvers` once it
   * loads. The registered set wins when both are present, since it is by
   * definition the later news.
   */
  const [registered, setRegistered] = useState<Record<string, TextResolver>>();
  const active = registered ?? textResolvers;

  const api = useMemo<ProseApi>(() => ({
    setTextResolvers: setRegistered,
    ...(active ? { textResolvers: active } : {}),
    ...(widgets ? { widgets } : {}),
    ...(colors ? { colors } : {}),
  }), [active, widgets, colors]);
  /* `setRegistered` is a useState setter: React guarantees it stable, so it is
     deliberately absent from the dependency list above. */

  return <ProseContext.Provider value={api}>{children}</ProseContext.Provider>;
}
