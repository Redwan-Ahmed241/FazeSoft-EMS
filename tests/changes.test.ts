import { test } from "node:test";
import assert from "node:assert/strict";
import { editsFrom, isConflict, keepEdits } from "../src/utils/changes.ts";

test("only changed fields are sent, with what they started from", () => {
  const edit = editsFrom({ a: "1", b: "2", list: ["x"] }, { a: "1", b: "3", list: ["x"] });
  assert.deepEqual(edit.updates, { b: "3" });
  assert.deepEqual(edit.expected, { b: "2" });
  assert.equal(edit.changed, true);
});

test("an untouched form sends nothing", () => {
  assert.equal(editsFrom({ a: "1" }, { a: "1" }).changed, false);
});

test("after a conflict my edits stay and everything else updates", () => {
  const kept = keepEdits({ a: "1", b: "2" }, { a: "mine", b: "2" }, { a: "theirs", b: "new" });
  assert.deepEqual(kept, { a: "mine", b: "new" });
});

test("other 409 answers are not overwrite conflicts", () => {
  const error = (message: string) => Object.assign(new Error(message), { status: 409 });
  assert.equal(isConflict(error("Someone else changed: title.")), true);
  assert.equal(isConflict(error("Project with code 'A' already exists.")), false);
});
