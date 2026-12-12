import { DEMO_ACCOUNT, DORA_LEVEL_LABELS } from '@bifrost/shared';
import { Link, Navigate, useNavigate } from 'react-router';
import { useLogin, useMe } from '../../api/auth.js';
import { ApiStatus } from '../../components/ApiStatus.jsx';
import { BrandMark } from '../../components/BrandMark.jsx';
import { BridgeHero } from './BridgeHero.jsx';
import { Alert, Button } from '../../components/ui/index.js';
import {
  LEVEL_SUMMARIES,
  METRIC_GROUPS,
  PIPELINE_STEP,
  PROOF_POINTS,
  REPO_URL,
  STEPS,
} from './content.js';

// Low to Elite, left to right: the same order and colours as the brand mark.
const SCALE = [
  { level: 'low', swatch: 'bg-level-low' },
  { level: 'medium', swatch: 'bg-level-medium' },
  { level: 'high', swatch: 'bg-level-high' },
  { level: 'elite', swatch: 'bg-level-elite' },
];

/**
 * The public front page: what Bifrost does, how it plugs into CI, and a one-click way into
 * the demo account. Signed-in visitors go straight to their projects. While /me is still
 * loading the page shows as usual, so a signed-out visitor never waits on that request.
 */
export function HomePage() {
  const me = useMe();
  const login = useLogin();
  const navigate = useNavigate();

  // Once this page has started its own demo login, its onSuccess decides where to go.
  if (me.data && login.isIdle) return <Navigate to="/projects" replace />;

  // The demo account's data is generated and public (it is in the README).
  function exploreDemo() {
    login.mutate(
      { email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password },
      { onSuccess: () => navigate('/projects') },
    );
  }

  return (
    <div className="min-h-screen overflow-x-clip">
      <title>Bifrost: DORA metrics from your CI pipeline</title>

      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2.5 font-display font-bold tracking-tight">
          <BrandMark className="h-7 w-7" />
          Bifrost
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 text-sm sm:gap-2">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="hidden rounded-md px-3 py-1.5 text-fg-muted hover:text-fg sm:block"
          >
            GitHub
          </a>
          <Link to="/login" className="rounded-md px-3 py-1.5 text-fg-muted hover:text-fg">
            Log in
          </Link>
          <Link
            to="/register"
            className="rounded-md bg-primary px-3 py-1.5 font-medium text-canvas hover:bg-primary-hover"
          >
            Sign up
          </Link>
        </nav>
      </header>

      <main id="main">
        {/* Hero: the promise, the way in, and the bridge drawn from the demo's real data. */}
        <section className="relative mx-auto max-w-6xl px-4 pt-14 pb-12 text-center lg:pt-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 left-1/2 -z-10 h-[30rem] w-screen -translate-x-1/2 bg-aurora opacity-80"
          />
          <p className="mx-auto mb-5 flex w-fit items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1 text-xs text-fg-secondary">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-level-high" />
            Live demo · two projects · 180 days of history
          </p>
          <h1 className="mx-auto max-w-4xl text-[2.6rem] leading-[1.02] font-extrabold text-balance sm:text-[4.2rem]">
            Every deploy{' '}
            <span className="bg-gradient-to-r from-level-elite to-level-high bg-clip-text text-transparent">
              crosses
            </span>{' '}
            <span className="bg-gradient-to-r from-level-high via-level-medium to-level-low bg-clip-text text-transparent">
              the bridge.
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-pretty text-fg-muted">
            Bifrost turns the deployments your CI already makes into the five DORA metrics, rates
            them Elite to Low against the industry benchmarks, and tells you the one to fix next.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              onClick={exploreDemo}
              isLoading={login.isPending}
              className="h-11 rounded-full px-6"
            >
              Explore the live demo
            </Button>
            <Link
              to="/register"
              className="flex h-11 items-center rounded-full border border-line-strong px-6 text-sm font-medium text-fg-secondary hover:bg-muted hover:text-fg"
            >
              Create an account
            </Link>
          </div>
          <p className="mt-3 text-sm text-fg-subtle">No sign-up needed for the demo.</p>
          {login.error && (
            <Alert
              tone="error"
              title="Could not open the demo"
              className="mx-auto mt-4 max-w-md text-left"
            >
              {login.error.message}
            </Alert>
          )}
          <div className="mt-12 text-left">
            <BridgeHero />
          </div>
        </section>

        {/* The one CI step it takes. */}
        <section aria-labelledby="step-heading" className="mx-auto max-w-6xl px-4 pb-16">
          <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.3fr]">
            <div>
              <h2 id="step-heading" className="text-2xl font-bold">
                One step in your pipeline
              </h2>
              <p className="mt-3 text-fg-muted">
                Add it at the end of the job that deploys. Each run reports one deployment, with its
                commit time, so lead time is measured for you. A retried run never counts twice.
              </p>
            </div>
            <figure className="overflow-hidden rounded-2xl border border-line bg-code">
              <figcaption className="flex items-center justify-between border-b border-line px-4 py-2.5 font-mono text-xs text-fg-subtle">
                <span>.github/workflows/deploy.yml</span>
              </figcaption>
              <pre
                aria-label="The pipeline step"
                tabIndex={0}
                className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-fg-secondary sm:text-[13px]"
              >
                <code>{PIPELINE_STEP}</code>
              </pre>
            </figure>
          </div>
        </section>

        {/* A real screenshot of the demo dashboard. Width and height stop the layout jumping
            while it loads; lazy loading keeps it off the critical path on phones. */}
        <div className="mx-auto max-w-6xl px-4">
          <figure className="overflow-hidden rounded-xl border border-line-strong shadow-raised">
            <img
              src="/dashboard-preview.webp"
              width="1600"
              height="1000"
              loading="lazy"
              decoding="async"
              alt="The Storefront Web dashboard in the demo: a Medium DORA level on the Low-to-Elite ladder, the headline finding, the five metric cards, and the explore panel for change fail rate."
              className="h-auto w-full"
            />
          </figure>
        </div>

        <section aria-labelledby="scale-heading" className="mx-auto max-w-6xl px-4 pt-20">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
            <div>
              <h2 id="scale-heading" className="text-2xl font-bold">
                Rated on the bridge from Low to Elite
              </h2>
              <p className="mt-3 text-fg-muted">
                Each metric is placed against the cut-offs in the 2024 DORA report. Your overall
                level is your weakest metric, because delivery is only as fast and as safe as its
                slowest part. The four colours of the scale are the rainbow&apos;s own order, and
                the bridge in the logo.
              </p>
            </div>
            <ol aria-label="DORA levels, lowest first" className="grid gap-px sm:grid-cols-4">
              {SCALE.map(({ level, swatch }) => (
                <li key={level} className="flex flex-col">
                  <span aria-hidden="true" className={`h-1.5 ${swatch}`} />
                  <span className="mt-3 font-semibold">{DORA_LEVEL_LABELS[level]}</span>
                  <span className="mt-1 pr-4 text-sm text-fg-muted">{LEVEL_SUMMARIES[level]}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="how-heading" className="mx-auto max-w-6xl px-4 pt-20">
          <h2 id="how-heading" className="text-2xl font-bold">
            How it works
          </h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="border-t border-line-strong pt-4">
                <h3 className="font-semibold">
                  <span className="mr-2 font-mono text-sm text-fg-subtle">{index + 1}</span>
                  {step.title}
                </h3>
                <p className="mt-2 text-sm text-fg-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="metrics-heading" className="mx-auto max-w-6xl px-4 pt-20">
          <h2 id="metrics-heading" className="text-2xl font-bold">
            The five DORA metrics
          </h2>
          <p className="mt-3 max-w-2xl text-fg-muted">
            DORA&apos;s research found that speed and stability go together. Three metrics measure
            throughput, two measure instability, and Bifrost tracks all five.
          </p>
          <div className="mt-8 grid gap-10 md:grid-cols-[3fr_2fr]">
            {METRIC_GROUPS.map((group) => (
              <div key={group.name}>
                <h3 className="text-sm font-medium text-fg-subtle">{group.name}</h3>
                <dl className="mt-3 divide-y divide-line border-y border-line">
                  {group.metrics.map((metric) => (
                    <div key={metric.name} className="grid gap-1 py-3 sm:grid-cols-[14rem_1fr]">
                      <dt className="font-medium">{metric.name}</dt>
                      <dd className="text-sm text-fg-muted sm:pt-0.5">{metric.body}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="proof-heading" className="mx-auto max-w-6xl px-4 py-20">
          <h2 id="proof-heading" className="text-2xl font-bold">
            Built like production software
          </h2>
          <ul className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {PROOF_POINTS.map((point) => (
              <li key={point.title} className="border-t border-line-strong pt-4">
                <h3 className="font-semibold">{point.title}</h3>
                <p className="mt-2 text-sm text-fg-muted">{point.body}</p>
              </li>
            ))}
          </ul>
          <div className="mt-16 flex flex-col items-start gap-4 rounded-lg border border-line bg-surface p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-lg font-semibold">Look around with real-looking data.</p>
              <p className="mt-1 text-sm text-fg-muted">
                The demo account is shared, so deleting and renaming are switched off there.
              </p>
            </div>
            <Button onClick={exploreDemo} isLoading={login.isPending} className="h-10 px-5">
              Open the demo
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-fg-subtle">
          <ApiStatus />
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-fg">
            Source on GitHub (MIT)
          </a>
        </div>
      </footer>
    </div>
  );
}
