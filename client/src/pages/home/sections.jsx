import { doraProfile, DORA_LEVEL_LABELS } from '@bifrost/shared';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { DeployDial } from '../../components/charts/DeployDial.jsx';
import { LEVEL_STYLES } from '../../components/levels.js';
import { cx } from '../../components/ui/cx.js';
import { prefersReducedMotion, useScrollVar } from '../../lib/useScrollVar.js';
import { useSeen } from '../../lib/useSeen.js';
import { METRIC_CARDS } from '../dashboard/metricCards.js';
import { FAQ, MANIFESTO, METRIC_GROUPS, PIPELINE_STEP, STEPS } from './content.js';

/*
 * The front page's moving parts. Each section is driven by scroll through CSS variables
 * (useScrollVar), so scrolling never re-renders React. Everything settles in its final place
 * under "reduce motion".
 */

/** An italic serif word inside a heading, the page's accent. */
export function Em({ children }) {
  return (
    <em className="font-serif text-[1.12em] font-normal tracking-normal text-level-high italic">
      {children}
    </em>
  );
}

/** A small label above a heading: a short rule and mono capitals. */
export function Kicker({ children, className }) {
  return (
    <p
      className={cx(
        'flex items-center gap-2 font-mono text-[11px] tracking-[0.08em] text-fg-subtle uppercase before:h-px before:w-5 before:bg-fg-subtle',
        className,
      )}
    >
      {children}
    </p>
  );
}

const CARD_OF = Object.fromEntries(METRIC_CARDS.map((card) => [card.key, card]));
const VIEW_KEY = {
  failures: 'changeFailRate',
  frequency: 'deploymentFrequency',
  lead: 'changeLeadTime',
  recovery: 'failedDeploymentRecoveryTime',
  rework: 'deploymentReworkRate',
};
const VIEW_LABEL = {
  failures: 'of deploys failed',
  frequency: 'deploys a week',
  lead: 'median lead time',
  recovery: 'median recovery',
  rework: 'were hotfixes',
};

/** The value a dial view shows in its centre, formatted like the dashboard. */
function viewValue(metrics, view) {
  const card = CARD_OF[VIEW_KEY[view]];
  const value = card.format(card.value(metrics[card.key]));
  return view === 'frequency' ? value.replace(/\s*\/\s*week/, '') : value;
}

/*
 * HERO DIAL: the demo's real deployments on the dial, cycling through its views on its own,
 * slowly, so the first screen is never still. Stops cycling under reduce motion.
 */
const HERO_VIEWS = ['failures', 'frequency', 'lead', 'recovery'];

export function HeroDial({ showcase }) {
  const [step, setStep] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!showcase) return;
    const first = setTimeout(() => setStarted(true), 300);
    if (prefersReducedMotion()) return () => clearTimeout(first);
    const timer = setInterval(() => setStep((s) => (s + 1) % HERO_VIEWS.length), 3600);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [showcase]);

  const view = HERO_VIEWS[step];
  return (
    <DeployDial
      deployments={showcase?.deployments ?? []}
      level={showcase?.level}
      view={started ? view : 'none'}
      value={showcase?.metrics ? viewValue(showcase.metrics, view) : undefined}
      label={showcase?.metrics ? VIEW_LABEL[view] : undefined}
      className="size-full overflow-visible"
    />
  );
}

/** The newest deployments, ticking in one by one like a live feed. */
export function LiveFeed({ showcase }) {
  const deployments = showcase?.deployments ?? [];
  const [shown, setShown] = useState(4);
  useEffect(() => {
    if (!deployments.length || prefersReducedMotion()) return;
    const timer = setInterval(() => setShown((n) => n + 1), 1800);
    return () => clearInterval(timer);
  }, [deployments.length]);
  if (!deployments.length) return null;

  // Replays the real deployments, newest first, one more every couple of seconds.
  const newest = [...deployments].reverse();
  const count = newest.length;
  const rows = Array.from({ length: Math.min(5, count) }, (_, k) => {
    const index = (((shown - 1 - k) % count) + count) % count;
    return { deployment: newest[index], key: shown - k };
  });

  return (
    <div className="w-64 rounded-2xl border border-line bg-surface/80 p-3.5 text-xs shadow-raised backdrop-blur-md">
      <p className="mb-2 flex justify-between text-[11px] text-fg-subtle">
        <span>Deploying now</span>
        <span className="font-mono">{showcase.slug}</span>
      </p>
      <ul
        aria-label="Recent deployments"
        className="h-24 overflow-hidden [mask-image:linear-gradient(black_55%,transparent)]"
      >
        {rows.map(({ deployment, key }) => {
          const tone = deployment.failed ? 'bad' : deployment.isHotfix ? 'hotfix' : 'ok';
          return (
            <li
              key={key}
              className="flex animate-feed-in items-center gap-2 border-b border-line/50 py-1.5"
            >
              <span
                aria-hidden="true"
                className={cx(
                  'size-1.5 rounded-full',
                  tone === 'bad' && 'bg-bad shadow-[0_0_8px_var(--color-bad)]',
                  tone === 'hotfix' && 'bg-hotfix shadow-[0_0_8px_var(--color-hotfix)]',
                  tone === 'ok' && 'bg-ok shadow-[0_0_8px_var(--color-ok)]',
                )}
              />
              <span>
                {deployment.failed ? 'failed' : deployment.isHotfix ? 'hotfix' : 'shipped'}
              </span>
              <span className="ml-auto font-mono text-fg-subtle">
                {new Date(deployment.deployedAt).toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: 'short',
                })}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** A number that counts up from zero the first time it is on screen. */
function CountUp({ text }) {
  const ref = useRef(null);
  const seen = useSeen(ref, { threshold: 0.5 });
  const match = /^(\d+(?:\.\d+)?)(.*)$/.exec(text);

  useEffect(() => {
    const node = ref.current;
    if (!node || !seen || !match || prefersReducedMotion()) return;
    const target = Number(match[1]);
    const decimals = match[1].split('.')[1]?.length ?? 0;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / 1300);
      const eased = 1 - (1 - t) ** 3;
      node.textContent = (target * eased).toFixed(decimals) + match[2];
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [seen, match]);

  return <span ref={ref}>{text}</span>;
}

/*
 * STATS: four metric cards at staggered heights that rise in one after another and count up.
 * The weakest metric (the one holding the level down) is the bright card.
 */
const STAT_KEYS = [
  'deploymentFrequency',
  'changeLeadTime',
  'changeFailRate',
  'failedDeploymentRecoveryTime',
];
// Sized to the card's own width (container units), so "12.1 / week" never spills out.
function fitText(text) {
  if (text.length <= 5) return 'text-[min(19cqi,4rem)]';
  if (text.length <= 8) return 'text-[min(14cqi,3.4rem)]';
  return 'text-[min(10.5cqi,3rem)]';
}

export function StatCards({ showcase }) {
  const ref = useRef(null);
  const seen = useSeen(ref, { threshold: 0.25 });
  const ready = Boolean(showcase?.metrics && showcase.total);
  const { levels, constraint } = ready ? doraProfile(showcase.metrics) : {};

  // The list is always there (even empty) so the on-screen check can watch it from the start.
  return (
    <ul ref={ref} className="grid min-h-56 grid-cols-2 items-start gap-3 sm:gap-4 lg:grid-cols-4">
      {(ready ? STAT_KEYS : []).map((key, index) => {
        const card = CARD_OF[key];
        const metric = showcase.metrics[key];
        const level = levels[key];
        const isWeakest = key === constraint;
        return (
          <li
            key={key}
            style={{ animationDelay: `${index * 90}ms` }}
            className={cx(
              seen ? 'animate-card-in' : 'opacity-0',
              '@container flex min-h-56 flex-col justify-between rounded-2xl border p-4 transition-[border-color,box-shadow] duration-300 will-change-transform sm:min-h-64 sm:p-5',
              'lg:even:mt-12',
              isWeakest
                ? 'border-transparent bg-gradient-to-br from-accent to-[oklch(0.5_0.22_285)] text-white'
                : 'border-line bg-surface hover:border-accent/50 hover:shadow-[0_20px_60px_-20px_var(--color-accent)]',
            )}
          >
            <div className="flex items-start justify-between gap-2 text-xs">
              <span className={isWeakest ? 'text-white/80' : 'text-fg-subtle'}>{card.label}</span>
              {level && (
                <span
                  className={cx(
                    'rounded-full px-2 py-0.5 text-[10px] font-bold',
                    isWeakest ? 'bg-white/20 text-white' : LEVEL_STYLES[level].soft,
                  )}
                >
                  {DORA_LEVEL_LABELS[level]}
                </span>
              )}
            </div>
            <div>
              <p
                className={cx(
                  'font-display leading-none font-semibold tracking-tight whitespace-nowrap',
                  fitText(card.format(card.value(metric))),
                )}
              >
                <CountUp text={card.format(card.value(metric))} />
              </p>
              <p className={cx('mt-2.5 text-xs', isWeakest ? 'text-white/80' : 'text-fg-subtle')}>
                {card.detail(metric, showcase.days)}
                {isWeakest && '. This is the one to fix.'}
              </p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** A tiny inline chart that sits between words in the manifesto. */
function InlineChart({ kind }) {
  const bars = kind === 'failures' ? 6 : 12;
  return (
    <span
      aria-hidden="true"
      style={{
        transform: 'scale(calc(0.6 + var(--on) * 0.4))',
        opacity: 'calc(0.2 + var(--on) * 0.8)',
      }}
      className="mx-[0.15em] inline-flex h-[0.8em] w-[1.9em] items-end justify-center gap-[0.06em] rounded-full border border-line bg-subtle px-[0.2em] pb-[0.14em] align-middle"
    >
      {Array.from({ length: bars }, (_, i) => {
        const tall = kind === 'failures' ? i === 2 : i % 4 === 3;
        return (
          <span
            key={i}
            className={cx(
              'w-[0.08em] rounded-full',
              kind === 'failures'
                ? tall
                  ? 'h-[70%] bg-bad'
                  : 'h-[40%] bg-accent'
                : i % 5 === 3
                  ? 'h-[60%] bg-hotfix'
                  : tall
                    ? 'h-[75%] bg-level-elite'
                    : 'h-[45%] bg-level-elite',
            )}
          />
        );
      })}
    </span>
  );
}

/*
 * MANIFESTO: a tall section with a pinned paragraph whose words light up, one after another,
 * as you scroll through it. Each word's brightness is worked out in CSS from --p.
 */
const NUMBER_WORDS = [
  '',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
];

export function Manifesto({ showcase }) {
  const ref = useRef(null);
  useScrollVar(ref, { mode: 'pin' });

  // "one in six" from the demo's real fail rate, rounded to a whole deployment.
  const every = showcase?.failed ? Math.round(showcase.total / showcase.failed) : 6;
  const n = NUMBER_WORDS[every] ?? String(every);
  const words = [];
  for (const part of MANIFESTO) {
    if (typeof part === 'string')
      part
        .replace('{n}', n)
        .split(' ')
        .forEach((w) => words.push({ text: w }));
    else words.push(part);
  }
  const total = words.length;

  return (
    <section ref={ref} aria-label="Why Bifrost" className="relative h-[170vh]">
      <div className="sticky top-0 grid h-screen place-items-center px-4 text-center">
        <div>
          <Kicker className="mb-7 justify-center">Why Bifrost</Kicker>
          <p className="mx-auto max-w-5xl font-display text-[clamp(1.75rem,4.2vw,3.75rem)] leading-[1.12] font-medium tracking-tight">
            {words.map((word, index) => {
              // 0 before its turn, 1 once lit; the whole paragraph is lit by 85% of the way.
              const on = `clamp(0, calc(var(--p, 1) * ${total} * 1.3 - ${index}), 1)`;
              return (
                <span key={index} style={{ '--on': on }}>
                  {word.chart ? (
                    <InlineChart kind={word.chart} />
                  ) : (
                    <span
                      style={{
                        color:
                          'color-mix(in oklch, var(--color-fg) calc(12% + var(--on) * 88%), transparent)',
                      }}
                    >
                      {word.em ? <Em>{word.em}</Em> : word.text}
                    </span>
                  )}{' '}
                </span>
              );
            })}
          </p>
        </div>
      </div>
    </section>
  );
}

/*
 * HOW IT WORKS: a pinned row of large cards that slides sideways as you scroll down.
 */
export function HowItWorks({ showcase }) {
  const ref = useRef(null);
  const trackRef = useRef(null);
  const [step, setStep] = useState(1);
  const cards = STEPS.length + 1;
  const onChange = useCallback(
    (p) => setStep(Math.min(cards, 1 + Math.floor(p * (cards - 0.001)))),
    [cards],
  );
  useScrollVar(ref, { mode: 'pin', onChange });

  // The section is as tall as the track is wide, so scrolling down moves it all the way across.
  useEffect(() => {
    const section = ref.current;
    const track = trackRef.current;
    if (!section || !track) return;
    const size = () => {
      const distance = Math.max(0, track.scrollWidth - window.innerWidth + 64);
      section.style.setProperty('--distance', `${distance}px`);
      section.style.height = `${distance + window.innerHeight}px`;
    };
    size();
    window.addEventListener('resize', size);
    return () => window.removeEventListener('resize', size);
  }, []);

  const gap = showcase?.metrics && doraProfile(showcase.metrics).next;
  return (
    <section ref={ref} aria-labelledby="how-heading" className="relative">
      <div className="sticky top-0 flex h-screen flex-col justify-center overflow-hidden">
        <div className="mx-auto mb-8 flex w-full max-w-6xl items-end justify-between gap-6 px-4">
          <div>
            <Kicker>Three steps, then it runs itself</Kicker>
            <h2
              id="how-heading"
              className="mt-3 font-display text-[clamp(2rem,4.6vw,4rem)] leading-none font-semibold tracking-tight"
            >
              How it <Em>works</Em>
            </h2>
          </div>
          <p aria-hidden="true" className="font-mono text-xs text-fg-subtle">
            0{step} / 0{cards}
          </p>
        </div>
        <ol
          ref={trackRef}
          style={{ transform: 'translateX(calc(var(--p, 0) * var(--distance, 0px) * -1))' }}
          className="flex gap-5 px-4 will-change-transform lg:px-[max(1rem,calc((100vw_-_72rem)/2_+_1rem))]"
        >
          {STEPS.map((item, index) => (
            <li
              key={item.title}
              className={cx(
                'relative flex h-[min(440px,60vh)] w-[min(520px,82vw)] shrink-0 flex-col overflow-hidden rounded-3xl border border-line p-6',
                index === 1 ? 'bg-[oklch(0.12_0.006_300)]' : 'bg-surface',
              )}
            >
              <span className="font-serif text-5xl leading-none text-level-high italic">
                0{index + 1}
              </span>
              <div className="flex flex-1 items-center justify-center py-4">
                {index === 1 && (
                  <pre
                    aria-label="The pipeline step"
                    tabIndex={0}
                    className="max-h-full w-full overflow-auto rounded-xl border border-line bg-canvas p-3 font-mono text-[11px] leading-relaxed text-fg-secondary"
                  >
                    <code>{PIPELINE_STEP}</code>
                  </pre>
                )}
                {index === 2 && showcase && (
                  <DeployDial
                    deployments={showcase.deployments}
                    level={showcase.level}
                    view="frequency"
                    className="h-full max-h-48"
                  />
                )}
                {index === 0 && <ProjectSketch />}
              </div>
              <h3 className="font-display text-2xl font-semibold tracking-tight">{item.title}</h3>
              <p className="mt-2 max-w-sm text-sm text-fg-muted">{item.body}</p>
            </li>
          ))}
          <li className="relative flex h-[min(440px,60vh)] w-[min(520px,82vw)] shrink-0 flex-col overflow-hidden rounded-3xl bg-level-elite p-6 text-canvas">
            <span className="font-serif text-5xl leading-none italic">0{cards}</span>
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              <p className="font-display text-4xl font-bold tracking-tight">
                {gap ? `${DORA_LEVEL_LABELS[gap.level]} is next` : 'Know what to fix'}
              </p>
              {gap && (
                <p className="mt-2 text-sm text-canvas/70">
                  for the demo&apos;s Storefront Web, and Bifrost says how far away it is
                </p>
              )}
            </div>
            <h3 className="font-display text-2xl font-semibold tracking-tight">
              Fix the one thing
            </h3>
            <p className="mt-2 max-w-sm text-sm text-canvas/75">
              The weakest metric sets your level, so the dashboard names it and says how far the
              next level is, in deployments.
            </p>
          </li>
        </ol>
      </div>
    </section>
  );
}

function ProjectSketch() {
  return (
    <svg viewBox="0 0 300 120" aria-hidden="true" className="w-4/5">
      <rect x="10" y="20" width="280" height="80" rx="16" fill="var(--color-subtle)" />
      <circle cx="48" cy="60" r="16" fill="var(--color-accent)" />
      <rect x="78" y="48" width="120" height="10" rx="5" fill="var(--color-fg)" />
      <rect x="78" y="66" width="80" height="8" rx="4" fill="var(--color-fg-subtle)" />
      <rect x="222" y="49" width="50" height="22" rx="11" fill="var(--color-level-elite)" />
    </svg>
  );
}

/*
 * THE FIVE METRICS: the dial pinned on one side while a chapter for each metric scrolls past
 * on the other. The chapter in the middle of the screen sets the dial's view.
 */
const CHAPTERS = [
  { view: 'frequency', key: 'deploymentFrequency', title: ['How ', 'often', ' you ship.'] },
  { view: 'lead', key: 'changeLeadTime', title: ['How ', 'long', ' a change waits.'] },
  { view: 'failures', key: 'changeFailRate', title: ['How often it ', 'breaks.', ''] },
  {
    view: 'recovery',
    key: 'failedDeploymentRecoveryTime',
    title: ['How fast you ', 'recover.', ''],
  },
  { view: 'rework', key: 'deploymentReworkRate', title: ['How much is ', 'rework.', ''] },
];
const BODY = Object.fromEntries(
  METRIC_GROUPS.flatMap((group) =>
    group.metrics.map((metric) => [metric.name, { ...metric, group: group.name }]),
  ),
);

export function MetricStory({ showcase }) {
  const [view, setView] = useState('frequency');
  const listRef = useRef(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((entry) => entry.isIntersecting);
        if (hit) setView(hit.target.dataset.view);
      },
      { rootMargin: '-45% 0px -45% 0px' },
    );
    list.querySelectorAll('[data-view]').forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  const { levels } = showcase?.metrics ? doraProfile(showcase.metrics) : { levels: {} };
  return (
    <section
      aria-labelledby="metrics-heading"
      className="border-y border-line bg-[oklch(0.12_0.006_300)]"
    >
      <div className="mx-auto grid max-w-6xl gap-x-10 px-4 lg:grid-cols-2">
        <div className="sticky top-14 z-10 grid h-[40vh] place-items-center bg-[oklch(0.12_0.006_300)]/90 backdrop-blur lg:top-0 lg:h-screen lg:bg-transparent">
          {showcase && (
            <DeployDial
              deployments={showcase.deployments}
              level={showcase.level}
              view={view}
              value={showcase.metrics ? viewValue(showcase.metrics, view) : undefined}
              label={VIEW_LABEL[view]}
              className="h-full max-h-[520px] w-full max-w-[520px] overflow-visible py-4"
            />
          )}
        </div>
        <div>
          <div className="pt-10 pb-4 lg:flex lg:min-h-[60vh] lg:flex-col lg:justify-end lg:pt-24">
            <Kicker>Measured from your deployments</Kicker>
            <h2
              id="metrics-heading"
              className="mt-3 font-display text-[clamp(2rem,4.6vw,4rem)] leading-none font-semibold tracking-tight"
            >
              The five DORA <Em>metrics</Em>
            </h2>
            <p className="mt-4 max-w-md text-fg-muted">
              Scroll, and the dial reads the same deployments five ways.
            </p>
          </div>
          <ol ref={listRef}>
            {CHAPTERS.map((chapter, index) => {
              const card = CARD_OF[chapter.key];
              const info = BODY[card.label] ?? BODY['Failed deployment recovery time'];
              const metric = showcase?.metrics?.[chapter.key];
              const active = chapter.view === view;
              return (
                <li
                  key={chapter.view}
                  data-view={chapter.view}
                  className={cx(
                    'flex min-h-[70vh] flex-col justify-center transition-opacity duration-500 lg:min-h-[90vh]',
                    // Dimming the chapters off screen is a scroll effect: with reduced motion
                    // every chapter stays fully readable.
                    active ? 'opacity-100' : 'opacity-25 motion-reduce:opacity-100',
                  )}
                >
                  <Kicker>
                    0{index + 1} · {info?.group}
                  </Kicker>
                  <h3 className="mt-4 font-display text-[clamp(1.75rem,3.4vw,2.9rem)] leading-[1.02] font-semibold tracking-tight">
                    {chapter.title[0]}
                    <Em>{chapter.title[1]}</Em>
                    {chapter.title[2]}
                  </h3>
                  <p className="mt-4 max-w-md text-fg-muted">
                    <strong className="font-semibold text-fg">{card.label}.</strong> {info?.body}
                  </p>
                  {metric && (
                    <p className="mt-5 flex items-baseline gap-3 font-display text-5xl font-semibold tracking-tight">
                      {card.format(card.value(metric))}
                      {levels[chapter.key] && (
                        <span className="font-sans text-sm font-normal tracking-normal text-fg-subtle">
                          {DORA_LEVEL_LABELS[levels[chapter.key]]} in the demo
                        </span>
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** Questions that open and close smoothly. */
export function Faq() {
  const baseId = useId();
  const [open, setOpen] = useState(0);
  return (
    <section
      aria-labelledby="faq-heading"
      className="mx-auto grid max-w-6xl gap-8 px-4 pt-28 pb-16 lg:grid-cols-[1fr_1.4fr] lg:gap-16"
    >
      <div>
        <Kicker>FAQ</Kicker>
        <h2
          id="faq-heading"
          className="mt-3 font-display text-[clamp(2rem,4.6vw,4rem)] leading-none font-semibold tracking-tight"
        >
          Fair <Em>questions</Em>
        </h2>
      </div>
      <ul>
        {FAQ.map((item, index) => {
          const isOpen = open === index;
          const panelId = `${baseId}-${index}`;
          return (
            <li key={item.q} className="border-b border-line">
              <h3>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpen(isOpen ? -1 : index)}
                  className="flex w-full items-center justify-between gap-4 py-5 text-left text-lg font-medium"
                >
                  {item.q}
                  <span
                    aria-hidden="true"
                    className={cx(
                      'grid size-7 shrink-0 place-items-center rounded-full border transition duration-300',
                      isOpen ? 'rotate-45 border-accent bg-accent text-white' : 'border-line',
                    )}
                  >
                    +
                  </span>
                </button>
              </h3>
              <div
                id={panelId}
                className={cx(
                  'grid transition-[grid-template-rows] duration-500 ease-out',
                  isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
                )}
              >
                <div className="overflow-hidden" inert={!isOpen}>
                  <p className="max-w-xl pb-5 text-fg-muted">{item.a}</p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
