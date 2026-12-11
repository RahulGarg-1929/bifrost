// Formatting shared by the deployments, incidents and dashboard pages.

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** "12 Dec 2026, 10:30" in the reader's own locale and time zone. */
export function formatDateTime(value) {
  return value ? dateTime.format(new Date(value)) : '';
}

/**
 * A duration in seconds as a short readable string: "45s", "12m", "3h 20m", "2d 4h".
 * Returns an em dash for null (no data), so a table cell is never just empty.
 */
export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined) return '—';
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const minutes = Math.floor(s / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  return hours % 24 ? `${days}d ${hours % 24}h` : `${days}d`;
}

/** The first 7 characters of a commit SHA, as Git shows it. */
export function shortSha(sha) {
  return sha ? sha.slice(0, 7) : '';
}

/**
 * The value of an <input type="datetime-local"> (local time, no zone) as an ISO string in
 * UTC, which is what the API requires. Empty input gives undefined.
 */
export function localInputToIso(value) {
  return value ? new Date(value).toISOString() : undefined;
}
