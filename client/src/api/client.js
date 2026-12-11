// The one place the client talks HTTP. Every request goes through apiFetch, so
// cookies, JSON handling and error parsing behave the same everywhere.

export class ApiError extends Error {
  constructor({ status, code, message, details = [], requestId }) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // HTTP status, or 0 when the server could not be reached
    this.code = code; // machine-readable code from the server, e.g. VALIDATION_ERROR
    this.details = details; // field-level problems: [{ location, path, message }]
    this.requestId = requestId; // quote this when reporting a bug; it matches the server log
  }
}

/**
 * @param {string} path e.g. '/api/v1/projects'
 * @param {{ method?: string, body?: unknown, signal?: AbortSignal }} [options]
 * @returns {Promise<any>} the parsed JSON body (null for 204 No Content)
 * @throws {ApiError} for network failures and non-2xx responses
 */
export async function apiFetch(path, { method = 'GET', body, signal } = {}) {
  const hasBody = body !== undefined;
  let response;

  try {
    response = await fetch(new URL(path, window.location.origin), {
      method,
      signal,
      credentials: 'include', // send the session cookie
      headers: {
        Accept: 'application/json',
        ...(hasBody && { 'Content-Type': 'application/json' }),
      },
      body: hasBody ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err; // a cancelled query, not a failure
    throw new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: 'Cannot reach the server. Check your connection and try again.',
    });
  }

  if (response.status === 204) return null;

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const error = payload?.error;
    throw new ApiError({
      status: response.status,
      code: error?.code ?? 'UNKNOWN',
      message: error?.message ?? `Request failed with status ${response.status}`,
      details: error?.details,
      requestId: error?.requestId,
    });
  }

  return payload;
}
