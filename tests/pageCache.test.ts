// Run with: node --test tests/*.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { createPageCache } from "../src/utils/pageCache.ts";

const make = () => {
  const session = { token: "a" };
  return { session, cache: createPageCache(() => session.token) };
};

test("returns what was stored, including empty results", () => {
  const { cache } = make();
  assert.equal(cache.get("projects"), undefined);
  cache.set("projects", []);
  assert.deepEqual(cache.get("projects"), []);
});

test("another account never sees the previous account's data", () => {
  const { session, cache } = make();
  cache.set("candidates", ["private"]);
  session.token = "b";
  assert.equal(cache.get("candidates"), undefined);
  session.token = "a";
  assert.equal(cache.get("candidates"), undefined);
});

test("keys are independent", () => {
  const { cache } = make();
  cache.set("project:1", "one");
  assert.equal(cache.get("project:2"), undefined);
});

test("survives a refresh, but not a change of account", () => {
  const disk = new Map<string, string>();
  const storage = {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  };
  createPageCache(() => "token-a", storage).set("projects", ["p"]);
  assert.deepEqual(createPageCache(() => "token-a", storage).get("projects"), ["p"]);
  assert.equal([...disk.values()].join("").includes("token-a"), false);
  assert.equal(createPageCache(() => "token-b", storage).get("projects"), undefined);
  assert.equal(createPageCache(() => "token-a", storage).get("projects"), undefined);
});

test("clear removes the stored copy", () => {
  const disk = new Map<string, string>();
  const storage = {
    getItem: (k: string) => disk.get(k) ?? null,
    setItem: (k: string, v: string) => void disk.set(k, v),
    removeItem: (k: string) => void disk.delete(k),
  };
  const cache = createPageCache(() => "a", storage);
  cache.set("projects", ["p"]);
  cache.clear();
  assert.equal(disk.size, 0);
  assert.equal(cache.get("projects"), undefined);
});

test("a response that arrives after the account changed is not stored", () => {
  let token = "a";
  const cache = createPageCache(() => token);
  const save = cache.writer();
  token = "b";
  save("projects", ["from account a"]);
  assert.equal(cache.get("projects"), undefined);
});

test("a queued write for an earlier account is refused at the moment of writing", () => {
  let token = "a";
  const cache = createPageCache(() => token);
  const owner = cache.owner();
  token = "b"; // switches between the check and the write
  assert.equal(cache.set("users", ["private to a"], owner), false);
  assert.equal(cache.get("users"), undefined);
  assert.equal(cache.set("users", ["b's own"], cache.owner()), true);
});
