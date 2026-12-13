import { ArrowUpRight, Layers, LayoutDashboard, Rocket, Settings, Siren } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router';
import { useProject, useProjectsOverview } from '../../api/projects.js';
import { LEVEL_STYLES } from '../../components/levels.js';
import { Alert, Spinner } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';

// The tabs of a project. Each page reads the loaded project with useOutletContext().
const TABS = [
  { to: '', label: 'Dashboard', end: true, Icon: LayoutDashboard },
  { to: 'deployments', label: 'Deployments', Icon: Rocket },
  { to: 'incidents', label: 'Incidents', Icon: Siren },
  { to: 'settings', label: 'Settings', Icon: Settings },
];

export function ProjectLayout() {
  const { projectId } = useParams();
  const { data: project, error, isPending } = useProject(projectId);
  // The project's level colours its monogram and the light behind its header. Until the
  // overview loads (or if it fails) both stay neutral.
  const { data: overview } = useProjectsOverview();
  const level = overview?.find((entry) => entry.projectId === projectId)?.level;
  const { pathname } = useLocation();

  if (isPending) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-fg-muted">
        <Spinner /> Loading project...
      </p>
    );
  }

  if (error) {
    return (
      <Alert
        tone="error"
        title={error.status === 404 ? 'Project not found' : 'Could not load this project'}
      >
        {error.status === 404 ? 'It may have been deleted. ' : `${error.message} `}
        <Link to="/projects" className="font-medium underline">
          Back to projects
        </Link>
      </Alert>
    );
  }

  // The browser tab names the page and the project, e.g. "Incidents · Checkout API · Bifrost".
  const tab = TABS.find((t) => t.to && pathname.endsWith(`/${t.to}`)) ?? TABS[0];

  return (
    <>
      <title>{`${tab.label} · ${project.name} · Bifrost`}</title>
      <div
        aria-hidden="true"
        style={level ? { '--aurora': `var(--color-level-${level})` } : undefined}
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] bg-aurora opacity-70 transition-[--aurora] duration-700"
      />
      <nav aria-label="Breadcrumb" className="text-[13px] text-fg-faint">
        <Link to="/projects" className="transition-colors hover:text-fg-secondary">
          Projects
        </Link>
        <span aria-hidden="true" className="mx-1.5">
          /
        </span>
        <span className="font-mono text-fg-subtle">{project.slug}</span>
      </nav>

      <div className="mt-2 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 items-start gap-4">
          <span
            aria-hidden="true"
            className={cx(
              'mt-0.5 grid size-12 shrink-0 place-items-center rounded-2xl font-display text-xl font-bold text-canvas uppercase shadow-card transition-colors duration-500',
              level ? LEVEL_STYLES[level].bg : 'bg-muted text-fg-secondary',
            )}
          >
            {project.name.trim().charAt(0)}
          </span>
          <div className="min-w-0">
            <h1 className="text-[1.75rem] leading-tight font-bold text-fg sm:text-[2rem]">
              {project.name}
            </h1>
            {project.description && (
              <p className="mt-1 max-w-2xl text-sm text-fg-subtle">{project.description}</p>
            )}
            {/* Plain metadata, not chips: boxed labels looked like buttons and did nothing. */}
            <div className="mt-2.5 flex items-center gap-2 text-xs text-fg-subtle">
              <Layers aria-hidden="true" className="size-3.5 text-fg-faint" />
              <ul aria-label="Environments" className="flex flex-wrap items-center gap-x-1.5">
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
          </div>
        </div>
        {project.repoUrl && (
          <a
            href={project.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-1 rounded-md border border-line-strong bg-subtle px-2.5 text-[13px] font-medium text-fg-secondary shadow-card transition-colors hover:bg-muted hover:text-fg"
          >
            Repository
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </a>
        )}
      </div>

      <nav
        aria-label="Project"
        className="mt-6 mb-7 flex w-fit max-w-full gap-0.5 overflow-x-auto rounded-full border border-line-subtle bg-frame/70 p-1 [scrollbar-width:none]"
      >
        {TABS.map(({ to, label, end, Icon }) => (
          <NavLink
            key={label}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'group flex h-8 shrink-0 items-center gap-2 rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-[background-color,color,transform] duration-300 ease-out active:scale-95 sm:px-3.5',
                // The active tab is a light pill, the brightest thing in the row.
                isActive
                  ? 'bg-primary font-semibold text-canvas'
                  : 'text-fg-subtle hover:bg-subtle hover:text-fg-secondary',
              )
            }
          >
            {/* On a phone the four tabs only fit side by side as words. */}
            <Icon aria-hidden="true" className="hidden size-4 opacity-80 sm:block" />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Each tab eases in when you switch to it. */}
      <div key={pathname} className="animate-page-in">
        <Outlet context={{ project }} />
      </div>
    </>
  );
}
