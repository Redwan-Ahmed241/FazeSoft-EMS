/**
 * Edit forms send only what the user changed, plus what those fields held when the form
 * opened, so the server can refuse to overwrite someone else's newer value.
 */
type Values = object;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function editsFrom<T extends Values>(base: Values, next: T) {
  const updates: Record<string, unknown> = {};
  const expected: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(next)) {
    const before = (base as Record<string, unknown>)[key];
    if (value === undefined || same(before, value)) continue;
    updates[key] = value;
    expected[key] = before;
  }
  return {
    updates: updates as Partial<T>,
    expected,
    changed: Object.keys(updates).length > 0,
  };
}

/** After a conflict: fields the user left alone take the latest value, their edits stay. */
export function keepEdits<T extends Values>(base: Values, form: T, latest: Values): T {
  return Object.fromEntries(
    Object.entries(form).map(([key, value]) => [
      key,
      same((base as Record<string, unknown>)[key], value) ? (latest as Record<string, unknown>)[key] : value,
    ])
  ) as T;
}

/** Only the overwrite refusal: other 409s, such as a duplicate code, are ordinary errors. */
export const isConflict = (err: unknown) =>
  (err as { status?: number } | null)?.status === 409 &&
  (err as Error).message.startsWith("Someone else changed");

export const CONFLICT_HINT = "Your edits are still here. Check them, then save again to replace theirs.";
