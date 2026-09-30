/**
 * The prose context and its hook, kept out of `ProseProvider.tsx` so that file
 * exports only a component — Fast Refresh cannot hot-reload a module that
 * mixes components with other exports.
 */

import { createContext, useContext, type ReactNode } from 'react';
import type { ColorMap } from './styleDirectives';
import type { TextResolver } from './placeholders';

/**
 * Draws an inline widget the content embeds as `![alt](widget:<name>:<arg>)`.
 * Returning null falls back to the image's alt text. The package knows the
 * URL shape and nothing about what a widget draws — the same seam as text
 * resolvers and anchor kinds.
 */
export type WidgetRenderer = (arg: string) => ReactNode;

/**
 * The host's enrichments for authored prose. Every one is optional: without
 * them markdown still renders, placeholders stay visible as written, and a
 * `widget:` image falls back to its alt text.
 */
export interface ProseApi {
  /**
   * The `{{kind:arg}}` resolvers now in force — whichever of the provider's
   * prop and the set registered through `setTextResolvers` won.
   */
  textResolvers?: Record<string, TextResolver>;
  /** Host-provided inline widgets, by name. */
  widgets?: Record<string, WidgetRenderer>;
  /** Host-provided colour names for `:s[…]{color=…}` / `{bg=…}`. */
  colors?: ColorMap;
  /**
   * Register the host's text resolvers once it can answer them.
   *
   * The `textResolvers` prop is the way for a host that has its data up
   * front. A host whose data loads BELOW the provider cannot pass it there, so
   * it calls this when the data arrives and everything that fills
   * placeholders refills.
   *
   * Pass a STABLE object — whatever fills from these (a tour's parsed content,
   * say) is recomputed whenever the identity changes. A no-op outside a
   * provider.
   */
  setTextResolvers: (resolvers: Record<string, TextResolver> | undefined) => void;
}

export const ProseContext = createContext<ProseApi | null>(null);

const NO_PROSE: ProseApi = { setTextResolvers: () => {} };

/**
 * The prose enrichments, or none — never throws.
 *
 * A tour control outside its provider is a bug worth throwing over. Prose is
 * not: every host-supplied part of it is an ENRICHMENT, and throwing would make
 * any component that renders prose untestable without a provider, for no
 * safety — a legend needs the markdown, not the tour.
 */
export function useProse(): ProseApi {
  return useContext(ProseContext) ?? NO_PROSE;
}
