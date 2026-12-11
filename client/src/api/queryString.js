// { page: 2, status: '', environment: 'production' } -> "page=2&environment=production".
// Empty and undefined values are left out, so "All" in a filter simply sends nothing.
export function toQueryString(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') params.set(key, String(value));
  }
  return params.toString();
}
