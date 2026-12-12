# AI development with Code0

This project uses [Code0](https://marketplace.visualstudio.com/items?itemName=frigga.code0), Frigga's
VS Code extension. I used it for five real pieces of work, from reading the codebase to building
and shipping two features. For each one this page records what I asked, what Code0 produced, what I
checked and how, and what I corrected or rejected.

I also used Claude Code (Anthropic) on this project, for the scaffold, the backend and some UI
pages (see [AI-assisted development](../README.md#ai-assisted-development)). Where a review of
Code0's output was done together with Claude, this page says so. Claude also drafted the wording
of this page from notes taken during my sessions, and I reviewed it.

## Setup

- **Extension version:** 2.3.2.
- **Settings:** Auto mode, agent Code-Zero, tool permission "asks first".
- **AI provider:** GitHub Copilot (model Default) for activities 1 and 2. From activity 3 on,
  Claude (Opus 5.5, effort xhigh), which Code0 runs through my own Claude Code install. I had
  installed Claude Code on the same PC in the meantime, so I switched Code0 to it for the rest
  of the work.
- **Tabs available:** Git Tree, Chat, Functions, Tasks and Graph.
- **Setup problems and how I fixed them:**
  - My first question failed with "GitHub Copilot CLI is not installed, or it is not on this
    machine's PATH". Code0 uses the Copilot SDK, so it needs the Copilot CLI installed and signed
    in: `npm install -g @github/copilot`, then `copilot` and `/login`. My Copilot access comes from
    the GitHub Student Developer Pack.
  - After switching the provider to Claude, Code0 said Claude Code was not on the PATH. It was
    installed, but VS Code had been started before the install. Restarting VS Code fixed it.
  - Functions and Graph showed "Nothing indexed for rahulgarg-1929/bifrost yet", because I had
    chosen "Not now" when Code0 asked to share its index. I used Chat for those questions instead.
  - On Windows, Git checked every file out with CRLF line endings, so Code0's own
    `npm run format:check` reported all 165 files. I added a `.gitattributes` with
    `* text=auto eol=lf` ([PR #24](https://github.com/RahulGarg-1929/bifrost/pull/24)) before
    letting Code0 run checks again.

## Summary

| #   | Task                                           | Code0 feature                          | What I verified                                                      | Outcome                                                                                                            |
| --- | ---------------------------------------------- | -------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| 1   | Understand how a request moves through the API | Chat                                   | Each step against `server.js`, `app.js` and `vite.config.js`         | Correct walkthrough, three gaps filled. No code change.                                                            |
| 2   | Build sign-up and login                        | Chat, feature plan, Tasks              | The plan, the browser flow, lint and Prettier                        | Four plan corrections; Prettier fixes. [PR #19](https://github.com/RahulGarg-1929/bifrost/pull/19)                 |
| 3   | Understand the DORA metrics code               | Functions, Graph, Chat                 | Every formula and cited line against `dora.js`                       | Three edge cases found and documented. [PR #22](https://github.com/RahulGarg-1929/bifrost/pull/22)                 |
| 4   | Build the metrics dashboard                    | Chat, feature plan, Tasks, PR Reviewer | The plan, the reviewer's diff, the numbers against the API           | Two plan corrections; stray files removed; layout fix. [PR #25](https://github.com/RahulGarg-1929/bifrost/pull/25) |
| 5   | Polish login, commit and push                  | Git Tree, Chat                         | The diff, the tests, a check that the logout test still catches bugs | Shipped from Git Tree. [PR #26](https://github.com/RahulGarg-1929/bifrost/pull/26)                                 |

## Activities

All times are IST on Saturday 12 December 2026.

### 1. Understand how a request moves through the API

- **When:** about 03:24.
- **Feature:** Chat (provider Copilot).
- **Goal:** before reviewing any feature code, understand the path of a request from entry to
  response, so I could explain the architecture in my own words.
- **Prompt:** "How does a request travel through this Express app, from entry to response?"
- **What Code0 did:** it reported that the repository was not indexed, so it searched the files
  instead and opened 13 of them (18 tool calls, 1 m 14 s). It answered with six steps: startup
  (environment check, MongoDB connection, then listen), the Vite proxy in development, the
  middleware order in `app.js`, route matching, the 404 and production client fallback, and the
  central error handler.
  ![Code0's request flow answer](code0/01-request-flow.png)
- **What I verified:** I checked each step against `server/src/server.js`, `server/src/app.js` and
  `client/vite.config.js`. All six were correct, including the middleware order.
- **What I added:**
  - Only GET requests fall back to `index.html` in production. Code0 said "remaining requests",
    but a POST to an unknown path gets the JSON 404.
  - `/healthz` is left out of the request log, and log lines hold only the request id, method and
    URL, never cookies or API keys.
  - Every error response carries the `requestId`, which links a user's error report to its log
    line.
- **Outcome:** a correct model of the request life cycle before I reviewed the feature code.
  The main takeaway: every request passes the same chain in `app.js`, and every error ends in one
  error handler, so a feature module only has to throw an `AppError` and never formats an error
  response itself.

### 2. Build sign-up and login

- **When:** about 04:13 to 04:49.
- **Feature:** Chat, then Code0's feature-plan flow and the Tasks tab (provider Copilot).
- **Goal:** login and register pages, protected routes, my name and Log out in the header, with
  tests, built on the shared UI components.
- **Code0's plan:** auth hooks in `client/src/api/auth.js`, forms from the UI kit with server field
  errors, every route except login and register protected, and MSW tests. Its only allowed
  commands were the client tests and build.
- **What I corrected in the plan** (reviewed together with Claude):
  1. Keep and protect the real `/projects` pages. The plan showed home page content there,
     because it was written before the projects page was merged.
  2. Clear the whole TanStack Query cache on log out, so the next person on the same browser never
     sees the previous user's data.
  3. Show a loading state while `/me` is pending, so a signed-in user never sees the login page
     flash before being redirected.
  4. After login, go back to the page that was first asked for, else `/projects`.

  Code0 revised the plan with all four and added a test for each.

  Why each one matters: (1) the plan would have replaced a working page; (2) the query cache
  lives in the browser tab, so without clearing it the next person to sign in could briefly see
  the previous user's projects; (3) `/me` takes a moment to answer, and redirecting before it does
  would bounce signed-in users to the login page on every reload; (4) a user who opened a deep
  link, signed in, and landed somewhere else would have to find the page again.

- **Implementation:** 9 m 44 s, 53 tool calls. Its first test run failed because Windows
  PowerShell 5.1 does not accept `&&`; Code0 ran the same allowed command through `cmd` instead.
  It then went through about seven edit-and-test rounds until all 43 tests and the build passed.
- **What I verified:** in the browser, `/projects` sent me to login when signed out, the demo
  login landed on `/projects` with my name, and Log out returned to login. Then the review:
  ESLint was clean and the tests passed, but **Prettier failed on 3 files**, so CI would have
  failed. Code0 had never run the format check because it was not on its allowed list.
- **What I changed:** a Prettier-only commit before merging. Lesson for the next plan: allow
  `npm run lint` and `npm run format:check` too. I also noted two follow-ups (schema validation
  in the forms, redirecting signed-in users away from `/login`), which became activity 5.
- **Outcome:** [PR #19](https://github.com/RahulGarg-1929/bifrost/pull/19).
  How it works: `useMe` is a TanStack Query hook for `GET /api/v1/auth/me`, so the session is
  just cached server data. The protected layout shows "Checking your session..." while it is
  pending; on a 401 it redirects to `/login` with `state.from` set to the current location, and
  the login page sends you back there after signing in. Log out calls `queryClient.clear()`,
  which drops every cached query, not just `/me`, so nothing from the old session survives.

### 3. Understand the DORA metrics code

- **When:** about 09:38 to 09:50.
- **Feature:** Functions and Graph tabs, then Chat (provider Claude, Opus 5.5, effort xhigh).
- **Goal:** understand exactly how the five metrics are computed before building a dashboard on
  them.
- **Functions and Graph:** both showed "Nothing indexed" because I had not shared the index, so I
  moved to Chat.
- **Prompt:** explain the five metrics in `dora.js` and `metrics.service.js` (formula, what
  counts, value with no data) with line numbers, without changing files, and answer five
  questions: when a deployment counts as failed, how recovery time is measured with and without
  incidents, why deployments are loaded from before the window, why medians and null, and whether
  days are UTC or local for a user in India.
- **What Code0 answered:** a walkthrough of `getProjectMetrics`, a table of the five metrics and
  answers to all five questions, citing file and line throughout. No files changed.
  ![Code0's metrics table](code0/03c-answer.png)
- **What I verified** (together with Claude): every formula, the failure rule
  (`status !== 'success' || incidents.length > 0`), both recovery rules, the null handling and the
  cited line numbers matched the code.
- **What it surfaced:** three behaviours we had not written down:
  1. A successful deployment that an incident later blames counts in both lead time and fail
     rate.
  2. The previous window is recalculated on every request, so its figures can still change.
  3. Daily bars are UTC days, so for a viewer in India each bar runs 05:30 to 05:30 IST.

  All three are intended or acceptable, so I documented them under Known limitations in the
  README ([PR #22](https://github.com/RahulGarg-1929/bifrost/pull/22)). The third one shaped a
  correction in activity 4. The first two follow from definitions: lead time measures how fast
  changes ship, fail rate measures whether they hold up, so one deployment can count in both; and
  recovery time depends on later deployments and incidents, so an old window can still move.

### 4. Build the metrics dashboard

- **When:** about 09:55 to 10:31, on branch `feat/dashboard`.
- **Feature:** Chat, feature plan, Tasks ("Run all") and the PR Reviewer agent (provider Claude).
- **Before the run:** two repo fixes so Code0's own checks would mean something on my PC: `.code0`
  in `.prettierignore` ([PR #23](https://github.com/RahulGarg-1929/bifrost/pull/23)), because
  Code0 keeps its task records in the repo, and the line-ending fix
  ([PR #24](https://github.com/RahulGarg-1929/bifrost/pull/24)). The allowed commands now included
  lint and format check, from the activity 2 lesson.
- **Code0's plan** (3 m 33 s, no code changed): a metrics query hook keyed under the project so
  the existing refresh button also refreshes it, pure helpers for formatting and comparing
  metrics, a card component, a Tailwind bar chart with a hidden table for screen readers, the
  page with a 30/90-day toggle and environment select kept in the URL, loading, error and empty
  states, and tests. Five tasks.
- **What I corrected in the plan** (reviewed together with Claude):
  1. The plan formatted a negative lead-time change with `formatDuration`, which clamps negatives
     to 0, so a faster lead time would have shown "0s" instead of "−1h 20m". Fix: format the
     absolute change and add the sign, with a test for a 4800 s drop.
  2. The chart uses UTC days without saying so (found in activity 3). Fix: a visible "Days are in
     UTC." note and the same in the hidden table's caption, with a test.

  Code0 revised the plan with both, and I approved it in the Tasks tab. What we checked in the
  plan: that the hook's query key sits under the project (so refresh works), how each delta is
  formatted and signed, what happens with no data, and whether the URL keeps only non-default
  filters.

- **Implementation** (7 m 52 s, 34 tool calls): the five tasks in order, with lint and format
  check after each. Prettier flagged two files; because Code0 may only run the check, not
  `--write`, it fixed the layout by hand. 96 tests, lint, format check and build passed.
- **What I verified:** in the browser, against the API's numbers for the demo data. For 30 days
  in production the cards show 69 deployments (16.1 per week, +1.6), lead time 7h 19m, fail rate
  7.3% (5 of 69), recovery 53m and rework 5.8% (4 of 69), all matching the API response. Staging
  shows Worse badges where its fail rate and recovery went up.
  ![Dashboard, 30 days, production](code0/04a-dashboard-30d-production.png)
- **Code0's PR Reviewer** found real problems and fixed them, uncommitted:
  - A badge could disagree with the number on screen: a 30 s change in a lead time shown as
    "3h 20m" still got a Better or Worse badge. Badges and deltas are now worked out from the
    values as displayed.
  - `?environment=Staging` in the URL was not matched, because environment names are stored
    lowercase.
  - New tests for the URL, the default environment and rounding edges (103 tests).

  It also reported that the branch was not ready: Code0's task commits had swept in three
  untracked files from other work (two screenshots and another task's record), and its allowed
  commands did not let it remove them.

- **What I changed:** kept all the reviewer's fixes (re-checked: 103 tests pass), removed the three
  stray files with a new commit (`git rm --cached`, no history rewritten), and asked Code0 for one
  layout fix: five cards in a three-column grid left an empty slot. It moved to a six-column grid
  with three cards on top and two wider ones below.
  ![Dashboard after the grid fix](code0/04d-dashboard-grid-fix.png)
- **Outcome:** [PR #25](https://github.com/RahulGarg-1929/bifrost/pull/25), CI green.
  In the reviewer's diff we checked that the badge now uses the rounded values shown on the card,
  that environment names really are stored lowercase (`shared/src/schemas/project.js`), and that
  the new tests pass on my PC.

### 5. Polish login, and commit and push from Git Tree

- **When:** about 10:32 to 10:51.
- **Feature:** Git Tree, then Chat (provider Claude).
- **Goal:** the two login follow-ups from activity 2, with the whole branch, commit and push done
  inside Code0.
- **Branch:** in Git Tree I refreshed (its list was stale), created `feat/login-polish` from main
  with the Branch button and switched to it.
- **Prompt:** no plan and no commit. (1) Validate login and register with the shared
  `loginSchema` and `registerSchema` before sending, like the other forms, and send the parsed
  (trimmed, lowercased) values. (2) Send signed-in users who open `/login` or `/register` to
  `/projects`, without a spinner flash for signed-out visitors. Tests in `App.test.jsx`, using the
  four allowed commands. I approved each permission pop-up (reads, edits to the two files, the
  checks).
- **What Code0 did** (7 m 8 s, 24 tool calls): schema checks on both forms, `noValidate` so the
  schema messages show instead of the browser's, and a redirect when `/me` has a user, but only
  if the page has not sent its own login yet. Otherwise a successful login would fill the `/me`
  cache and skip the return to the page first asked for. New tests for both, 107 in total; lint,
  format check and build passed. It said itself that Back after the redirect is not tested.
- **What I verified** (together with Claude): the diff of both files, no stray files, the four
  checks again, and that the logout test still fails if `queryClient.clear()` is removed.
  In Git Tree I looked at the two changed files before staging them, to make sure nothing else
  had been touched.
- **Commit and push:** I staged the two files in Git Tree (Commit stays disabled until something
  is staged) and committed `a16534b`; Git Tree added a `Co-authored-by: Code-Zero` trailer. I
  pushed with Git Tree's Push button, which used VS Code's GitHub sign-in.
- **Outcome:** [PR #26](https://github.com/RahulGarg-1929/bifrost/pull/26), CI green.

## What I learned about working with Code0

- **Review the plan, not just the code.** Every correction that mattered (four in activity 2, two
  in activity 4) was cheaper to make in the plan than it would have been in the code.
- **Give it the same checks as CI.** In activity 2 Code0 could only run the tests and build, so it
  shipped Prettier failures. With lint and format check allowed, activity 4 came out clean.
- **Check what a task commit includes.** The Tasks flow commits each task itself and picks up any
  untracked file, so check `git status` before "Run all" and read each commit's file list.
- **The PR Reviewer agent is worth running.** It found a real display bug (badges disagreeing with
  the numbers) and an unmatched URL value that the tests had missed.
- **Index sharing unlocks Functions and Graph.** Without it Code0 still works through file search,
  but those two tabs stay empty.
