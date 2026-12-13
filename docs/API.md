# Bifrost API reference

Back to the [README](../README.md).

All JSON. Versioned routes live under `/api/v1`; health checks sit at the root.

| Method | Path       | Purpose                                                      |
| ------ | ---------- | ------------------------------------------------------------ |
| GET    | `/healthz` | Liveness: the process is up. Includes the running commit SHA |
| GET    | `/readyz`  | Readiness: MongoDB answers a ping. 503 when it does not      |
| GET    | `/api/v1`  | API name and version                                         |

## Auth

Sessions are a signed JWT in an httpOnly, SameSite=Lax cookie (`bifrost_session`, 7 days).
Register and login are limited to 20 attempts per IP every 15 minutes.

| Method | Path                    | Body                        | Success                        |
| ------ | ----------------------- | --------------------------- | ------------------------------ |
| POST   | `/api/v1/auth/register` | `{ name, email, password }` | 201 `{ data: user }` + cookie  |
| POST   | `/api/v1/auth/login`    | `{ email, password }`       | 200 `{ data: user }` + cookie  |
| POST   | `/api/v1/auth/logout`   | none                        | 204, cookie cleared            |
| GET    | `/api/v1/auth/me`       | none (cookie)               | 200 `{ data: user }`, else 401 |

A user is `{ id, name, email, createdAt }`; the password hash is never returned. Wrong password
and unknown email both return 401 `Invalid email or password`, so the API does not reveal which
emails are registered.

## Projects

All project routes need a signed-in user, and each user only ever sees their own projects.
Another user's project answers 404, not 403, so ids cannot be probed.

| Method | Path                          | Body                                                                        | Success                   |
| ------ | ----------------------------- | --------------------------------------------------------------------------- | ------------------------- |
| GET    | `/api/v1/projects`            | none                                                                        | 200 `{ data: [project] }` |
| GET    | `/api/v1/projects/overview`   | none                                                                        | 200 `{ data: [summary] }` |
| POST   | `/api/v1/projects`            | `{ name, slug?, description?, repoUrl?, environments? }`                    | 201 `{ data: project }`   |
| GET    | `/api/v1/projects/:projectId` | none                                                                        | 200 `{ data: project }`   |
| PATCH  | `/api/v1/projects/:projectId` | any of the create fields or `publicBadge`; `null` clears description or URL | 200 `{ data: project }`   |
| DELETE | `/api/v1/projects/:projectId` | none                                                                        | 204, its API keys too     |

A project is `{ id, name, slug, description, repoUrl, environments, publicBadge, createdAt,
updatedAt }`.
A summary is one project's last 30 days in production (or its last environment):
`{ projectId, environment, days, level, levels, metrics, constraint, deployments, series,
lastDeployment, openIncidents }`, where `level` is `null` until the project has a deployment.
The slug is derived from the name when it is not sent ("Checkout API" becomes `checkout-api`) and
is unique per user (409 on the `slug` field otherwise). Environments default to
`["staging", "production"]`.

## API keys

CI pipelines authenticate with a project API key instead of a cookie:
`Authorization: Bearer bfr_...`. The full key is returned once, when it is created; the
database only keeps its SHA-256 hash and a short prefix to recognise it by.

| Method | Path                                          | Body       | Success                                    |
| ------ | --------------------------------------------- | ---------- | ------------------------------------------ |
| GET    | `/api/v1/projects/:projectId/api-keys`        | none       | 200 `{ data: [apiKey] }`, never the secret |
| POST   | `/api/v1/projects/:projectId/api-keys`        | `{ name }` | 201 `{ data: { ...apiKey, key } }`         |
| DELETE | `/api/v1/projects/:projectId/api-keys/:keyId` | none       | 200 `{ data: apiKey }`, revoked            |

An API key is `{ id, name, prefix, lastUsedAt, revokedAt, createdAt }`. Revoking keeps the
record and is safe to repeat. A revoked key, or a key whose project was deleted, gets 401.

## Deployments

A deployment is one release of a project to one of its environments. CI reports them with an
API key (below); people can also record, correct or delete them from the UI.

| Method | Path                                                | Body or query                                | Success                            |
| ------ | --------------------------------------------------- | -------------------------------------------- | ---------------------------------- |
| GET    | `/api/v1/projects/:projectId/deployments`           | `?page&limit&environment&status&from&to`     | 200 `{ data: [deployment], meta }` |
| POST   | `/api/v1/projects/:projectId/deployments`           | same fields as ingest, `externalId` optional | 201 `{ data: deployment }`         |
| GET    | `/api/v1/projects/:projectId/deployments/:id`       | none                                         | 200 `{ data: deployment }`         |
| GET    | `/api/v1/projects/:projectId/deployments/:id/story` | none                                         | 200 `{ data: story }`              |
| PATCH  | `/api/v1/projects/:projectId/deployments/:id`       | `{ status?, isHotfix? }`                     | 200 `{ data: deployment }`         |
| DELETE | `/api/v1/projects/:projectId/deployments/:id`       | none                                         | 204                                |

`meta` is `{ page, limit, total, totalPages }`. A deployment is `{ id, environment, status,
source, externalId, commitSha, ref, url, committedAt, deployedAt, leadTimeSeconds, isHotfix,
createdAt, updatedAt }`, where `status` is `success`, `failed` or `rolled_back`, `source` is `ci`
or `manual`, and `leadTimeSeconds` is `deployedAt - committedAt` when the commit time is known.
The list also gives each deployment `causedIncidents`, the number of incidents that blame it. A
story is the deployment's trail: its commit and lead time, the incidents it caused, the hotfix
that followed and when it recovered.

## Incidents

An incident is a period when users were affected in one environment. Linking it to the
deployment that caused it is what lets Bifrost measure change fail rate and recovery time.

| Method | Path                                            | Body or query                                                                                    | Success                          |
| ------ | ----------------------------------------------- | ------------------------------------------------------------------------------------------------ | -------------------------------- |
| GET    | `/api/v1/projects/:projectId/incidents`         | `?page&limit&status&severity&environment`                                                        | 200 `{ data: [incident], meta }` |
| POST   | `/api/v1/projects/:projectId/incidents`         | `{ title, severity, environment, description?, startedAt?, resolvedAt?, causedByDeploymentId? }` | 201 `{ data: incident }`         |
| GET    | `/api/v1/projects/:projectId/incidents/summary` | none                                                                                             | 200 `{ data: summary }`          |
| GET    | `/api/v1/projects/:projectId/incidents/:id`     | none                                                                                             | 200 `{ data: incident }`         |
| PATCH  | `/api/v1/projects/:projectId/incidents/:id`     | any create field; `resolvedAt: null` reopens, `causedByDeploymentId: null` unlinks               | 200 `{ data: incident }`         |
| DELETE | `/api/v1/projects/:projectId/incidents/:id`     | none                                                                                             | 204                              |

An incident is `{ id, title, severity, status, environment, description, startedAt, resolvedAt,
durationSeconds, causedByDeploymentId, createdAt, updatedAt }`. There is no stored status: an
incident is `open` until it has a `resolvedAt`, so the two can never disagree. Timeline rules
(not in the future, not resolved before it started) are checked on the model, against the stored
values merged with the change. A deployment can only be linked from its own project; deleting it
keeps the incident and clears the link. The summary covers the last 30 days: per severity the
count, how many are open, the median recovery time and how many a deployment caused, plus the
open incidents.

## DORA metrics

| Method | Path                                  | Query                          | Success                 |
| ------ | ------------------------------------- | ------------------------------ | ----------------------- |
| GET    | `/api/v1/projects/:projectId/metrics` | `?days=30\|90&environment=...` | 200 `{ data: metrics }` |

Metrics are per project and per environment, because [DORA](https://dora.dev/guides/dora-metrics/)
measures one application at a time. `environment` defaults to `production` (or the project's last
environment if it has no `production`). The window is `days` whole UTC days ending tonight, and
the response also has the same metrics for the `days` before that, so the dashboard can show the
trend. `trend` splits the window into 5-day steps (10-day steps for 90 days) with the metrics of
each step, for the trend lines. `series` has one `{ date, deployments, failed }` entry per day for the chart, and
`insights` lists findings (`{ id, tone, title, detail }`) from the rules in
`server/src/modules/metrics/insights.js`, and `timeline` has one row per deployment in the window
(whether it failed and why, its lead time and recovery time) for the dashboard's deploy strip.

| Metric                          | How Bifrost measures it                                                                                                                                                   |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deployment frequency            | Deployments in the window, and per week.                                                                                                                                  |
| Change lead time                | Median of commit to deploy, for successful deployments that sent `committedAt`.                                                                                           |
| Change fail rate                | Failed deployments / all deployments. A deployment failed if its status is `failed` or `rolled_back`, or an incident blames it.                                           |
| Failed deployment recovery time | Median time to recover. With incidents: first incident start to last resolution. Without: until the next healthy deployment. Unrecovered failures are counted, not timed. |
| Deployment rework rate          | Hotfix (unplanned) deployments / all deployments.                                                                                                                         |

Medians, not averages, so one very slow change does not hide what is typical. A metric with
nothing to measure is `null`, not `0`: "no data" and "zero" mean different things.

**Performance levels.** The dashboard rates each metric against the clusters in the DORA 2024
report. The report gives a typical value per cluster rather than exact cut-offs, so
`shared/src/doraLevels.js` puts those values in order and joins them up, giving every number
exactly one level:

| Metric                          | Elite      | High        | Medium      | Low             |
| ------------------------------- | ---------- | ----------- | ----------- | --------------- |
| Deployment frequency            | daily+     | weekly+     | monthly+    | less often      |
| Change lead time                | < 1 day    | < 1 week    | < 1 month   | 1 month or more |
| Change fail rate                | 5% or less | 10% or less | 20% or less | above 20%       |
| Failed deployment recovery time | < 1 hour   | < 1 day     | < 1 week    | 1 week or more  |

The overall level is the weakest rated metric, shown as the one to focus on next. Rework rate is
newer and the report gives no levels for it, so it is not rated. The dashboard's ladder and its
"what the next level takes" line come from the same file (`nextLevelGap`).

## DORA level badge

| Method | Path                                 | Query              | Success       |
| ------ | ------------------------------------ | ------------------ | ------------- |
| GET    | `/api/v1/badges/:projectId/dora.svg` | `?environment=...` | 200 SVG image |

A project's overall DORA level over the last 30 days as an SVG badge for a README, with no
sign-in. It is opt-in: the owner switches `publicBadge` on (Settings has a toggle, a preview and
the Markdown to copy), and any other project answers 404, the same as one that does not exist.
The badge shows only the level, never the numbers. It has its own rate limit (120 requests per IP
every 15 minutes), is cached for 5 minutes, and is served with
`Cross-Origin-Resource-Policy: cross-origin` so GitHub's image proxy can load it.

```markdown
![DORA level](https://your-bifrost.example.com/api/v1/badges/<projectId>/dora.svg)
```

`GET /api/v1/showcase` is the other public route: the demo project's last 30 days of deployments
(time, failed, hotfix) and its level, which the front page and sign-in screen draw on the bridge.
It is rate limited and cached for 5 minutes, and answers 404 when there is no demo account.

## Reporting deployments from CI

| Method | Path                         | Auth                            | Success                                                              |
| ------ | ---------------------------- | ------------------------------- | -------------------------------------------------------------------- |
| POST   | `/api/v1/ingest/deployments` | `Authorization: Bearer bfr_...` | 201 the first time; 200 on a retry, with `Idempotent-Replayed: true` |

Body: `{ externalId, environment, status, commitSha?, ref?, url?, committedAt?, deployedAt?,
isHotfix? }`. Times are ISO 8601 with a time zone. `deployedAt` defaults to now.

**Retries are safe.** `externalId` is unique per project, enforced by a unique index, so a
pipeline can resend the same report as often as it likes and it is stored once. The server
inserts first and lets the index reject duplicates, rather than checking first and inserting
after, which two simultaneous retries could both pass.

A GitHub Actions step that reports a production deploy (store the key as the `BIFROST_API_KEY`
secret and the app URL as the `BIFROST_URL` variable):

```yaml
- name: Report deployment to Bifrost
  if: always()
  env:
    BIFROST_API_KEY: ${{ secrets.BIFROST_API_KEY }}
    STATUS: ${{ job.status == 'success' && 'success' || 'failed' }}
  run: |
    jq -n \
      --arg externalId "gh-${{ github.run_id }}-${{ github.run_attempt }}" \
      --arg status "$STATUS" \
      --arg commitSha "${{ github.sha }}" \
      --arg ref "${{ github.ref_name }}" \
      --arg url "${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}" \
      --arg committedAt "${{ github.event.head_commit.timestamp }}" \
      '{externalId: $externalId, environment: "production", status: $status, commitSha: $commitSha,
        ref: $ref, url: $url} + (if $committedAt == "" then {} else {committedAt: $committedAt} end)' |
    curl -fsS -X POST "${{ vars.BIFROST_URL }}/api/v1/ingest/deployments" \
      -H "Authorization: Bearer $BIFROST_API_KEY" \
      -H "Content-Type: application/json" \
      --data-binary @-
```

The ingest endpoint allows 300 reports per API key every 15 minutes. It counts per key, not per
IP, because CI runners share IP addresses.

## Errors

Every error has the same shape, so the client handles them in one place:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request",
    "details": [{ "location": "body", "path": "name", "message": "Required" }],
    "requestId": "6b1e20e1-4e07-4814-af2f-250b46cf07cf"
  }
}
```

The `requestId` is also sent as the `X-Request-Id` header and appears in the server log line for
that request.
