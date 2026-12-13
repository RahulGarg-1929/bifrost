import { DORA_BENCHMARKS, DORA_LEVEL_LABELS, DORA_LEVELS, nextLevelGap } from '@bifrost/shared';
import { ArrowUpRight, FolderPlus, Layers, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSeen } from '../../lib/useSeen.js';
import { Link } from 'react-router';
import { useProjects, useProjectsOverview } from '../../api/projects.js';
import { ActivityBars } from '../../components/charts/ActivityBars.jsx';
import { DeployDial } from '../../components/charts/DeployDial.jsx';
import { LevelPill } from '../../components/LevelPill.jsx';
import { LEVEL_STYLES } from '../../components/levels.js';
import { cx } from '../../components/ui/cx.js';
import { describeFinding } from '../dashboard/finding.js';
import { describeLevelGap } from '../dashboard/levelGap.js';
import { METRIC_CARDS } from '../dashboard/metricCards.js';
import {
  Alert,
  Button,
  Card,
  PageHeader,
  Skeleton,
  StatusDot,
  Tooltip,
} from '../../components/ui/index.js';
import { formatDateTime, formatRelative, shortSha } from '../../lib/format.js';
import { STATUS_LABELS } from '../deployments/labels.js';
import { CreateProjectForm } from './CreateProjectForm.jsx';

const STATUS_DOTS = { success: 'ok', failed: 'bad', rolled_back: 'warn' };

export function ProjectsPage() {
  const { data: projects, error, isPending } = useProjects();
  // The overview is extra: if it is slow or fails, the cards still show and link.
  const { data: overview } = useProjectsOverview();
  const [isCreating, setIsCreating] = useState(false);
  const overviewOf = (id) => overview?.find((entry) => entry.projectId === id);

  return (
    <>
      <title>Projects · Bifrost</title>
      <PageHeader
        title="Projects"
        description="Each project is one application whose delivery Bifrost measures."
        actions={
          !isCreating && (
            <Button onClick={() => setIsCreating(true)}>
              <Plus aria-hidden="true" />
              New project
            </Button>
          )
        }
      />

      {isCreating && <CreateProjectForm onCancel={() => setIsCreating(false)} />}

      {isPending && (
        <div role="status" className="grid gap-4 md:grid-cols-2">
          <span className="sr-only">Loading projects...</span>
          {[0, 1].map((key) => (
            <Card key={key} className="space-y-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-3 w-56" />
            </Card>
          ))}
        </div>
      )}

      {error && (
        <Alert tone="error" title="Could not load your projects">
          {error.message}
        </Alert>
      )}

      {projects?.length === 0 && !isCreating && (
        <Card className="flex flex-col items-center px-6 py-12 text-center">
          <span className="grid size-11 place-items-center rounded-xl border border-line-strong bg-subtle text-fg-muted shadow-card">
            <FolderPlus aria-hidden="true" className="size-5" />
          </span>
          <h2 className="mt-4 font-semibold text-fg">No projects yet</h2>
          <p className="mt-1 max-w-sm text-sm text-fg-subtle">
            Create one, then add an API key so your CI pipeline can report deployments.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link
              to="/welcome"
              className="inline-flex h-9 items-center rounded-md bg-primary px-3.5 text-sm font-medium text-canvas transition-colors hover:bg-primary-hover"
            >
              Start the guided setup
            </Link>
            <Button variant="secondary" onClick={() => setIsCreating(true)}>
              <Plus aria-hidden="true" />
              Create your first project
            </Button>
          </div>
        </Card>
      )}

      {projects?.length > 0 && (
        <>
          {overview && <Totals overview={overview} />}
          {overview && <ClosestToNextLevel projects={projects} overview={overview} />}
          <ProjectStack
            projects={projects}
            overviewOf={overviewOf}
            onCreate={() => {
              setIsCreating(true);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      )}
    </>
  );
}

// The whole portfolio at a glance, above the cards.
function Totals({ overview }) {
  const deployments = overview.reduce((sum, entry) => sum + entry.deployments, 0);
  const openIncidents = overview.reduce((sum, entry) => sum + entry.openIncidents, 0);
  const atRisk = overview.filter((entry) => entry.level === 'low').length;

  return (
    <dl className="mb-6 grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface shadow-card sm:grid-cols-4">
      <Total label="Projects" value={overview.length} />
      <Total label="Deployments" hint="30 days" value={deployments} />
      <Total
        label="Open incidents"
        value={openIncidents}
        tone={openIncidents > 0 ? 'text-bad' : undefined}
      />
      <Total label="Rated Low" value={atRisk} tone={atRisk > 0 ? 'text-bad' : undefined} />
    </dl>
  );
}

function Total({ label, hint, value, tone = 'text-fg' }) {
  return (
    <div className="border-line-subtle px-5 py-4 not-last:border-r max-sm:nth-2:border-r-0 max-sm:nth-[-n+2]:border-b">
      <dt className="text-xs text-fg-subtle">
        {label}
        {hint && <span className="text-fg-faint"> · {hint}</span>}
      </dt>
      <dd className={`mt-1 font-display text-2xl font-bold tracking-tight tabular-nums ${tone}`}>
        {value}
      </dd>
    </div>
  );
}

/*
 * The projects as a stack of big cards. On wider screens each card sticks a little below the
 * one before, so scrolling slides the next project up over the last, and the card underneath
 * sinks back (smaller, dimmer) as it is covered. On phones they are a plain list.
 */
function ProjectStack({ projects, overviewOf, onCreate }) {
  const listRef = useRef(null);
  useStackDepth(listRef);

  return (
    <ul ref={listRef} className="space-y-4 pb-4 md:space-y-10">
      {projects.map((project, index) => (
        <li
          key={project.id}
          data-stack-card
          className="origin-top animate-unfold md:sticky"
          style={{ top: `calc(4.5rem + ${index * 18}px)` }}
        >
          <ProjectCard project={project} overview={overviewOf(project.id)} />
        </li>
      ))}
      <li
        data-stack-card
        className="origin-top md:sticky"
        style={{ top: `calc(4.5rem + ${projects.length * 18}px)` }}
      >
        <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-line-strong bg-surface px-6 py-12 text-center md:min-h-[min(420px,60vh)]">
          <h2 className="font-display text-2xl font-bold">Add a project</h2>
          <p className="mt-2 max-w-sm text-sm text-fg-subtle">
            Name it, paste one step into your CI, and your first deployment shows up here.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button onClick={onCreate}>
              <Plus aria-hidden="true" />
              New project
            </Button>
            <Link
              to="/welcome"
              className="inline-flex h-9 items-center rounded-md border border-line-strong px-3.5 text-sm font-medium text-fg-secondary transition-colors hover:text-fg"
            >
              Guided setup
            </Link>
          </div>
        </div>
      </li>
    </ul>
  );
}

/** Shrinks and dims each stacked card by how much the next one covers it. */
function useStackDepth(listRef) {
  useEffect(() => {
    const list = listRef.current;
    if (!list || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const cards = [...list.querySelectorAll('[data-stack-card]')];
      cards.forEach((card, index) => {
        const next = cards[index + 1];
        if (!next || !window.matchMedia('(min-width: 768px)').matches) {
          card.style.transform = '';
          card.style.filter = '';
          return;
        }
        const own = card.getBoundingClientRect();
        const cover = Math.max(
          0,
          Math.min(1, (own.bottom - next.getBoundingClientRect().top) / own.height),
        );
        card.style.transform = cover ? `scale(${1 - cover * 0.05})` : '';
        card.style.filter = cover ? `brightness(${1 - cover * 0.4})` : '';
      });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [listRef]);
}

const FAIL_RATE = METRIC_CARDS.find((card) => card.key === 'changeFailRate');

function ProjectCard({ project, overview }) {
  const dialRef = useRef(null);
  const seen = useSeen(dialRef);
  const finding =
    overview?.metrics && overview.level
      ? describeFinding(overview.metrics, {
          levels: overview.levels,
          overall: overview.level,
          constraint: overview.constraint,
        })
      : null;
  const failRate = overview?.metrics?.changeFailRate;
  const glow = overview?.level ? GLOW[overview.level] : 'from-accent/20';

  return (
    <Link
      to={`/projects/${project.id}`}
      viewTransition
      className={cx(
        'group relative grid overflow-hidden rounded-3xl border border-line bg-surface p-5 shadow-raised transition-[border-color,box-shadow] duration-200 ease-out hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link sm:p-7',
        'md:min-h-[min(460px,calc(100vh-10rem))] md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] md:gap-6',
      )}
    >
      {/* The level's colour as light from the top right corner. */}
      <span
        aria-hidden="true"
        className={cx(
          'pointer-events-none absolute inset-0 bg-radial-[at_100%_0%] to-transparent to-60%',
          glow,
        )}
      />
      <div className="relative flex min-w-0 flex-col">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className={cx(
              'grid size-10 shrink-0 place-items-center rounded-xl font-display text-sm font-bold uppercase',
              overview?.level
                ? cx(LEVEL_STYLES[overview.level].bg, 'text-canvas')
                : 'border border-line-strong bg-muted text-fg-secondary',
            )}
          >
            {project.name.trim().charAt(0)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate font-display text-2xl font-bold text-fg sm:text-3xl">
              {project.name}
            </h2>
            <p className="truncate font-mono text-xs text-fg-faint">{project.slug}</p>
          </div>
          {overview?.level && (
            <Tooltip
              content={`Overall DORA level, ${overview.environment}, last ${overview.days} days`}
            >
              <span tabIndex={-1}>
                <LevelPill level={overview.level} />
              </span>
            </Tooltip>
          )}
        </div>

        {finding && (
          <p className="mt-5 font-display text-lg leading-snug font-bold text-fg sm:text-xl">
            {finding}
          </p>
        )}
        {project.description && (
          <p className="mt-2 line-clamp-2 text-sm text-fg-subtle">{project.description}</p>
        )}

        {/* The same plain metadata line as the project header, not chips that look clickable. */}
        <div className="mt-3 flex items-center gap-2 text-xs text-fg-subtle">
          <Layers aria-hidden="true" className="size-3.5 text-fg-faint" />
          <ul className="flex flex-wrap items-center gap-x-1.5" aria-label="Environments">
            {project.environments.map((environment) => (
              <li
                key={environment}
                className="flex items-center gap-1.5 before:text-fg-faint first:before:hidden before:content-['·']"
              >
                {environment}
              </li>
            ))}
          </ul>
        </div>

        {overview ? <Health overview={overview} /> : <div className="flex-1" />}

        <span className="mt-5 inline-flex w-fit items-center gap-1.5 rounded-full bg-gradient-to-r from-accent to-level-elite px-4 py-2 text-sm font-semibold text-canvas transition-transform group-hover:translate-x-0.5">
          Open dashboard
          <ArrowUpRight aria-hidden="true" className="size-4" />
        </span>
      </div>

      <div ref={dialRef} className="relative mt-6 grid place-items-center md:mt-0">
        {overview?.timeline?.length > 0 && (
          <DeployDial
            deployments={overview.timeline}
            level={overview.level}
            view={seen ? 'failures' : 'none'}
            value={failRate ? FAIL_RATE.format(FAIL_RATE.value(failRate)) : undefined}
            label={failRate ? `${failRate.failed} of ${failRate.total} failed` : undefined}
            className="w-full max-w-[240px] sm:max-w-[340px]"
          />
        )}
      </div>
    </Link>
  );
}

// Light in the level's colour, from the card's top right corner. Full class names, for Tailwind.
const GLOW = {
  low: 'from-level-low/20',
  medium: 'from-level-medium/25',
  high: 'from-level-high/20',
  elite: 'from-level-elite/15',
};

// The four rated metrics side by side, each with its level in its colour.
function MetricCells({ metrics, levels }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
      {METRIC_CARDS.filter((card) => DORA_BENCHMARKS[card.key]).map((card) => {
        const level = levels[card.key];
        return (
          <div key={card.key} className="flex flex-col">
            <dt className="order-2 text-[11px] text-fg-faint">{DORA_BENCHMARKS[card.key].label}</dt>
            <dd className="order-1 flex items-baseline gap-1.5">
              <span className="font-display text-[15px] font-bold tracking-tight text-fg">
                {card.format(card.value(metrics[card.key]))}
              </span>
              {level && (
                <span className={cx('text-[11px] font-semibold', LEVEL_STYLES[level].text)}>
                  {DORA_LEVEL_LABELS[level]}
                </span>
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/**
 * The cheapest win across all projects: the one whose weakest metric is nearest the next
 * level, phrased as a count where it can be ("1 fewer failed deployment out of 55 would make
 * it Elite"). Ranked by how few deployments it takes; median-based gaps come after those.
 */
function ClosestToNextLevel({ projects, overview }) {
  const candidates = overview
    .filter((entry) => entry.level && entry.level !== 'elite' && entry.metrics)
    .map((entry) => {
      const gap = nextLevelGap(entry.constraint, entry.metrics[entry.constraint], entry.days);
      const cost = gap?.count ?? Number.POSITIVE_INFINITY;
      return { entry, gap, cost };
    })
    .filter(({ gap }) => gap)
    .sort(
      (a, b) =>
        a.cost - b.cost || DORA_LEVELS.indexOf(a.entry.level) - DORA_LEVELS.indexOf(b.entry.level),
    );
  const best = candidates[0];
  if (!best) return null;
  const project = projects.find((p) => p.id === best.entry.projectId);
  if (!project) return null;
  const sentence = describeLevelGap(
    best.entry.constraint,
    best.entry.metrics[best.entry.constraint],
    best.entry.days,
  );

  return (
    <aside
      aria-label="Closest to the next level"
      className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-gradient-to-r from-level-high/10 to-transparent px-5 py-4"
    >
      <p className="font-display text-sm font-bold text-fg">Closest to the next level</p>
      <p className="text-sm text-fg-secondary">
        <Link to={`/projects/${project.id}`} className="font-semibold text-fg hover:underline">
          {project.name}
        </Link>
        : {sentence.replace(/ would make it /, ' would take it to ').replace(/\.$/, '')} on{' '}
        {DORA_BENCHMARKS[best.entry.constraint].label.toLowerCase()}.
      </p>
    </aside>
  );
}

function Health({ overview }) {
  const { lastDeployment } = overview;

  return (
    <div className="mt-5 flex-1">
      <div className="grid gap-x-6 gap-y-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] md:items-end">
        {overview.metrics && overview.levels ? (
          <MetricCells metrics={overview.metrics} levels={overview.levels} />
        ) : (
          <span />
        )}
        <ActivityBars series={overview.series} />
      </div>
      <p className="mt-2 flex flex-wrap justify-between gap-x-4 text-xs text-fg-subtle">
        <span>
          <span className="font-medium text-fg-secondary tabular-nums">{overview.deployments}</span>{' '}
          {overview.environment} deployments in {overview.days} days
        </span>
        {overview.constraint && overview.level !== 'elite' && (
          <span>Focus: {DORA_BENCHMARKS[overview.constraint].label.toLowerCase()}</span>
        )}
      </p>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line-subtle pt-3 text-xs">
        {lastDeployment ? (
          <p className="flex min-w-0 items-center gap-2 text-fg-subtle">
            <StatusDot tone={STATUS_DOTS[lastDeployment.status]} />
            <span className="text-fg-secondary">{STATUS_LABELS[lastDeployment.status]}</span>
            {lastDeployment.commitSha && (
              <span className="font-mono">{shortSha(lastDeployment.commitSha)}</span>
            )}
            <span>to {lastDeployment.environment}</span>
            <Tooltip side="top-start" content={formatDateTime(lastDeployment.deployedAt)}>
              <time dateTime={lastDeployment.deployedAt} tabIndex={-1}>
                {formatRelative(lastDeployment.deployedAt)}
              </time>
            </Tooltip>
          </p>
        ) : (
          <p className="text-fg-subtle">No deployments yet</p>
        )}
        {overview.openIncidents > 0 ? (
          <p className="flex items-center gap-2 font-medium text-bad">
            <StatusDot tone="bad" pulse />
            {overview.openIncidents} open {overview.openIncidents === 1 ? 'incident' : 'incidents'}
          </p>
        ) : (
          <p className="flex items-center gap-2 text-fg-subtle">
            <StatusDot tone="ok" />
            No open incidents
          </p>
        )}
      </div>
    </div>
  );
}
