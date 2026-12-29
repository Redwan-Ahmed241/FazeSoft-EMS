import { useCallback, useState, type SetStateAction } from "react";
import { pageCache } from "./pageCache";

/**
 * useState that starts from what was last loaded for `key` and remembers updates.
 * The third value says whether there was something to show, so callers can skip
 * their spinner and refresh quietly.
 */
export function useCachedState<T>(key: string, initial: T) {
  // Read on every render: another tab can switch accounts while this one stays open.
  const owner = pageCache.owner();
  const read = (k: string) => {
    const stored = pageCache.get<T>(k);
    return { key: k, owner, value: stored === undefined ? initial : stored, cached: stored !== undefined };
  };
  const [state, setState] = useState(() => read(key));

  // The same component can move to another record, e.g. another project.
  let current = state;
  if (state.key !== key || state.owner !== owner) {
    current = read(key);
    setState(current);
  }

  // Bound to `key` and account: a late response for a previous record, or one requested
  // by someone who has since been signed out, is dropped.
  const setValue = useCallback(
    (next: SetStateAction<T>) => {
      setState((prev) => {
        if (prev.key !== key || prev.owner !== owner) return prev;
        const value = next instanceof Function ? next(prev.value) : next;
        // Checked here, not earlier: React may run this after the account has changed.
        if (!pageCache.set(key, value, owner)) return prev;
        return { key, owner, value, cached: true };
      });
    },
    [key, owner]
  );

  return [current.value, setValue, current.cached] as const;
}
