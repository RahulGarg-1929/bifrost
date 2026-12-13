# Security

Please report a vulnerability privately through
[GitHub's private vulnerability reporting](https://github.com/RahulGarg-1929/bifrost/security/advisories/new)
rather than in a public issue.

## How Bifrost protects data

- Passwords are hashed with bcrypt; the hash is never returned by the API.
- Sessions are a signed JWT in an httpOnly, SameSite=Lax cookie, Secure in production.
- CI API keys are shown once; only their SHA-256 hash and a short prefix are stored. A revoked key
  or a key whose project was deleted gets 401.
- Every request body, query and parameter is parsed with Zod before it reaches a query, which also
  blocks NoSQL operator injection.
- Each user only sees their own projects; another user's project answers 404, so ids cannot be
  probed.
- Sign-in, CI ingest and public badge routes are rate limited. helmet sets security headers.
- The shared demo account cannot rename or delete anything; the server refuses it, not just the UI.
