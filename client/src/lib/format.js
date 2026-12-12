// Formatting shared by the deployments, incidents and dashboard pages.

const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

const time = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

/** "10:30" (or "10:30 AM"), for rows already grouped under their day. */
export function formatTime(value) {
  return value ? time.format(new Date(value)) : '';
}

/** The reader's local calendar day of a timestamp ("2026-12-11"), for grouping rows by day. */
export function localDay(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

const shortDay = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });

/** "Dec 11", for rows grouped by month, where the day still has to show. */
export function formatShortDay(value) {
  return value ? shortDay.format(new Date(value)) : '';
}

/** The reader's local calendar month of a timestamp ("2026-12"), for grouping rows by month. */
export function localMonth(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${date.getMonth() + 1}`;
}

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

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });
const RELATIVE_STEPS = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['week', 7 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
];

/**
 * How long ago a moment was, in the reader's language: "3 hours ago", "yesterday". Under a
 * minute is "just now"; the exact time goes in a tooltip next to it.
 */
export function formatRelative(value, now = Date.now()) {
  if (!value) return '';
  const seconds = Math.round((new Date(value).getTime() - now) / 1000);
  for (const [unit, size] of RELATIVE_STEPS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.trunc(seconds / size), unit);
  }
  return 'just now';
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
