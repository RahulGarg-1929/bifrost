// The words on the front page, kept apart from its layout so they are easy to read and edit.

export const REPO_URL = 'https://github.com/RahulGarg-1929/bifrost';

// A shortened version of the step the Settings page generates for a real project.
export const PIPELINE_STEP = [
  '- name: Report deployment to Bifrost',
  '  if: ${{ !cancelled() }}',
  '  run: |',
  '    curl -fsS "$BIFROST_URL/api/v1/ingest/deployments" \\',
  '      -H "Authorization: Bearer $BIFROST_API_KEY" \\',
  '      -H "Content-Type: application/json" \\',
  '      -d \'{ "externalId": "gh-${{ github.run_id }}",',
  '            "environment": "production",',
  '            "status": "${{ job.status }}",',
  '            "commitSha": "${{ github.sha }}" }\'',
].join('\n');

export const STEPS = [
  {
    title: 'Create a project and an API key',
    body: 'One project per application, with the environments you deploy to. Keys are scoped to one project and stored only as a hash.',
  },
  {
    title: 'Add one step to your pipeline',
    body: 'Your CI posts each deployment to the ingest API. Every report carries an external id, so a re-run job never counts twice.',
  },
  {
    title: 'Read the dashboard',
    body: 'The five metrics for any window and environment, compared with the window before, rated Elite to Low, with the weakest metric called out.',
  },
];

// Grouped the way the 2024 DORA report groups them.
export const METRIC_GROUPS = [
  {
    name: 'Throughput',
    metrics: [
      { name: 'Deployment frequency', body: 'How often you ship to an environment.' },
      { name: 'Change lead time', body: 'How long a commit takes to reach production.' },
      {
        name: 'Failed deployment recovery time',
        body: 'How fast service is back after a failed deployment.',
      },
    ],
  },
  {
    name: 'Instability',
    metrics: [
      {
        name: 'Change fail rate',
        body: 'The share of deployments that fail or cause an incident.',
      },
      {
        name: 'Deployment rework rate',
        body: 'The share of deployments that were unplanned hotfixes.',
      },
    ],
  },
];

// What each level means, in one line, for the scale on the front page.
export const LEVEL_SUMMARIES = {
  elite:
    'Deploys daily, ships a change in under a day, fails 5% or less, recovers within the hour.',
  high: 'Deploys weekly, ships within a week, fails 10% or less, recovers within a day.',
  medium: 'Deploys monthly, ships within a month, fails 20% or less, recovers within a week.',
  low: 'Slower or less stable than that on at least one metric.',
};

export const PROOF_POINTS = [
  {
    title: 'It measures itself',
    body: 'Every merge to main is deployed, then reported to this very instance by GitHub Actions, so Bifrost tracks its own delivery.',
  },
  {
    title: 'Gated by CI',
    body: 'Lint, 400 tests against a real in-memory MongoDB, and a Docker smoke test must pass before anything goes live.',
  },
  {
    title: 'One container',
    body: 'Express serves the API and the React build from one Docker image, with separate liveness and readiness checks.',
  },
  {
    title: 'Validated end to end',
    body: 'One set of Zod schemas checks input in the browser and again on the server, so both give the same messages.',
  },
];

// The pinned paragraph that lights up word by word. `chart` marks where a tiny chart sits.
export const MANIFESTO = [
  'Speed means nothing if',
  { chart: 'failures' },
  'one in {n} deploys breaks. Bifrost puts every change',
  { chart: 'ticks' },
  'on one',
  { em: 'bridge,' },
  'from commit to production, and names the',
  { em: 'one metric' },
  'holding your team back.',
];

export const FAQ = [
  {
    q: 'What counts as a failed deployment?',
    a: 'One that failed or was rolled back, or one an incident was linked to afterwards. That is the rule the 2024 DORA report uses.',
  },
  {
    q: 'Do I need to change my pipeline?',
    a: 'Add one step at the end of the job that deploys. It posts the commit, environment and status with a project key.',
  },
  {
    q: 'Where do the levels come from?',
    a: 'The Elite, High, Medium and Low cut-offs in the 2024 DORA report. Your overall level is your weakest metric.',
  },
  {
    q: 'Can I try it without signing up?',
    a: 'Yes. The demo account has two projects with 180 days of history. Deleting and renaming are switched off there.',
  },
];
