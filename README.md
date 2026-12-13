# Bifrost

**The bridge from commit to production.** Bifrost tracks the DORA delivery metrics of your
projects straight from your CI pipeline: every deployment is reported through a per-project API
key, production incidents are logged in two clicks, and a dashboard shows how fast you ship and
how often you break things, compared with the previous period.

[![CI](https://github.com/RahulGarg-1929/bifrost/actions/workflows/ci.yml/badge.svg)](https://github.com/RahulGarg-1929/bifrost/actions/workflows/ci.yml)

**Live demo:** <https://bifrost-leu2.onrender.com>. Click "Log in as the demo user" (or use
`demo@bifrost.dev` / `bifrost-demo`) to see two projects with 180 days of history. It runs on
Render's free plan, so the first request after a quiet spell can take up to a minute while the
service wakes up.

![Bifrost dashboard: Storefront Web, production, last 30 days. The headline names what holds the project back, a ladder shows its DORA level and what the next level takes, and a chart explains the change fail rate deploy by deploy](docs/screenshots/dashboard.png)

### Highlights

- **All five DORA metrics, rated.** Deployment frequency, lead time, change fail rate, recovery
  time and rework rate over 30 or 90 days, compared with the period before. Each rated metric gets
  an Elite, High, Medium or Low level against the DORA 2024 benchmarks. The dashboard opens with
  a plain finding ("Failed deployments hold Storefront Web at Medium"), a Low-to-Elite ladder and
  what the next level takes ("1 fewer failed deployment out of 67 would make it High").
- **Numbers that explain themselves.** Pick a metric and its chart shows this window against the
  last one and the next level's target, a strip with one tick per deployment (failures in red),
  and how the number is worked out ("10 of 60: 5 failed or rolled back, 5 caused an incident").
- **Every change has a story.** Open a deployment to see its trail: committed, deployed, the
  incident it caused, the hotfix and the recovery, or "shipped cleanly".
- **Every project at a glance.** The projects page shows each project's level, its four rated
  metrics, the last deployment, any open incident and which metric is closest to the next level,
  all computed from real data (a project with no deployments says so instead of getting a level).
- **Incidents at a glance.** Open incidents sit at the top with a pulsing alarm, a way to link
  the deployment that caused them and a resolve button, above a 30-day summary by severity.
- **A guided first run.** A new account is walked through five steps: a goal, a project, an API
  key with the CI snippet, a live wait for the first deployment, and a small celebration.
- **What stands out.** A few plain rules look for patterns behind the numbers (a weekday that
  fails more, changes that waited over a day failing more, one recovery that took most of the
  time) and stay quiet when there are too few deployments to tell a pattern from luck.
- **A live DORA badge for your README.** Opt in per project and paste one line of Markdown;
  the badge shows the current level, never the numbers.
- **One step in any CI pipeline.** Deployments arrive through a per-project API key (stored only
  as a hash), and each one has an `externalId`, so a retried CI job never counts a deploy twice.
- **Bifrost measures itself.** After CI passes on `main`, Render deploys the new commit and the
  [Report deployment](.github/workflows/report-deploy.yml) workflow sends it to the live app's
  ingest API, like any other team's pipeline would.
- **Shipped like a production service.** Deploys only after CI is green, a `/readyz` health check
  that pings the database, a non-root Docker image, and hashed assets cached for a year.
- **462 tests** across the shared package, the API (against a real in-memory MongoDB) and the
  React client, run with lint, format check and a Docker smoke test on every push.
- **Built partly with Frigga's Code0.** The login and the dashboard were built with Code0; five
  activities are documented in [docs/CODE0.md](docs/CODE0.md).

<details>
<summary>More screenshots</summary>

![The front page](docs/screenshots/landing.png)
![All projects, each with its level, metrics and the one closest to the next level](docs/screenshots/projects.png)
![The dashboard's explore panel: lead time against the last window and the target](docs/screenshots/explore.png)
![The deployments list with one deployment's change story open](docs/screenshots/deployments.png)
![Incidents: open alarms and a 30-day summary by severity](docs/screenshots/incidents.png)
![The guided first run for a new account](docs/screenshots/first-run.png)
![The dashboard on a phone](docs/screenshots/mobile-dashboard.png)
![The sign-in screen](docs/screenshots/login.png)

</details>

## The problem

Small engineering teams want to know whether they are shipping faster and breaking less over
time. The standard yardstick is [DORA's delivery metrics](https://dora.dev/guides/dora-metrics/),
but teams usually only get them from paid analytics platforms or a spreadsheet nobody updates.
Bifrost is a small, self-hostable tracker: one step in CI records each deploy, and the dashboard
does the math.

## Quick start

### With Docker (one command)

```bash
docker compose up --build
```

Open <http://localhost:4000>. This starts MongoDB 8.0 and the production build of the app.
To fill it with demo data, run `docker compose exec app node server/src/scripts/seed.js` and log
in with the demo account below.

### Local development

Requirements: Node.js 24.15 or newer (see `.nvmrc`) and Docker for MongoDB (or a MongoDB Atlas URI).

```bash
npm ci                        # installs exactly what package-lock.json lists
cp .env.example .env          # then set JWT_SECRET
docker compose up -d mongo    # MongoDB on localhost:27017
npm run dev                   # API on :4000, React on :5173
```

Use `npm ci` rather than `npm install` for setup: it never rewrites `package-lock.json`. Older
npm versions, such as npm 11.8 that ships with Node 24.13, drop fields from this lockfile on every
`npm install`, and the modified file then blocks `git pull`.

Open <http://localhost:5173>. Vite forwards `/api` calls to Express, so the browser sees a single
origin, exactly like production.

The API restarts by itself when a file in `server/src` or `shared/src` changes, and only then.
Plain `node --watch` also reacts to dependency files: on Windows, a file in `node_modules` loaded
for the first time during a request counted as a change, so the API restarted mid-request and the
browser got a 502. And `--env-file` in watch mode watches the whole folder of the env file, the
repository root, on Windows. So the dev script loads `.env` with a small preload
(`server/scripts/load-dev-env.js`) instead. After editing `.env`, restart `npm run dev` yourself.

### Demo account

`npm run seed` creates (or rebuilds) a demo account with 180 days of generated history:

| Email              | Password       |
| ------------------ | -------------- |
| `demo@bifrost.dev` | `bifrost-demo` |

It has two projects with different stories. **Checkout API** is a team that has got much better:
more frequent deploys, shorter lead times, fewer failures and faster recovery. **Storefront Web**
is steady but slipping a little, and has an incident open right now. The data comes from a seeded
random generator, so it looks the same on every run. Seeding only ever deletes projects owned by
the demo account, so it is safe to run against a shared database.

Because everyone on the live site shares this account, it can add data but cannot rename or delete
projects or delete deployments and incidents (the API answers 403), and the app shows a banner
saying so. Create your own account to try everything.

### Scripts

| Command                | What it does                                      |
| ---------------------- | ------------------------------------------------- |
| `npm run dev`          | API with auto-restart and the React dev server    |
| `npm test`             | All test suites (shared, server, client)          |
| `npm run lint`         | ESLint across the repository                      |
| `npm run format:check` | Prettier check (CI runs this)                     |
| `npm run build`        | Production build of the client into `client/dist` |
| `npm start`            | Production server (serves the API and the client) |
| `npm run seed`         | Create or rebuild the demo account and its data   |

## Tech stack

- **Server:** Node.js 24, Express 5, Mongoose 9, Zod, pino, helmet
- **Client:** React 19, Vite, React Router, TanStack Query, Tailwind CSS, Lucide icons
- **Database:** MongoDB 8.0 (Atlas free cluster in production)
- **Testing:** Vitest everywhere, Supertest with an in-memory MongoDB, Testing Library with MSW
- **Delivery:** Docker multi-stage build, docker compose, GitHub Actions

## Architecture

```mermaid
flowchart LR
  B["Browser<br/>React SPA"] -- "HTTPS, session cookie" --> S
  CI["GitHub Actions"] -- "POST /api/v1/ingest/deployments<br/>with API key" --> S
  subgraph S["One Express 5 service: API + built React app"]
    direction LR
    M["Middleware<br/>helmet, logging, validation, auth"] --> F["Feature modules<br/>routes, controllers, services"] --> D["Models + metric math"]
  end
  D -- Mongoose --> DB[("MongoDB")]
```

One service serves both the API and the built React app from the same origin. That removes CORS
and cross-site cookie problems, and deploys as a single unit.

**The life of a request** (see `server/src/app.js`): security headers, then a request id and one
structured log line, then body parsing with a 100 kB limit, then the router, then Zod validation,
then the controller and service, and finally one central error handler that produces every error
response.

**Layer rules:** routes only wire URLs to middleware and controllers; controllers translate HTTP to
service calls; services hold business rules and know nothing about Express; models own schemas
and indexes.

### Project structure

```text
bifrost/
├── .github/workflows/         CI, self-reported deploys, keep-warm ping
├── render.yaml                Render Blueprint for production
├── Dockerfile                 multi-stage: build client, run server as non-root
├── docker-compose.yml         MongoDB + app, one command
├── shared/src/                constants and Zod schemas used by server and client
├── server/
│   ├── src/
│   │   ├── app.js             middleware order, routes, static client
│   │   ├── server.js          DB connection, listen, graceful shutdown
│   │   ├── config/env.js      environment validated at boot
│   │   ├── db/connect.js      MongoDB connection and ping
│   │   ├── lib/               AppError, logger, slugify
│   │   ├── middleware/        validate, auth, API keys, rate limits, demo guard, errors
│   │   ├── modules/           one folder per feature: auth, projects, apiKeys,
│   │   │                      deployments, ingest, incidents, metrics, badges,
│   │   │                      health
│   │   ├── scripts/seed.js    demo account with 180 days of history
│   │   └── routes.js          /api/v1 router
│   └── tests/                 Supertest + in-memory MongoDB
├── client/src/
│   ├── api/                   apiFetch, query client, one hook file per resource
│   ├── components/            Layout, ApiStatus, Pagination, ui/ (shared UI kit)
│   ├── pages/                 home, auth, projects, deployments, incidents,
│   │                          dashboard, settings
│   └── test/                  MSW server, render helper
└── docs/                      CODE0.md, TESTING.md, screenshots
```

## API

All JSON. Versioned routes live under `/api/v1`; health checks sit at the root.

| Method | Path       | Purpose                                                      |
| ------ | ---------- | ------------------------------------------------------------ |
| GET    | `/healthz` | Liveness: the process is up. Includes the running commit SHA |
| GET    | `/readyz`  | Readiness: MongoDB answers a ping. 503 when it does not      |
| GET    | `/api/v1`  | API name and version                                         |

### Auth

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

### Projects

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

### API keys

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

### Deployments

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

### Incidents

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

### DORA metrics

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

### DORA level badge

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

### Reporting deployments from CI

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

## Deployment

Production runs as one free [Render](https://render.com) web service built from the
`Dockerfile`, with the database on a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster.
`render.yaml` describes the service:

- **Deploys only after CI passes** (`autoDeployTrigger: checksPass`): lint, all tests and the
  Docker smoke test must be green on `main` first.
- **Health check on `/readyz`**, which pings MongoDB, so a release that cannot reach the database
  never receives traffic.
- **Secrets stay out of git:** Render asks for `MONGODB_URI` when the service is created and
  generates `JWT_SECRET` itself.

To deploy your own copy: create an Atlas cluster and a database user, allow network access from
anywhere (Render's free plan has no fixed outbound IPs), then in Render choose **New > Blueprint**,
pick the repository and paste the Atlas connection string. Run the seed once from the service's
**Shell** tab: `node server/src/scripts/seed.js`.

### Bifrost measures itself

`.github/workflows/report-deploy.yml` makes Bifrost report its own production deployments to its
own ingest API, like any user's pipeline would. When CI passes on `main`, it polls `/readyz` until
the new commit is live (or gives up after 20 minutes and reports a failed deployment), then posts
the deployment with the commit time, so Bifrost's dashboard shows Bifrost's own lead time and
deployment frequency. `externalId` is `render-<commit>`, so re-running the workflow never counts a
deployment twice. It needs a repository variable `BIFROST_URL` and a secret `BIFROST_API_KEY`, and
is skipped until they exist.

## Testing

```bash
npm test                 # everything
npm test -w server       # API tests against an in-memory MongoDB
npm test -w client       # React tests with a mocked network
```

462 tests: 85 in the shared package, 209 for the API and 168 for the client.

Server tests drive the real Express app with Supertest against a real (in-memory) MongoDB, so they
check HTTP responses and database behaviour together. Client tests render real components and
mock the API at the network level with MSW. Before submitting, a production build was also
checked end to end in a real browser: 56 API checks, 28 user flows, every page at five screen
widths and an accessibility scan. Details, what that pass found and the bug log are in
[docs/TESTING.md](docs/TESTING.md).

## Decisions and trade-offs

- **One service for API and client.** Simpler deploys, no CORS, first-party cookies. The cost is
  that the client cannot be scaled or cached separately, which this app does not need.
- **Validation at the edge with Zod.** Every request is parsed into known types before it reaches
  a query, which also blocks NoSQL operator injection (`{ "$gt": "" }` is not a string). Mongoose's
  global `sanitizeFilter` was left off because it would also neutralize our own `$gte` filters
  unless each was wrapped in `mongoose.trusted()`.
- **Express 5.** Rejected promises from async handlers reach the error handler automatically, so
  there are no try/catch blocks or `asyncHandler` wrappers in controllers.
- **Real database in tests.** An in-memory MongoDB pinned to 8.0 (the Atlas version) catches
  index and query mistakes that mocks would hide.
- **Free hosting, kept warm.** Render's free plan sleeps after 15 idle minutes, so
  `keep-warm.yml` pings `/healthz` every 10 minutes (the trade-offs are written in the file).
  Hashed assets are cached for a year and everything else is revalidated, so a deploy is visible
  at once.
- **Insights are rules, not a language model.** Every number in a finding has to be exact,
  reproducible and testable. Each rule needs minimum sample sizes (5 deployments per group, 4
  failures in the group it blames) before it says anything.
- **One theme file.** Components use semantic colour names (`bg-surface`, `text-fg-muted`), and
  `client/src/index.css` defines them, so the look can change in one place. Colour is kept for
  meaning: the levels run from grey-violet (Low) to lime (Elite), red only ever means a failed
  deployment, and amber marks a hotfix.
- **A shared demo account that stays intact.** Visitors can explore and add data, but destructive
  actions are refused on the server, not just hidden in the UI.

## Known limitations

- **One owner per project.** There are no teams or shared projects yet; each project belongs to
  the user who created it.
- **No password reset or email verification.** Both need an email provider, which is out of scope.
- **Rate limits are kept in memory.** Correct for one instance; several instances would need a
  shared store such as Redis.
- **Deletes are not transactional.** Transactions need a replica set. Deletes remove children
  first, so a delete that stops half way leaves the parent in place and can simply be retried.
- **Metrics are computed in the app, not in MongoDB.** Fine for hundreds of deployments per
  project; at much larger volumes the counting would move into an aggregation pipeline. The
  projects overview computes each project in turn, which suits a handful of projects per user.
- **Days are UTC days.** The daily chart buckets by UTC date, not the viewer's time zone. For a
  viewer in India (UTC+05:30) each bar runs from 05:30 to 05:30 IST, so a deploy at 02:00 IST
  shows on the previous day's bar.
- **The comparison window is not frozen.** The previous window is recalculated on every request,
  so its recovery time and fail rate can still change when a later deployment fixes one of its
  failures or an incident is linked after the fact.
- **A deployment can count in both lead time and fail rate.** Lead time includes every
  successful deployment with a commit time, even one an incident later blames: it measures how
  fast changes ship, and the fail rate measures whether they hold up.
- **Insights are heuristics.** A rule can still miss a pattern or, rarely, report a chance one;
  the thresholds are named constants at the top of `insights.js`. Weekdays are UTC days.
- **A CI retry never updates a deployment.** Resending an `externalId` returns the first record
  unchanged; corrections (for example marking a rollback) are made from the UI.

## AI-assisted development

- **Code0:** I built the login and the metrics dashboard with Frigga's Code0 VS Code extension,
  and used it to study the request flow and the metrics code. What I asked, what I verified and
  what I changed is documented in [docs/CODE0.md](docs/CODE0.md). Claude drafted the wording of
  that page from notes taken during my sessions, and I reviewed it.
- **Claude Code (Anthropic):** wrote the project scaffold (tooling, server core, client shell,
  Docker and CI), the whole API, the projects, deployments, incidents and settings pages with the
  shared UI kit, the deployment setup, and later polish (the front page, performance levels,
  caching, the demo account guard and the README badge), and the redesign: the "night bridge" theme
  and logo, the Low-to-Elite level rulers and the "What stands out" insights, then a second design
  pass: the sidebar, the UI kit's tooltips, toasts and skeletons, the projects overview, the
  dashboard's gauge, focus panel and trend lines, the deployments and incidents timelines, the
  settings page layout and the split sign-in screen (which wraps the Code0-built form without
  changing it), and a design critique pass: the gauge, rulers and charts lit only where a colour
  means something, a compact row of metric cards, plain environment labels instead of chips,
  denser tables, a quieter delete button and a README badge in the app's colours. Each change went
  through a pull request with CI, and those commits carry a `Co-Authored-By: Claude` trailer, so
  `git log` shows exactly who wrote what. For the redesign it also made small edits to the
  Code0-built dashboard and login files, each in its own commit: colour class names moved to theme
  tokens, one `days` prop, the line that places the insights panel, a wrapper so the chart's
  screen-reader table stays hidden, in the second pass the classes that style the 30/90-day
  switch plus one `trend` prop, and in the critique pass class names only (the toolbar labels,
  the metric cards' size and grid, and the chart's gridlines and bar spacing). Their logic is
  unchanged.
- **Option 3 redesign (Claude Code):** after I asked for a design taken from real products, Claude
  rebuilt the look and the flows: the aurora theme (Unbounded and Instrument Sans) with level
  colours that carry meaning, a top bar instead of the sidebar, a dashboard that explains its
  numbers (the finding headline, the level ladder, the explore panel with its target band and
  deploy strip), deployment change stories, incidents at a glance, a five-step first run, a
  denser projects list and the front page's bridge of real deployments, with motion that respects
  reduced-motion settings. The Code0-built dashboard got one more class-and-props commit
  (`d820161`): its wrapper became a flex column so the panels can be ordered, it passes the
  existing `previous` and new `timeline` values down, and the chart card got `order-3`. Its logic
  is unchanged. The metric cards are not clickable (that would change Code0 logic), so the
  explore panel has its own metric tabs, and the Code0 sign-in form is unchanged.
- **Ultraviolet pass (Claude Code):** from screen recordings and images I collected, Claude made
  mock-ups of scroll flows and colour schemes, and built the two I picked: project cards that stack
  as you scroll, each with a dial of its deployments, and a dashboard whose dial stays pinned beside
  the metrics and follows the one you read. It also added the Ultraviolet colours, the glowing
  footer, glossy pills and pointer effects on buttons, all off under reduced motion. The
  Code0-built dashboard got one layout-only commit that wraps its sections in the dial layout. Its
  logic is unchanged.

## License

[MIT](LICENSE)
