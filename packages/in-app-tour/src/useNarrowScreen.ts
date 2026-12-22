import { useSyncExternalStore } from 'react';

/** Below this width the tour popover docks as a bottom sheet. The same
 *  breakpoint is written in tour.css's media query. */
const QUERY = '(max-width: 599px)';

/* `matchMedia` is optional-chained for jsdom, which has none. */
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia?.(QUERY);
  media?.addEventListener?.('change', onChange);
  return () => media?.removeEventListener?.('change', onChange);
};

export function useNarrowScreen(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(QUERY)?.matches ?? false,
    () => false,
  );
}
