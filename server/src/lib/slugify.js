/**
 * Turns a display name into a URL-friendly slug: "Checkout API (v2)" -> "checkout-api-v2".
 * Accents are dropped ("Café" -> "cafe"). Returns `fallback` when nothing usable is left,
 * for example a name written only in emoji or a non-Latin script.
 */
export function slugify(text, { maxLength = 50, fallback = 'project' } = {}) {
  const slug = text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, maxLength)
    .replace(/^-+|-+$/g, '');

  return slug.length >= 2 ? slug : fallback;
}
