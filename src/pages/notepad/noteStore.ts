import { pageCache } from "../../utils/pageCache";
import type { NoteListOut } from "../../types/note";
import { createNoteCache } from "./noteCache";

export const noteCache = createNoteCache<NoteListOut>(() => pageCache.owner(), {
  read: () => pageCache.get("notepad"),
  write: (value, owner) => void pageCache.set("notepad", value, owner),
});
