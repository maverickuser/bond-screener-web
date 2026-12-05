// Hooks joining state to React (LLD 2, 3.3): the query lifecycle's snapshots and the media queries
// of the responsive layout, both read through useSyncExternalStore.
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { LifecycleState, QueryLifecycle } from '../state/queryLifecycle';
import type { MediaQuery } from './deps';

/**
 * useLifecycleState returns the lifecycle's current snapshot and re-renders on each change. The
 * snapshot is immutable, so an unchanged part (such as `list.data` after a paging error) keeps its
 * reference across renders.
 */
export function useLifecycleState(lifecycle: QueryLifecycle): LifecycleState {
  return useSyncExternalStore(lifecycle.subscribe, lifecycle.getState);
}

/** useMediaQuery returns whether `query` matches and re-renders when that changes. */
export function useMediaQuery(matchMedia: (query: string) => MediaQuery, query: string): boolean {
  const list = useMemo(() => matchMedia(query), [matchMedia, query]);
  const subscribe = useCallback(
    (onChange: () => void) => {
      list.addEventListener('change', onChange);
      return () => {
        list.removeEventListener('change', onChange);
      };
    },
    [list],
  );
  return useSyncExternalStore(subscribe, () => list.matches);
}
