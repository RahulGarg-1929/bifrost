// Two demo projects with different stories, so the dashboard has something to compare:
// Checkout API is a team getting much better; Storefront Web is steady and slipping a little.
// "old" values apply at the start of the history and "new" values today, with a smooth
// change in between.
export const DEMO_PROJECTS = [
  {
    seed: 1929,
    firstRunId: 9100000,
    project: {
      name: 'Checkout API',
      description: 'Cart, payment and order confirmation service.',
      repoUrl: 'https://github.com/acme/checkout-api',
      environments: ['staging', 'production'],
      publicBadge: true,
    },
    deploysPerWeekday: { old: 0.8, new: 2.6 },
    deploysPerWeekendDay: 0.15,
    leadTimeHours: { old: 40, new: 5 },
    failureRate: { old: 0.3, new: 0.08 },
    // Big, stale changes are what used to break; shipping smaller is what made it better.
    staleChangeRisk: 2.5,
    recoveryMinutes: { old: 160, new: 35 },
    incidentTitles: [
      'Elevated 5xx on /checkout',
      'Payment provider timeouts',
      'Order confirmation emails delayed',
      'Cart totals wrong after discount',
      'Spike in p99 latency on /orders',
    ],
  },
  {
    seed: 2026,
    firstRunId: 7300000,
    project: {
      name: 'Storefront Web',
      description: 'Customer-facing web shop.',
      repoUrl: 'https://github.com/acme/storefront-web',
      environments: ['preview', 'staging', 'production'],
      publicBadge: true,
    },
    deploysPerWeekday: { old: 2.2, new: 2.0 },
    deploysPerWeekendDay: 0.1,
    leadTimeHours: { old: 10, new: 13 },
    failureRate: { old: 0.11, new: 0.15 },
    // End-of-week releases go wrong more often.
    fridayRisk: 4.5,
    recoveryMinutes: { old: 55, new: 75 },
    incidentTitles: [
      'Product images not loading',
      'Login loop for some users',
      'Search returns no results',
      'Broken layout on Safari',
    ],
    // An outage happening right now, not blamed on any deployment (yet).
    openIncident: {
      title: 'Elevated latency on /search',
      severity: 'sev3',
      startedHoursAgo: 3,
    },
  },
];
