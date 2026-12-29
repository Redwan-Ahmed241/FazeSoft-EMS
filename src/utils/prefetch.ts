/**
 * Loads what other pages will need, so their first visit has something to show.
 * One request at a time, only what is not cached yet, and failures are left to
 * the page itself to report.
 */
import { apiClient } from "./apiClient";
import { pageCache } from "./pageCache";
import { authApi } from "../api/auth";
import { clientsApi } from "../api/clients";
import { noteApi } from "../api/notes";
import { projectApi } from "../api/projects";
import { submissionApi } from "../api/submissions";
import { taskApi } from "../api/tasks";
import { teamApi } from "../api/teams";
import { noteCache } from "../pages/notepad/noteStore";

const MAX_PRELOADED_NOTES = 20;

const fill = async (key: string, load: () => Promise<unknown>) => {
  if (pageCache.get(key) !== undefined) return;
  const save = pageCache.writer();
  try {
    save(key, await load());
  } catch {
    // The page will fetch it and show the error there.
  }
};

export async function prefetchPages(role: string) {
  // Stop as soon as someone else is signed in: nothing from this run may reach them.
  const token = localStorage.getItem("token");
  const signedOut = () => localStorage.getItem("token") !== token;

  const isStaff = role === "admin" || role === "hr";

  await fill("projects", () =>
    apiClient.get(isStaff || role === "cto" || role === "head_of_operations" ? "/projects" : "/projects/mine")
  );
  if (isStaff) {
    await fill("clients", () => clientsApi.list());
    await fill("managers", () => projectApi.listManagers());
  }
  await fill("users", () => authApi.listUsers());
  if (role === "employee") await fill("myTasks", () => taskApi.mine());

  if (signedOut()) return;
  try {
    if (!noteCache.getList()) {
      const list = await noteApi.list();
      if (signedOut()) return;
      noteCache.setList(list);
    }
    const ids = (noteCache.getList() ?? [])
      .flatMap((n) => (n.subsections?.length ? n.subsections.map((s) => s.note_id) : [n.note_id]))
      .slice(0, MAX_PRELOADED_NOTES);
    for (const id of ids) {
      if (noteCache.get(id) !== undefined) continue;
      const requested = noteCache.version(id);
      const { content } = await noteApi.get(id);
      if (signedOut()) return;
      noteCache.receive(id, content, requested);
    }
  } catch {
    // Notepad loads them itself.
  }
}

/** Called when someone points at a project, just before they open it. */
export function prefetchProject(projectId: string) {
  void fill(`project:${projectId}`, () => projectApi.get(projectId));
  void fill(`teams:${projectId}`, () => teamApi.getProjectTeams(projectId));
  void fill(`tasks:${projectId}`, () => taskApi.listByProject(projectId));
}

export function prefetchSubmissions(taskId: string) {
  void fill(`submissions:${taskId}`, () => submissionApi.listByTask(taskId));
}
