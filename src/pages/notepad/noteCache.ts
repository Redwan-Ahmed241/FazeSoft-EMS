/**
 * What the Notepad already has, so it can show it while refetching.
 * It is tied to the signed-in token: a different token empties it.
 */
interface Store {
  read(): unknown;
  /** `owner` is who the value belongs to; the store refuses it for anyone else. */
  write(value: unknown, owner: string): void;
}

interface State<T> {
  list: T[] | null;
  contents: Record<string, string>;
  /** The server text each note was last known to hold. */
  bases: Record<string, string>;
  versions: Record<string, number>;
  unsaved: Record<string, boolean>;
}

const empty = <T,>(): State<T> => ({ list: null, contents: {}, bases: {}, versions: {}, unsaved: {} });

export function createNoteCache<T>(getOwner: () => string | null, store?: Store) {
  let owner: string | null | undefined;
  let state = empty<T>();

  const sync = () => {
    const current = getOwner();
    if (current === owner) return;
    owner = current;
    state = (store?.read() as State<T> | undefined) ?? empty<T>();
  };
  const persist = () => store?.write(state, owner ?? "");

  return {
    /** Take before requesting: false once someone else is signed in. */
    session() {
      const who = getOwner();
      return () => getOwner() === who;
    },
    getList(): T[] | null {
      sync();
      return state.list;
    },
    setList(next: T[]) {
      sync();
      state.list = next;
      persist();
    },
    get(id: string): string | undefined {
      sync();
      return state.contents[id];
    },
    base(id: string): string | undefined {
      sync();
      return state.bases[id];
    },
    isUnsaved(id: string): boolean {
      sync();
      return !!state.unsaved[id];
    },
    /** Read before requesting a note, then pass to receive(). */
    version(id: string): number {
      sync();
      return state.versions[id] ?? 0;
    },
    edit(id: string, html: string) {
      sync();
      state.contents[id] = html;
      state.versions[id] = (state.versions[id] ?? 0) + 1;
      state.unsaved[id] = true;
      persist();
    },
    saved(id: string, html: string) {
      sync();
      state.bases[id] = html;
      if (state.contents[id] === html) delete state.unsaved[id];
      persist();
    },
    /** Takes a server response and returns what should be shown. */
    receive(id: string, html: string, requestedVersion: number): string {
      sync();
      const local = state.contents[id];
      const editedSince = !!state.unsaved[id] || (state.versions[id] ?? 0) !== requestedVersion;
      // The base stays put, so the server can tell this edit started from older text.
      if (editedSince && local !== undefined) return local;
      state.contents[id] = html;
      state.bases[id] = html;
      persist();
      return html;
    },
    remove(id: string) {
      sync();
      delete state.contents[id];
      delete state.bases[id];
      delete state.versions[id];
      delete state.unsaved[id];
      persist();
    },
  };
}
