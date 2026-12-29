import { useCallback, useState, type SetStateAction } from "react";
import { pageCache } from "./pageCache";

/**
 * useState that starts from what was last loaded for `key` and remembers updates.
 * The third value says whether there was something to show, so callers can skip
 * their spinner and refresh quietly.
 */
export function useCachedState<T>(key: string, initial: T) {
  const read = (k: string) => {
    const stored = pageCache.get<T>(k);
    return { key: k, value: stored === undefined ? initial : stored, cached: stored !== undefined };
  };
  const [state, setState] = useState(() => read(key));

  // The same component can move to another record, e.g. another project.
  let current = state;
  if (state.key !== key) {
    current = read(key);
    setState(current);
  }

  // Bound to `key`: a late response for a previous record cannot land on this one.
  const setValue = useCallback(
    (next: SetStateAction<T>) => {
      setState((prev) => {
        if (prev.key !== key) return prev;
        const value = next instanceof Function ? next(prev.value) : next;
        pageCache.set(key, value);
        return { key, value, cached: true };
      });
    },
    [key]
  );

  return [current.value, setValue, current.cached] as const;
}
