// Domain vocabulary used by both the server (Mongoose enums, Zod schemas)
// and the client (form options, labels). Change a value here and both sides follow.

export const DEFAULT_ENVIRONMENTS = Object.freeze(['staging', 'production']);

export const DEPLOYMENT_STATUSES = Object.freeze(['success', 'failed', 'rolled_back']);

export const DEPLOYMENT_SOURCES = Object.freeze(['ci', 'manual']);

export const INCIDENT_SEVERITIES = Object.freeze(['sev1', 'sev2', 'sev3', 'sev4']);

export const INCIDENT_STATUSES = Object.freeze(['open', 'resolved']);

// Metric windows offered on the dashboard, in days.
export const METRIC_WINDOWS = Object.freeze([30, 90]);

// The public demo account that the seed script creates. Its data is generated and is
// rebuilt on every seed, so sharing the password is fine; it is printed in the README.
export const DEMO_ACCOUNT = Object.freeze({
  name: 'Demo User',
  email: 'demo@bifrost.dev',
  password: 'bifrost-demo',
});

// Machine-readable error codes. The API puts one in every error response,
// and the client switches on it instead of parsing messages.
export const ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  RATE_LIMITED: 'RATE_LIMITED',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  INTERNAL: 'INTERNAL',
});
