import { DEMO_ACCOUNT } from '@bifrost/shared';
import { Link, Navigate, useNavigate } from 'react-router';
import { useLogin, useMe } from '../../api/auth.js';
import { ApiStatus } from '../../components/ApiStatus.jsx';
import { Alert, Button } from '../../components/ui/index.js';
import { REPO_URL, METRICS, STEPS, PROOF_POINTS, PIPELINE_STEP } from './content.js';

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

  const demoButton = (
    <Button onClick={exploreDemo} isLoading={login.isPending} className="px-5 py-2.5">
      Explore the live demo
    </Button>
  );

  return (
    <div className="min-h-screen bg-white">
      <title>Bifrost: DORA metrics from your CI pipeline</title>

      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link to="/" className="flex items-center gap-2 font-semibold">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          Bifrost
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 text-sm sm:gap-3">
          <a
            href={REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="hidden rounded-lg px-3 py-1.5 text-slate-600 hover:text-slate-900 sm:block"
          >
            GitHub
          </a>
          <Link
            to="/login"
            className="rounded-lg px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
          >
            Log in
          </Link>
          <Link
            to="/register"
            className="rounded-lg bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-700"
          >
            Sign up
          </Link>
        </nav>
      </header>

      <main id="main">
        {/* Hero: the promise on the left, what the integration looks like on the right. */}
        <section className="bg-gradient-to-b from-indigo-50/70 to-white">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 lg:grid-cols-2 lg:pt-24 lg:pb-16">
            <div>
              <p className="text-sm font-semibold tracking-wide text-indigo-600 uppercase">
                DORA metrics, straight from CI
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight text-balance text-slate-900 sm:text-5xl">
                See how fast and how safely your team ships.
              </h1>
              <p className="mt-5 text-lg text-pretty text-slate-600">
                Bifrost turns the deployments your pipeline already makes into the five DORA
                metrics, rates them Elite to Low against the industry benchmarks, and points at the
                one to improve next.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                {demoButton}
                <Link
                  to="/register"
                  className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Create an account
                </Link>
              </div>
              <p className="mt-3 text-sm text-slate-500">
                No sign-up needed: the demo has two projects with 180 days of history.
              </p>
              {login.error && (
                <Alert tone="error" title="Could not open the demo" className="mt-4">
                  {login.error.message}
                </Alert>
              )}
            </div>

            <figure className="overflow-hidden rounded-xl bg-slate-900 shadow-xl ring-1 ring-slate-900/10">
              <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-white/20" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/20" aria-hidden="true" />
                <span className="h-2.5 w-2.5 rounded-full bg-white/20" aria-hidden="true" />
                <figcaption className="ml-2 font-mono text-xs text-slate-400">
                  .github/workflows/deploy.yml
                </figcaption>
              </div>
              <pre className="overflow-x-auto p-4 text-xs leading-relaxed text-slate-200 sm:text-sm">
                <code>{PIPELINE_STEP}</code>
              </pre>
            </figure>
          </div>
        </section>

        {/* A real screenshot of the demo dashboard. Width and height stop the layout jumping
            while it loads; lazy loading keeps it off the critical path on phones. */}
        <div className="mx-auto max-w-6xl px-4">
          <figure className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl shadow-indigo-900/10">
            <img
              src="/dashboard-preview.webp"
              width="1600"
              height="1169"
              loading="lazy"
              decoding="async"
              alt="The Checkout API dashboard in the demo: a Medium DORA level set by a 10.5% change fail rate, with the five metric cards below."
              className="h-auto w-full"
            />
          </figure>
        </div>

        <section aria-labelledby="how-heading" className="mx-auto max-w-6xl px-4 py-16">
          <h2 id="how-heading" className="text-2xl font-semibold tracking-tight">
            How it works
          </h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="rounded-xl border border-slate-200 p-6">
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white"
                >
                  {index + 1}
                </span>
                <h3 className="mt-4 font-semibold">{step.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{step.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="metrics-heading" className="bg-slate-50">
          <div className="mx-auto max-w-6xl px-4 py-16">
            <h2 id="metrics-heading" className="text-2xl font-semibold tracking-tight">
              The five DORA metrics
            </h2>
            <p className="mt-2 max-w-2xl text-slate-600">
              DORA&apos;s research found that speed and stability go together. Three metrics measure
              throughput, two measure stability, and Bifrost tracks all five.
            </p>
            <dl className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {METRICS.map((metric) => (
                <div key={metric.name} className="rounded-xl border border-slate-200 bg-white p-5">
                  <dt>
                    <span className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                      {metric.kind}
                    </span>
                    <span className="mt-1 block font-semibold text-slate-900">{metric.name}</span>
                  </dt>
                  <dd className="mt-2 text-sm text-slate-600">{metric.body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section aria-labelledby="proof-heading" className="mx-auto max-w-6xl px-4 py-16">
          <h2 id="proof-heading" className="text-2xl font-semibold tracking-tight">
            Built like production software
          </h2>
          <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PROOF_POINTS.map((point) => (
              <li key={point.title}>
                <h3 className="font-semibold">{point.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{point.body}</p>
              </li>
            ))}
          </ul>
          <div className="mt-12 flex flex-col items-start gap-4 rounded-xl bg-indigo-600 p-8 text-white sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-lg font-semibold">Look around with real-looking data.</p>
              <p className="mt-1 text-sm text-indigo-100">
                The demo account is shared, so deleting and renaming are switched off there.
              </p>
            </div>
            <Button
              variant="secondary"
              onClick={exploreDemo}
              isLoading={login.isPending}
              className="px-5 py-2.5"
            >
              Open the demo
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-sm text-slate-500">
          <ApiStatus />
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="hover:text-slate-900">
            Source on GitHub (MIT)
          </a>
        </div>
      </footer>
    </div>
  );
}
