# Testing

## How to run

```bash
npm test                      # shared, server and client suites
npm test -w server            # API tests (starts an in-memory MongoDB)
npm run test:watch -w client  # client tests in watch mode
```

The first server run downloads a MongoDB 8.0 binary, so it takes longer.

## What the automated tests cover

| Area                 | File                                                                 | What it proves                                                                                                                                                                                                                                          |
| -------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared schemas       | `shared/src/schemas/common.test.js`                                  | ObjectId and pagination rules, including coercion of query strings and the 100-item cap                                                                                                                                                                 |
| Health and readiness | `server/tests/health.test.js`                                        | `/healthz` and `/readyz` responses, 503 when MongoDB is down, JSON 404s, malformed JSON, 100 kB limit, security headers                                                                                                                                 |
| Error handling       | `server/tests/errorHandler.test.js`                                  | AppError, Zod, Mongoose validation and cast errors, duplicate keys (409) and hidden internals on 500                                                                                                                                                    |
| Request validation   | `server/tests/validate.test.js`                                      | Parsed values on `req.valid`, all problems reported at once, NoSQL operator injection rejected, nested routers keep parent params                                                                                                                       |
| Auth                 | `server/tests/auth.test.js`                                          | Register, login, logout and `/me`; hashed passwords; email normalisation; the same 401 for a wrong password and an unknown email; forged and orphaned tokens rejected                                                                                   |
| Rate limiting        | `server/tests/rateLimit.test.js`                                     | 429 in the standard error shape once the limit is used up, with RateLimit headers                                                                                                                                                                       |
| Projects             | `server/tests/projects.test.js`                                      | CRUD; slug derived from the name and unique per owner (409); another user's project is 404 on read, update and delete; unknown fields such as `ownerId` rejected; PATCH changes only the fields sent; delete removes the project's API keys             |
| API keys             | `server/tests/apiKeys.test.js`                                       | Key shown once and only its SHA-256 hash stored; list never includes the secret; revoke is idempotent; `requireApiKey` accepts a valid key, records `lastUsedAt`, and answers 401 for a missing, malformed, unknown or revoked key or a deleted project |
| Project schemas      | `shared/src/schemas/project.test.js`, `server/tests/slugify.test.js` | Slug rules; default environments; duplicate environments; http(s)-only repo URLs; the update schema does not fill in defaults (a Zod 4 `.partial()` trap)                                                                                               |
| API client           | `client/src/api/client.test.js`                                      | Success, JSON bodies, the error shape, non-JSON error pages, network failures                                                                                                                                                                           |
| Retry policy         | `client/src/api/queryClient.test.js`                                 | 4xx never retried; 5xx and network errors retried at most twice                                                                                                                                                                                         |
| App shell            | `client/src/App.test.jsx`                                            | Ready and not-ready API states, 404 page                                                                                                                                                                                                                |

## Tests broken on purpose

To confirm a test protects real behaviour, break the code it covers and check that it fails.

| Change made to the code | Test that failed | Date |
| ----------------------- | ---------------- | ---- |
|                         |                  |      |

## Manual workflow checks

Run against the live demo before submitting.

- [ ] Onboard: sign up, create a project, generate an API key, copy the CI snippet
- [ ] Report deploys: CI posts a deployment and it appears; a retried call is not counted twice
- [ ] Handle an incident: open it, link the bad deploy, mark the deploy rolled back, resolve it
- [ ] Review health: dashboard for production over 30 days, compared with the previous 30 days
- [ ] Key leak: revoke a key and confirm the next CI call gets a 401

## Bug log

| Symptom | Root cause | Fix | Regression test | Commit |
| ------- | ---------- | --- | --------------- | ------ |
|         |            |     |                 |        |
