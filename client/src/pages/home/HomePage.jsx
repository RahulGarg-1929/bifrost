import { SiteFooter } from '../../components/SiteFooter.jsx';
import { DEMO_ACCOUNT, DORA_LEVEL_LABELS } from '@bifrost/shared';
import { Link, Navigate, useNavigate } from 'react-router';
import { useLogin, useMe } from '../../api/auth.js';
import { BrandMark } from '../../components/BrandMark.jsx';
import { useRef } from 'react';
import { useShowcase } from '../../api/showcase.js';
import { useScrollVar } from '../../lib/useScrollVar.js';
import {
  Em,
  Faq,
  HeroDial,
  HowItWorks,
  Kicker,
  LiveFeed,
  Manifesto,
  MetricStory,
  StatCards,
} from './sections.jsx';
import { Alert, Button } from '../../components/ui/index.js';
import { LEVEL_SUMMARIES, PROOF_POINTS, REPO_URL } from './content.js';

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
  const showcase = useShowcase().data;
  const heroRef = useRef(null);
  useScrollVar(heroRef, { mode: 'pass' });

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

      <header className="fixed inset-x-0 top-0 z-40 border-b border-line/40 bg-canvas/60 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 font-display font-bold tracking-tight">
            <BrandMark className="h-7 w-7" />
            Bifrost
          </Link>
          <nav aria-label="Main" className="flex items-center gap-1 text-sm sm:gap-2">
            <a
              href="#how-heading"
              className="hidden rounded-md px-3 py-1.5 text-fg-muted hover:text-fg md:block"
            >
              How it works
            </a>
            <a
              href="#metrics-heading"
              className="hidden rounded-md px-3 py-1.5 text-fg-muted hover:text-fg md:block"
            >
              Metrics
            </a>
            <a
              href={REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="hidden rounded-md px-3 py-1.5 text-fg-muted hover:text-fg sm:block"
            >
              GitHub
            </a>
            <Link to="/login" className="rounded-full px-3 py-1.5 text-fg-muted hover:text-fg">
              Log in
            </Link>
            <Link
              to="/register"
              className="rounded-full bg-primary px-4 py-1.5 font-medium text-canvas hover:bg-primary-hover"
            >
              Sign up
            </Link>
          </nav>
        </div>
      </header>

      <main id="main">
        {/* Hero: the promise, the way in, and the dial of the demo's real deployments, all on
            the first screen. The dial cycles through its views on its own and drifts away as
            you scroll. */}
        <section
          ref={heroRef}
          className="relative isolate flex min-h-svh flex-col justify-end overflow-hidden px-4 pt-20 pb-10 sm:px-6 lg:pb-14"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(55%_50%_at_72%_45%,color-mix(in_oklch,var(--color-accent)_22%,transparent),transparent_70%),radial-gradient(40%_40%_at_95%_95%,color-mix(in_oklch,var(--color-level-elite)_9%,transparent),transparent_70%)]"
          />
          <div className="mx-auto aspect-square w-full max-w-[22rem] lg:absolute lg:top-[43%] lg:right-[3vw] lg:h-[min(66vh,46vw)] lg:w-auto lg:max-w-none lg:-translate-y-1/2">
            <div
              style={{
                transform:
                  'translateY(calc((var(--p, 0.5) - 0.5) * 24vh)) rotate(calc((var(--p, 0.5) - 0.5) * 12deg))',
              }}
              className="size-full will-change-transform"
            >
              <HeroDial showcase={showcase} />
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-7xl">
            <div className="lg:max-w-[min(48rem,58vw)]">
              <p className="mb-6 flex w-fit animate-fade-up items-center gap-2 rounded-full border border-line bg-surface/70 py-1 pr-3 pl-1.5 text-xs text-fg-secondary backdrop-blur">
                <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-canvas">
                  LIVE
                </span>
                {showcase
                  ? `${showcase.total} real deployments from the demo, last ${showcase.days} days`
                  : 'Live demo · two projects · 180 days of history'}
              </p>
              <h1 className="font-display text-[clamp(2.9rem,6.2vw,6.25rem)] leading-[0.95] font-semibold tracking-[-0.035em]">
                <span className="block overflow-hidden pb-[0.06em]">
                  <span className="block animate-rise">Every deploy</span>
                </span>{' '}
                <span className="block overflow-hidden pb-[0.12em]">
                  <span className="block animate-rise [animation-delay:120ms]">
                    crosses the <Em>bridge.</Em>
                  </span>
                </span>
              </h1>
              <div className="mt-7 flex flex-wrap items-end gap-x-8 gap-y-5">
                <p className="max-w-sm animate-fade-up text-[15px] text-pretty text-fg-muted [animation-delay:500ms]">
                  Bifrost turns the deployments your CI already makes into the five DORA metrics,
                  rates them Elite to Low against the industry benchmarks, and tells you the one to
                  fix next.
                </p>
                <div className="flex animate-fade-up flex-wrap items-center gap-3 [animation-delay:650ms]">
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
              </div>
              <p className="mt-3 text-sm text-fg-subtle">No sign-up needed for the demo.</p>
              {login.error && (
                <Alert tone="error" title="Could not open the demo" className="mt-4 max-w-md">
                  {login.error.message}
                </Alert>
              )}
            </div>
            <div className="absolute right-0 bottom-0 hidden animate-fade-up [animation-delay:900ms] xl:block">
              <LiveFeed showcase={showcase} />
            </div>
          </div>
        </section>

        {/* The demo's numbers, counting up. */}
        <section
          aria-labelledby="stats-heading"
          className="mx-auto max-w-7xl px-4 pt-28 pb-24 sm:px-6"
        >
          <Kicker className="justify-center">
            {showcase ? `${showcase.name} · last ${showcase.days} days` : 'The live demo'}
          </Kicker>
          <h2
            id="stats-heading"
            className="mx-auto mt-4 max-w-4xl text-center font-display text-[clamp(2rem,4.6vw,4rem)] leading-none font-semibold tracking-tight"
          >
            Delivery you can <Em>measure,</Em> not guess.
          </h2>
          <p className="mx-auto mt-4 mb-14 max-w-xl text-center text-pretty text-fg-muted">
            The numbers elite teams watch, worked out from real deployments and rated against the
            DORA cut-offs.
          </p>
          <StatCards showcase={showcase} />
        </section>

        <Manifesto showcase={showcase} />
        <HowItWorks showcase={showcase} />
        <MetricStory showcase={showcase} />

        <section aria-labelledby="scale-heading" className="mx-auto max-w-6xl px-4 pt-28">
          <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr]">
            <div>
              <Kicker>The scale</Kicker>
              <h2
                id="scale-heading"
                className="mt-3 font-display text-[clamp(1.75rem,3.4vw,2.9rem)] leading-[1.02] font-semibold tracking-tight"
              >
                Rated from Low to <Em>Elite</Em>
              </h2>
              <p className="mt-4 text-fg-muted">
                Each metric is placed against the cut-offs in the 2024 DORA report. Your overall
                level is your weakest metric, because delivery is only as fast and as safe as its
                slowest part.
              </p>
            </div>
            <ol aria-label="DORA levels, lowest first" className="grid gap-3 sm:grid-cols-4">
              {SCALE.map(({ level, swatch }) => (
                <li
                  key={level}
                  className="flex flex-col rounded-2xl border border-line bg-surface p-4 transition duration-300 hover:-translate-y-1 hover:border-accent/50"
                >
                  <span aria-hidden="true" className={`h-1.5 rounded-full ${swatch}`} />
                  <span className="mt-4 font-display font-semibold">
                    {DORA_LEVEL_LABELS[level]}
                  </span>
                  <span className="mt-1 text-sm text-fg-muted">{LEVEL_SUMMARIES[level]}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="proof-heading" className="mx-auto max-w-6xl px-4 pt-28">
          <Kicker>Under the hood</Kicker>
          <h2
            id="proof-heading"
            className="mt-3 font-display text-[clamp(1.75rem,3.4vw,2.9rem)] leading-[1.02] font-semibold tracking-tight"
          >
            Built like <Em>production</Em> software
          </h2>
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PROOF_POINTS.map((point) => (
              <li key={point.title} className="rounded-2xl border border-line bg-surface p-5">
                <h3 className="font-semibold">{point.title}</h3>
                <p className="mt-2 text-sm text-fg-muted">{point.body}</p>
              </li>
            ))}
          </ul>
        </section>

        <Faq />

        <section aria-labelledby="cta-heading" className="px-4 pb-10 text-center">
          <h2
            id="cta-heading"
            className="font-display text-[clamp(2rem,4.6vw,4rem)] leading-none font-semibold tracking-tight"
          >
            See your own <Em>bridge.</Em>
          </h2>
          <p className="mx-auto mt-4 max-w-md text-fg-muted">
            The demo account is shared, so deleting and renaming are switched off there.
          </p>
          <Button
            onClick={exploreDemo}
            isLoading={login.isPending}
            className="mt-7 h-11 rounded-full px-6"
          >
            Open the demo
          </Button>
        </section>
      </main>

      <SiteFooter wordmark />
    </div>
  );
}
