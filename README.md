<div align="center">

<img src="docs/assets/logo.svg" width="88" alt="" />

# Bifrost

**Every deploy crosses the bridge.**<br/>
DORA delivery metrics straight from your CI pipeline, rated Elite to Low,<br/>with the one metric that holds your team back.

[![CI](https://github.com/RahulGarg-1929/bifrost/actions/workflows/ci.yml/badge.svg)](https://github.com/RahulGarg-1929/bifrost/actions/workflows/ci.yml)
[![Live demo](https://img.shields.io/badge/live%20demo-bifrost--leu2.onrender.com-8b5cf6?logo=render&logoColor=white)](https://bifrost-leu2.onrender.com)
![Tests](https://img.shields.io/badge/tests-481%20%2B%2025%20e2e-d5f542)
![Node](https://img.shields.io/badge/node-24-5fa04e?logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-8.0-47a248?logo=mongodb&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)
[![License: MIT](https://img.shields.io/badge/license-MIT-9c8fae)](LICENSE)

[**Live demo**](https://bifrost-leu2.onrender.com) ·
[Code0 activities](docs/CODE0.md) ·
[API reference](docs/API.md) ·
[Testing](docs/TESTING.md)

<img src="docs/screenshots/demo.gif" alt="A tour of Bifrost: the front page, the demo's projects, a dashboard that names the metric holding the project back, the explore panel, a deployment's change story and the incidents page" width="100%" />

</div>

**Try it in 30 seconds:** open the [live demo](https://bifrost-leu2.onrender.com) and click
**Explore the live demo** (or sign in with `demo@bifrost.dev` / `bifrost-demo`). Two projects,
180 days of history, no sign-up. It runs on Render's free plan, so the very first request after a
quiet spell can take up to a minute while the service wakes.

## For reviewers

How this submission meets the brief, and where to check each part.

| The brief asks for               | Where to find it                                                                                                                                                                                                                                                                 |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A MERN application               | MongoDB 8 + Mongoose 9, Express 5, React 19, Node 24. One service, deployed and live: <https://bifrost-leu2.onrender.com>                                                                                                                                                        |
| A real problem solved            | [The problem](#the-problem): teams want DORA metrics without a paid analytics platform. One CI step, and the dashboard does the math                                                                                                                                             |
| 3 to 5 real uses of Code0        | Five activities, summarised [below](#built-with-code0) and written up in full in [docs/CODE0.md](docs/CODE0.md): prompts, what Code0 produced, what I checked and what I corrected                                                                                               |
| A public repo with a full README | This page: [quick start](#quick-start), [architecture](#architecture), [API](#api), [testing](#testing), [deployment](#deployment), [decisions](#decisions-and-trade-offs) and [known limitations](#known-limitations)                                                           |
| Code quality and testing         | 481 unit and integration tests (shared, API against a real in-memory MongoDB, React with MSW) plus 25 Playwright browser tests with accessibility scans, ESLint, Prettier and a Docker smoke test on every push. [docs/TESTING.md](docs/TESTING.md) lists what each suite proves |
| Honest use of AI tools           | [AI-assisted development](#ai-assisted-development) says who wrote what, and every Claude-authored commit carries a `Co-Authored-By: Claude` trailer                                                                                                                             |

**Three things worth a look:**

1. **It measures itself.** After CI passes on `main`, Render deploys the commit and the
   [Report deployment](.github/workflows/report-deploy.yml) workflow posts it to the live app's
   own ingest API. Bifrost's dashboard shows Bifrost's own lead time and deploy frequency.
2. **Retries can never double count.** Each CI report carries an `externalId` backed by a unique
   index; the server inserts first and lets the index reject duplicates, and a test fires 8
   simultaneous retries to prove exactly one is stored.
3. **It explains its numbers.** Every rated metric shows how it was worked out ("12 of 45
   deployments failed"), the DORA level it earns, and what the next level takes ("3 fewer failed
   deployments out of 45 would make it Medium").

## Highlights

- **All five DORA metrics, rated.** Deployment frequency, lead time, change fail rate, recovery
  time and rework rate over 30 or 90 days, compared with the period before, each rated Elite,
  High, Medium or Low against the DORA 2024 benchmarks.
- **A finding, not just a chart.** The dashboard opens with a plain headline ("Ships at Elite
  speed, but 1 in 4 deployments fails"), a Low-to-Elite ladder and a dial pinned beside the
  metrics that follows the one you are reading.
- **Numbers that explain themselves.** The explore panel shows each metric against the last
  window and the next level's target, a strip with one tick per deployment (failures in red), and
  the working ("10 of 60: 5 failed or rolled back, 5 caused an incident").
- **Every change has a story.** Open a deployment to see its trail: committed, deployed, the
  incident it caused, the hotfix and the recovery, or "shipped cleanly".
- **Every project at a glance.** Project cards stack as you scroll, each with its level, its
  metrics, a dial of its deployments, the last deploy, any open incident and the metric closest to
  the next level.
- **Incidents at a glance.** Open incidents sit at the top with a live alarm, a way to link the
  deployment that caused them and a resolve button, above a 30-day summary by severity.
- **A guided first run.** A new account is walked through five steps: a goal, a project, an API
  key with the CI snippet, a live wait for the first deployment, and a small celebration.
- **What stands out.** Plain rules look for patterns behind the numbers (a weekday that fails
  more, changes that waited over a day failing more) and stay quiet when there are too few
  deployments to tell a pattern from luck.
- **A live DORA badge for your README.** Opt in per project and paste one line of Markdown; the
  badge shows the current level, never the numbers.
- **One step in any CI pipeline.** A per-project API key (stored only as a SHA-256 hash) and an
  idempotent ingest endpoint.
- **Shipped like a production service.** Deploys only after CI is green, a `/readyz` health check
  that pings the database, a non-root Docker image, structured logs with request ids, rate limits,
  and hashed assets cached for a year.

<details>
<summary><b>More screenshots</b></summary>

![The front page](docs/screenshots/landing.png)
![A dashboard: the finding, the DORA level ladder and the dial pinned beside the metrics](docs/screenshots/dashboard.png)
![All projects, each with its level, metrics and the one closest to the next level](docs/screenshots/projects.png)
![The dashboard's explore panel: lead time against the last window and the target](docs/screenshots/explore.png)
![The deployments list with one deployment's change story open](docs/screenshots/deployments.png)
![Incidents: open alarms and a 30-day summary by severity](docs/screenshots/incidents.png)
![The guided first run for a new account](docs/screenshots/first-run.png)
![The dashboard on a phone](docs/screenshots/mobile-dashboard.png)
![The sign-in screen](docs/screenshots/login.png)

</details>

## Contents

[The problem](#the-problem) · [Quick start](#quick-start) · [Tech stack](#tech-stack) ·
[Architecture](#architecture) · [API](#api) · [Deployment](#deployment) · [Testing](#testing) ·
[Decisions and trade-offs](#decisions-and-trade-offs) · [Known limitations](#known-limitations) ·
[Built with Code0](#built-with-code0) · [AI-assisted development](#ai-assisted-development)

## The problem

Small engineering teams want to know whether they are shipping faster and breaking less over
time. The standard yardstick is [DORA's delivery metrics](https://dora.dev/guides/dora-metrics/),
but teams usually only get them from paid analytics platforms or a spreadsheet nobody updates.
Bifrost is a small, self-hostable tracker: one step in CI records each deploy, incidents are
logged in two clicks, and the dashboard does the math and says what to improve next.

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

In production the server re-seeds the demo at start-up when its newest deployment is older than
`DEMO_REFRESH_HOURS` (default 12, `0` turns it off), so the live demo's last 30 days never empty
out.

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
└── docs/                      CODE0.md, API.md, TESTING.md, screenshots
```

## API

All JSON, versioned under `/api/v1`, with one error shape everywhere
(`{ error: { code, message, details, requestId } }`). The full reference, with every body, query
and response, is in **[docs/API.md](docs/API.md)**.

| Area            | Routes                                                               | Notes                                                                                     |
| --------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Health          | `GET /healthz`, `GET /readyz`                                        | Readiness pings MongoDB and answers 503 when it cannot                                    |
| Auth            | `POST /auth/register`, `/auth/login`, `/auth/logout`, `GET /auth/me` | JWT in an httpOnly, SameSite=Lax cookie; 20 attempts per IP per 15 minutes                |
| Projects        | CRUD on `/projects`, plus `GET /projects/overview`                   | Another user's project answers 404, not 403, so ids cannot be probed                      |
| API keys        | `GET`, `POST`, `DELETE /projects/:id/api-keys`                       | The key is shown once; only its SHA-256 hash is stored                                    |
| CI ingest       | `POST /ingest/deployments` with `Authorization: Bearer bfr_...`      | Idempotent on `externalId`: 201 first time, 200 with `Idempotent-Replayed: true` on retry |
| Deployments     | CRUD on `/projects/:id/deployments`, plus `/:id/story`               | Paged and filterable by environment, status and date range                                |
| Incidents       | CRUD on `/projects/:id/incidents`, plus `/summary`                   | Status is derived from `resolvedAt`, so the two can never disagree                        |
| DORA metrics    | `GET /projects/:id/metrics?days=30\|90&environment=...`              | This window and the one before, trend steps, daily series, insights and a deploy timeline |
| Badge, showcase | `GET /badges/:projectId/dora.svg`, `GET /showcase`                   | The only public routes: opt-in, rate limited and cached                                   |

### How the metrics are measured

| Metric                          | How Bifrost measures it                                                                                                                                                |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deployment frequency            | Deployments in the window, and per week.                                                                                                                               |
| Change lead time                | Median of commit to deploy, for successful deployments that sent `committedAt`.                                                                                        |
| Change fail rate                | Failed deployments / all deployments. A deployment failed if its status is `failed` or `rolled_back`, or an incident blames it.                                        |
| Failed deployment recovery time | Median time to recover: first incident start to last resolution, or without incidents, until the next healthy deployment. Unrecovered failures are counted, not timed. |
| Deployment rework rate          | Hotfix (unplanned) deployments / all deployments.                                                                                                                      |

Medians, not averages, so one very slow change does not hide what is typical, and a metric with
nothing to measure is `null`, not `0`. Each metric is rated against the DORA 2024 clusters
(`shared/src/doraLevels.js`); the overall level is the weakest rated metric. The level table is in
[docs/API.md](docs/API.md#dora-metrics).

### Report a deployment from CI

Add one step to any pipeline (here GitHub Actions, with the key in the `BIFROST_API_KEY` secret and
the app URL in the `BIFROST_URL` variable). The full step, with commit time and run link, is in
[docs/API.md](docs/API.md#reporting-deployments-from-ci), and Settings in the app generates it for
each project.

```bash
curl -fsS -X POST "$BIFROST_URL/api/v1/ingest/deployments" \
  -H "Authorization: Bearer $BIFROST_API_KEY" -H "Content-Type: application/json" \
  -d '{"externalId":"gh-'"$GITHUB_RUN_ID"'","environment":"production","status":"success","commitSha":"'"$GITHUB_SHA"'"}'
```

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
npm run build && npm run test:e2e   # Playwright against the real production build
```

481 unit and integration tests (88 in the shared package, 212 for the API and 181 for the client)
and 25 browser end-to-end tests.

**Browser tests in CI.** The **End-to-end tests in a real browser** job runs Playwright against the
production build and a MongoDB 8 service container, on desktop Chromium and a Pixel 7 screen, with
axe accessibility scans. The whole loop is covered: guided setup creates a project and key, a CI
report arrives with that key, the dashboard rates it, a retried report is stored once, and an
incident blamed on a deployment moves the fail rate. These tests caught a real bug: a project with
one deployment a month was rated Low while the dashboard said it was on the Medium line, because
the weekly rate was rounded to two decimals before rating (now Medium).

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

## Built with Code0

I used Frigga's [Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0) VS Code
extension for five real pieces of work, from reading the codebase to building and shipping the
login and the metrics dashboard. **[docs/CODE0.md](docs/CODE0.md)** records, for each one, what I
asked, what Code0 produced, what I checked and how, and what I corrected or rejected.

| #   | Task                                           | Code0 feature                          | Outcome                                                                                                            |
| --- | ---------------------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | Understand how a request moves through the API | Chat                                   | Correct walkthrough, three gaps filled. No code change.                                                            |
| 2   | Build sign-up and login                        | Chat, feature plan, Tasks              | Four plan corrections; Prettier fixes. [PR #19](https://github.com/RahulGarg-1929/bifrost/pull/19)                 |
| 3   | Understand the DORA metrics code               | Functions, Graph, Chat                 | Three edge cases found and documented. [PR #22](https://github.com/RahulGarg-1929/bifrost/pull/22)                 |
| 4   | Build the metrics dashboard                    | Chat, feature plan, Tasks, PR Reviewer | Two plan corrections; stray files removed; layout fix. [PR #25](https://github.com/RahulGarg-1929/bifrost/pull/25) |
| 5   | Polish login, commit and push                  | Git Tree, Chat                         | Shipped from Git Tree. [PR #26](https://github.com/RahulGarg-1929/bifrost/pull/26)                                 |

## AI-assisted development

I used two AI tools, and the history says which one wrote what: every commit Claude wrote carries a
`Co-Authored-By: Claude` trailer, and each change went through a pull request with CI.

**Code0 (Frigga):** I built the login and the metrics dashboard with Code0 and used it to study the
request flow and the metrics code (above). Claude drafted the wording of
[docs/CODE0.md](docs/CODE0.md) from notes taken during my sessions, and I reviewed it.

**Claude Code (Anthropic)** wrote:

- **The foundation:** the project scaffold (tooling, server core, client shell, Docker and CI), the
  whole API, and the deployment setup.
- **The other pages:** projects, deployments, incidents and settings, with the shared UI kit.
- **Polish:** the front page, performance levels, caching, the demo account guard and the README
  badge.
- **Four design passes**, each from my direction and picks:
  1. The "night bridge" theme and logo, the Low-to-Elite level rulers and the "What stands out"
     insights; then the sidebar, tooltips, toasts and skeletons, the projects overview, the
     dashboard's gauge, focus panel and trend lines, the deployments and incidents timelines, the
     settings layout and the split sign-in screen (which wraps the Code0-built form without
     changing it).
  2. A design critique pass: colour only where it means something, a compact row of metric cards,
     plain environment labels, denser tables, a quieter delete button and a badge in the app's
     colours.
  3. The Option 3 redesign, from real products I asked it to study: the aurora theme, a top bar,
     a dashboard that explains its numbers (finding headline, level ladder, explore panel),
     deployment change stories, incidents at a glance, the five-step first run, a denser projects
     list and the front page's bridge of real deployments, with motion that respects
     reduced-motion settings.
  4. The Ultraviolet pass, from screen recordings and images I collected: Claude mocked up scroll
     flows and colour schemes, and built the ones I picked: stacking project cards with a dial of
     their deployments, a dashboard dial pinned beside the metrics, the Ultraviolet colours, the
     glowing footer, glossy pills and pointer effects (all off under reduced motion), and the
     scroll-driven front page.
- **This README's layout,** the demo GIF and the social preview image.

**Edits to the Code0-built files.** For the redesigns Claude also touched the Code0-built dashboard
and login files, each time in its own commit and without changing their logic: colour class names
moved to theme tokens, one `days` prop, the line that places the insights panel, a wrapper that
keeps the chart's screen-reader table hidden, the classes of the 30/90-day switch and one `trend`
prop, class names in the critique pass (toolbar labels, metric card size and grid, chart gridlines
and bar spacing), a layout commit (`d820161`) that makes the dashboard a flex column, passes the
existing `previous` and new `timeline` values down and orders the chart card, and a layout-only
commit that wraps its sections in the dial layout. The metric cards are not clickable (that would
change Code0 logic), so the explore panel has its own metric tabs, and the Code0 sign-in form is
unchanged.

## License

[MIT](LICENSE) © Rahul Garg
