import { DORA_BENCHMARKS } from '@bifrost/shared';
import { ArrowUpRight, FolderPlus, Layers, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { useProjects, useProjectsOverview } from '../../api/projects.js';
import { ActivityBars } from '../../components/charts/ActivityBars.jsx';
import { LevelPill } from '../../components/LevelPill.jsx';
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
          <Button className="mt-5" onClick={() => setIsCreating(true)}>
            <Plus aria-hidden="true" />
            Create your first project
          </Button>
        </Card>
      )}

      {projects?.length > 0 && (
        <>
          {overview && <Totals overview={overview} />}
          <ul className="grid gap-4 md:grid-cols-2">
            {projects.map((project) => (
              <li key={project.id} className="animate-enter">
                <ProjectCard project={project} overview={overviewOf(project.id)} />
              </li>
            ))}
          </ul>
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
      <Total label="Rated Low" value={atRisk} tone={atRisk > 0 ? 'text-level-low' : undefined} />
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
      <dd className={`mt-1 text-2xl font-semibold tracking-tight tabular-nums ${tone}`}>{value}</dd>
    </div>
  );
}

function ProjectCard({ project, overview }) {
  return (
    <Link
      to={`/projects/${project.id}`}
      className="group relative flex h-full flex-col rounded-xl border border-line bg-surface p-5 shadow-card transition-[border-color,background-color,translate,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:bg-subtle hover:shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-lg border border-line-strong bg-gradient-to-b from-muted to-subtle text-sm font-semibold text-fg-secondary uppercase"
        >
          {project.name.trim().charAt(0)}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-fg">{project.name}</h2>
          <p className="truncate font-mono text-xs text-fg-faint">{project.slug}</p>
        </div>
        {overview?.level ? (
          <Tooltip
            content={`Overall DORA level, ${overview.environment}, last ${overview.days} days`}
          >
            <span tabIndex={-1}>
              <LevelPill level={overview.level} />
            </span>
          </Tooltip>
        ) : (
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 text-fg-faint transition-colors group-hover:text-fg"
          />
        )}
      </div>

      {project.description && (
        <p className="mt-3 line-clamp-2 text-sm text-fg-subtle">{project.description}</p>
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
    </Link>
  );
}

function Health({ overview }) {
  const { lastDeployment } = overview;

  return (
    <div className="mt-5 flex-1">
      <ActivityBars series={overview.series} />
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
