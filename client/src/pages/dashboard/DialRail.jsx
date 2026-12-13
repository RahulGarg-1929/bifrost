import { doraProfile } from '@bifrost/shared';
import { useEffect, useRef, useState } from 'react';
import { DeployDial } from '../../components/charts/DeployDial.jsx';
import { cx } from '../../components/ui/cx.js';
import { METRIC_CARDS } from './metricCards.js';

/*
 * The dashboard's pinned dial (Flow 1). On wide screens the dial sits in a column to the left
 * and stays put while the page scrolls past it; the metric being read decides what the dial
 * shows. Three things pick the view, latest wins:
 *   - a metric card scrolling to the middle of the screen (phones and tablets, where they stack)
 *   - pointing at or tabbing into a metric card
 *   - one of the five pills under the dial
 * Before any of that it shows the project's weakest metric, the one the finding is about.
 * A thin bar under the dial shows how far down the page you are.
 */

const VIEWS = [
  { view: 'frequency', key: 'deploymentFrequency', short: 'Frequency' },
  { view: 'lead', key: 'changeLeadTime', short: 'Lead time' },
  { view: 'failures', key: 'changeFailRate', short: 'Failures' },
  { view: 'recovery', key: 'failedDeploymentRecoveryTime', short: 'Recovery' },
  { view: 'rework', key: 'deploymentReworkRate', short: 'Rework' },
];
const BY_KEY = Object.fromEntries(VIEWS.map((entry) => [entry.key, entry.view]));
const BY_LABEL = Object.fromEntries(METRIC_CARDS.map((card) => [card.label, BY_KEY[card.key]]));
const CARD_OF = Object.fromEntries(
  VIEWS.map(({ view, key }) => [view, METRIC_CARDS.find((card) => card.key === key)]),
);

const SECTION_VIEWS = { 'Deployments per day': 'frequency' };

/** The metric key behind an explore-panel tab, from its id ("...-tab-changeFailRate"). */
const tabKey = (tab) => tab?.id?.split('-tab-')[1];

/**
 * The dial view for whatever the reader is on: a metric card (by its heading), a tab of the
 * explore panel, the panel itself (its selected tab), or the deployments chart.
 */
function viewOf(element) {
  const tab = element?.closest?.('[role="tab"]');
  if (BY_KEY[tabKey(tab)]) return BY_KEY[tabKey(tab)];
  const section = element?.closest?.('section[aria-labelledby]');
  if (!section) return undefined;
  const heading = document.getElementById(section.getAttribute('aria-labelledby'));
  const title = heading?.textContent.trim();
  if (BY_LABEL[title]) return BY_LABEL[title];
  if (SECTION_VIEWS[title]) return SECTION_VIEWS[title];
  return BY_KEY[tabKey(section.querySelector('[role="tab"][aria-selected="true"]'))];
}

/** The view to open on: the project's weakest metric (the finding's subject), else failures. */
function firstView(constraint) {
  return BY_KEY[constraint] ?? 'failures';
}

export function DialRail({ data, children }) {
  const contentRef = useRef(null);
  const { overall, constraint } = doraProfile(data.metrics);
  const [view, setView] = useState(() => firstView(constraint));
  const [progress, setProgress] = useState(0);

  // Scroll: the metric card nearest the middle of the screen picks the view.
  useEffect(() => {
    const content = contentRef.current;
    if (!content || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((entry) => entry.isIntersecting && viewOf(entry.target));
        if (hit) setView(viewOf(hit.target));
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    content.querySelectorAll('section[aria-labelledby]').forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  // Progress: how much of the dashboard has scrolled past.
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = content.getBoundingClientRect();
      const travel = Math.max(1, box.height - window.innerHeight * 0.5);
      setProgress(Math.min(1, Math.max(0, -box.top / travel)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // The metric card the dial is showing glows, so the eye can match the two.
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    content.querySelectorAll('section[aria-labelledby]').forEach((section) => {
      const heading = document.getElementById(section.getAttribute('aria-labelledby'));
      const on = BY_LABEL[heading?.textContent.trim()] === view;
      if (on) section.setAttribute('data-dial-on', '');
      else section.removeAttribute('data-dial-on');
    });
  }, [view, data]);

  function follow(event) {
    const next = viewOf(event.target);
    if (next) setView(next);
  }

  const card = CARD_OF[view];
  const metric = data.metrics[card.key];
  const value = card.value(metric);

  return (
    // grid-cols-1 (minmax(0, 1fr)), not the implicit auto column: on phones the pill row
    // scrolls sideways, and an auto column grew to its full width and widened the page.
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[340px_minmax(0,1fr)]">
      <aside
        aria-label="Deployment dial"
        className="relative self-start rounded-2xl border border-line bg-surface/70 p-4 shadow-card backdrop-blur max-lg:sticky max-lg:top-14 max-lg:z-10 max-lg:flex max-lg:items-center max-lg:gap-4 max-lg:p-3 lg:sticky lg:top-20"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 -top-px h-px bg-gradient-to-r from-transparent via-accent to-transparent"
        />
        <DeployDial
          deployments={data.timeline ?? []}
          level={overall}
          view={view}
          value={card.format(value)}
          label={VIEWS.find((entry) => entry.view === view).short}
          className="mx-auto w-full max-lg:w-28 max-lg:shrink-0 lg:max-w-[300px]"
        />
        <div className="min-w-0 flex-1">
          <p className="mt-1 text-center text-xs text-fg-subtle max-lg:line-clamp-2 max-lg:text-left lg:mt-2">
            {view === 'frequency' ? (
              card.detail(metric, data.days)
            ) : (
              <>
                <span className="font-semibold text-fg">{(data.timeline ?? []).length}</span>{' '}
                deployments in {data.days} days. {card.detail(metric, data.days)}
              </>
            )}
          </p>
          <div
            role="group"
            aria-label="What the dial shows"
            className="mt-3 flex flex-wrap justify-center gap-1.5 max-lg:-mx-1 max-lg:mt-2 max-lg:flex-nowrap max-lg:justify-start max-lg:overflow-x-auto max-lg:px-1 max-lg:pb-1"
          >
            {VIEWS.map((entry) => (
              <button
                key={entry.view}
                type="button"
                aria-pressed={entry.view === view}
                onClick={() => setView(entry.view)}
                className={cx(
                  'pill-gloss shrink-0 rounded-full px-2.5 py-1 text-xs font-medium transition-[background-color,color,box-shadow] duration-300',
                  entry.view === view
                    ? 'bg-accent text-white shadow-[0_0_18px_-4px_var(--color-accent)]'
                    : 'bg-muted text-fg-muted hover:text-fg',
                )}
              >
                {entry.short}
              </button>
            ))}
          </div>
          <div
            aria-hidden="true"
            className="mt-4 h-1 overflow-hidden rounded-full bg-muted max-lg:mt-2"
          >
            <div
              className="h-full origin-left rounded-full bg-gradient-to-r from-accent via-level-high to-level-elite"
              style={{ transform: `scaleX(${progress})` }}
            />
          </div>
        </div>
      </aside>
      <div
        ref={contentRef}
        data-dial-rail=""
        onPointerOver={follow}
        onFocus={follow}
        onClick={follow}
        className="min-w-0"
      >
        {children}
      </div>
    </div>
  );
}
