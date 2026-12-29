import { pageCache } from "../../utils/pageCache";
import type { NoteListOut } from "../../types/note";
import { createNoteCache } from "./noteCache";

export const noteCache = createNoteCache<NoteListOut>(() => localStorage.getItem("token"), {
  read: () => pageCache.get("notepad"),
  write: (value) => pageCache.set("notepad", value),
});
