// Run with: node --test tests/noteCache.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { createNoteCache } from "../src/pages/notepad/noteCache.ts";

const make = () => {
  const session = { token: "a" as string | null };
  return { session, cache: createNoteCache<string>(() => session.token) };
};

test("another user never sees the previous user's notes", () => {
  const { session, cache } = make();
  cache.setList(["secret"]);
  cache.receive("n1", "secret text", cache.version("n1"));
  session.token = "b";
  assert.equal(cache.getList(), null);
  assert.equal(cache.get("n1"), undefined);
});

test("server content replaces an untouched cached note", () => {
  const { cache } = make();
  cache.receive("n1", "old", cache.version("n1"));
  assert.equal(cache.receive("n1", "new", cache.version("n1")), "new");
  assert.equal(cache.get("n1"), "new");
});

test("an unsaved edit is not overwritten by the server", () => {
  const { cache } = make();
  cache.edit("n1", "typed");
  assert.equal(cache.receive("n1", "server", cache.version("n1")), "typed");
  assert.equal(cache.isUnsaved("n1"), true);
});

test("a response requested before an edit is ignored, even once the edit is saved", () => {
  const { cache } = make();
  const requested = cache.version("n1");
  cache.edit("n1", "typed");
  cache.saved("n1", "typed");
  assert.equal(cache.receive("n1", "stale", requested), "typed");
});

test("saving an older version keeps the newer edit unsaved", () => {
  const { cache } = make();
  cache.edit("n1", "one");
  cache.edit("n1", "two");
  cache.saved("n1", "one");
  assert.equal(cache.isUnsaved("n1"), true);
});

test("a removed note is forgotten", () => {
  const { cache } = make();
  cache.edit("n1", "typed");
  cache.remove("n1");
  assert.equal(cache.get("n1"), undefined);
  assert.equal(cache.isUnsaved("n1"), false);
});

test("the base is the server text an edit started from", () => {
  const { cache } = make();
  cache.receive("n1", "server v1", cache.version("n1"));
  cache.edit("n1", "mine");
  cache.receive("n1", "server v2", cache.version("n1"));
  assert.equal(cache.base("n1"), "server v1");
  cache.saved("n1", "mine");
  assert.equal(cache.base("n1"), "mine");
});

test("an unsaved edit survives a refresh", () => {
  let disk: unknown;
  const store = { read: () => disk, write: (v: unknown) => { disk = JSON.parse(JSON.stringify(v)); } };
  const before = createNoteCache<string>(() => "a", store);
  before.receive("n1", "server", before.version("n1"));
  before.edit("n1", "mine");
  const after = createNoteCache<string>(() => "a", store);
  assert.equal(after.get("n1"), "mine");
  assert.equal(after.isUnsaved("n1"), true);
  assert.equal(after.base("n1"), "server");
});

test("a session guard stops being valid when the account changes", () => {
  let token = "a";
  const cache = createNoteCache<string>(() => token);
  const sameAccount = cache.session();
  assert.equal(sameAccount(), true);
  token = "b";
  assert.equal(sameAccount(), false);
});

test("every write names the account it belongs to", () => {
  const owners: unknown[] = [];
  const store = { read: () => undefined, write: (_: unknown, owner: string) => void owners.push(owner) };
  createNoteCache<string>(() => "a", store).edit("n1", "text");
  assert.deepEqual(owners, ["a"]);
});
