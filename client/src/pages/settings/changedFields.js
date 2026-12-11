// Arrays compare by their items, so the same environments in the same order count as unchanged.
const same = (a, b) =>
  Array.isArray(a) && Array.isArray(b)
    ? a.length === b.length && a.every((item, i) => item === b[i])
    : a === b;

/**
 * The fields of `values` that differ from `current`, so a PATCH sends only real changes.
 * { name: 'A', slug: 'a' } vs { name: 'B', slug: 'a' } -> { name: 'B' }.
 */
export function changedFields(current, values) {
  return Object.fromEntries(
    Object.entries(values).filter(([key, value]) => !same(current[key] ?? null, value)),
  );
}
