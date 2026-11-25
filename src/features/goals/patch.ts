/** Patch semantics: an absent field keeps its stored value; "" clears a nullable one. */
export function buildUpdate<T extends Record<string, unknown>>(
  patch: T,
  nullableKeys: readonly string[],
): Partial<T> & { updatedAt: Date } {
  const set: Record<string, unknown> = { updatedAt: new Date() };
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue;
    set[key] = nullableKeys.includes(key) && value === "" ? null : value;
  }
  return set as Partial<T> & { updatedAt: Date };
}

export function isDuplicateTitle(existing: string[], candidate: string): boolean {
  const normalized = candidate.trim().toLocaleLowerCase("vi");
  return existing.some((title) => title.trim().toLocaleLowerCase("vi") === normalized);
}
