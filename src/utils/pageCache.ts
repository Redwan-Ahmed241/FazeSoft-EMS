/**
 * What pages last loaded, so they can show it while refetching. Kept in this tab's
 * sessionStorage to survive a refresh, and tied to the signed-in account: a different
 * one empties it. The account is stored only as a short fingerprint.
 */
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const STORE_KEY = "fazemate_page_cache";

const fingerprint = (text: string) => {
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return hash.toString(36);
};

export function createPageCache(getOwner: () => string, storage?: Store) {
  let owner: string | null = null;
  let values = new Map<string, unknown>();

  const load = (id: string) => {
    try {
      const saved = JSON.parse(storage?.getItem(STORE_KEY) ?? "null");
      if (saved?.id === id) return new Map<string, unknown>(saved.entries);
      storage?.removeItem(STORE_KEY);
    } catch {
      // Unreadable storage just means starting empty.
    }
    return new Map<string, unknown>();
  };

  const sync = () => {
    const current = fingerprint(getOwner());
    if (current === owner) return;
    owner = current;
    values = load(current);
  };

  const api = {
    /** Fingerprint of the account signed in right now. */
    owner: () => fingerprint(getOwner()),
    get<T>(key: string): T | undefined {
      sync();
      return values.get(key) as T | undefined;
    },
    /**
     * Pass `forOwner` for anything that came from a request: it is compared with the
     * account signed in at this very write, so nothing can switch in between.
     */
    set(key: string, value: unknown, forOwner?: string): boolean {
      sync();
      if (forOwner !== undefined && forOwner !== owner) return false;
      values.set(key, value);
      try {
        storage?.setItem(STORE_KEY, JSON.stringify({ id: owner, entries: [...values] }));
      } catch {
        // Storage full or blocked: the in-memory copy still works.
      }
      return true;
    },
    clear() {
      owner = null;
      values = new Map();
      try {
        storage?.removeItem(STORE_KEY);
      } catch {
        // Nothing to remove.
      }
    },
    /** Take before a request: the result is stored only if the same account is still signed in. */
    writer() {
      const who = api.owner();
      return (key: string, value: unknown) => api.set(key, value, who);
    },
  };
  return api;
}

/** Staff and applicant sessions are separate, so both are part of the owner. */
export const pageCache = createPageCache(
  () => `${localStorage.getItem("token")}|${localStorage.getItem("fazemate_portal_token")}`,
  typeof sessionStorage === "undefined" ? undefined : sessionStorage
);
