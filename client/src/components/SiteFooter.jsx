import { useRef } from 'react';
import { Link } from 'react-router';
import { useScrollVar } from '../lib/useScrollVar.js';
import { REPO_URL } from '../pages/home/content.js';
import { ApiStatus } from './ApiStatus.jsx';
import { BrandMark } from './BrandMark.jsx';

const DOCS = `${REPO_URL}/blob/main`;

// Every link goes somewhere real: the app's own pages or files in the repository.
const COLUMNS = [
  {
    title: 'Product',
    links: [
      { label: 'Front page', to: '/' },
      { label: 'Your projects', to: '/projects' },
      { label: 'Sign in', to: '/login' },
      { label: 'New account', to: '/register' },
    ],
  },
  {
    title: 'Docs',
    links: [
      { label: 'README', href: `${DOCS}/README.md` },
      { label: 'How it was built with Code0', href: `${DOCS}/docs/CODE0.md` },
      { label: 'Testing', href: `${DOCS}/docs/TESTING.md` },
    ],
  },
  {
    title: 'Source',
    links: [
      { label: 'GitHub repository', href: REPO_URL },
      { label: 'Issues', href: `${REPO_URL}/issues` },
      { label: 'MIT licence', href: `${DOCS}/LICENSE` },
    ],
  },
];

/*
 * The footer: the bridge as a horizon of light, violet into lime, over soft grainy hills in
 * the same colours. The light breathes slowly; under "reduce motion" it holds still (the
 * global rule in index.css stops the animation).
 */
// The app's sidebar already shows the API status, so pages inside the app leave it out here.
// The front page adds a giant wordmark that rises into place as the page ends (`wordmark`).
export function SiteFooter({ className = '', showStatus = true, wordmark = false }) {
  const ref = useRef(null);
  useScrollVar(ref, { mode: 'pass' });
  return (
    <footer className={`relative isolate overflow-hidden bg-canvas ${className}`}>
      <FooterLight />
      <div className="relative mx-auto max-w-6xl px-4 pt-36 pb-8 sm:px-6 sm:pt-44">
        <div className="grid gap-10 md:grid-cols-[1.3fr_2fr]">
          <div>
            <Link to="/" className="inline-flex items-center gap-2.5 font-display-tight text-lg">
              <BrandMark className="size-7" />
              Bifrost
            </Link>
            <p className="mt-3 max-w-xs text-sm text-fg-muted">
              DORA metrics from the deployments your CI already makes. Rated Low to Elite, with the
              one thing to fix next.
            </p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h2 className="font-sans text-sm font-semibold tracking-normal text-fg">
                  {column.title}
                </h2>
                <ul className="mt-3 space-y-2 text-sm">
                  {column.links.map((link) => (
                    <li key={link.label}>
                      {link.to ? (
                        <Link to={link.to} className="text-fg-subtle transition hover:text-fg">
                          {link.label}
                        </Link>
                      ) : (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noreferrer"
                          className="text-fg-subtle transition hover:text-fg"
                        >
                          {link.label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        {wordmark && (
          <p
            ref={ref}
            aria-hidden="true"
            style={{ transform: 'translateY(calc((1 - min(1, var(--p, 1) * 2.2)) * 35%))' }}
            className="mt-16 -mb-[0.12em] bg-gradient-to-b from-fg from-20% to-accent bg-clip-text text-center font-display text-[clamp(5rem,21vw,20rem)] leading-[0.8] font-bold tracking-[-0.06em] whitespace-nowrap text-transparent will-change-transform"
          >
            Bif<span className="font-serif font-normal tracking-normal italic">rost</span>
          </p>
        )}
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-line/70 pt-5 text-xs text-fg-subtle">
          {showStatus ? <ApiStatus /> : <span />}
          <p>Bifrost, open source under the MIT licence.</p>
        </div>
      </div>
    </footer>
  );
}

function FooterLight() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      {/* Grainy hills at the bottom, in the accent colours. */}
      <div className="absolute inset-x-0 bottom-0 h-3/5 opacity-45 [mask-image:linear-gradient(to_top,black,transparent)]">
        <div className="absolute -bottom-1/3 -left-[10%] h-full w-3/5 rounded-[50%] bg-accent blur-3xl" />
        <div className="absolute -bottom-1/2 left-1/3 h-full w-1/2 rounded-[50%] bg-level-high/70 blur-3xl" />
        <div className="absolute -right-[10%] -bottom-1/3 h-4/5 w-2/5 rounded-[50%] bg-level-elite/50 blur-3xl" />
      </div>
      <svg className="absolute inset-0 size-full opacity-[0.12] mix-blend-overlay [mask-image:linear-gradient(to_top,black_30%,transparent)]">
        <filter id="footer-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.9"
            numOctaves="2"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#footer-grain)" />
      </svg>
      {/* The bridge: an arc of light along the top. */}
      <svg
        viewBox="0 0 1200 220"
        preserveAspectRatio="none"
        className="absolute inset-x-0 top-0 h-40 w-full animate-breathe sm:h-48"
      >
        <defs>
          <linearGradient id="footer-arc" x1="0" x2="1">
            <stop offset="0" stopColor="var(--color-accent)" stopOpacity="0" />
            <stop offset="0.25" stopColor="var(--color-accent)" />
            <stop offset="0.6" stopColor="var(--color-level-high)" />
            <stop offset="0.85" stopColor="var(--color-level-elite)" />
            <stop offset="1" stopColor="var(--color-level-elite)" stopOpacity="0" />
          </linearGradient>
          <filter id="footer-glow" x="-10%" y="-200%" width="120%" height="500%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>
        <path
          d="M-40 200 Q600 -10 1240 200"
          fill="none"
          stroke="url(#footer-arc)"
          strokeWidth="46"
          filter="url(#footer-glow)"
          opacity="0.75"
        />
        <path
          d="M-40 200 Q600 -10 1240 200"
          fill="none"
          stroke="url(#footer-arc)"
          strokeWidth="10"
          filter="url(#footer-glow)"
        />
        <path
          d="M-40 200 Q600 -10 1240 200"
          fill="none"
          stroke="white"
          strokeOpacity="0.85"
          strokeWidth="1.6"
        />
      </svg>
    </div>
  );
}
