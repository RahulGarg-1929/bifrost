import { ArrowUpRight, Layers, LayoutDashboard, Rocket, Settings, Siren } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router';
import { useProject } from '../../api/projects.js';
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
        <div className="min-w-0">
          <h1 className="text-[1.65rem] leading-tight font-semibold tracking-[-0.02em] text-fg">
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
        className="mt-5 mb-7 flex overflow-x-auto sm:gap-1 border-b border-line-subtle [scrollbar-width:none]"
      >
        {TABS.map(({ to, label, end, Icon }) => (
          <NavLink
            key={label}
            to={to}
            end={end}
            className={({ isActive }) =>
              cx(
                'group relative flex shrink-0 items-center gap-2 px-2.5 pt-1.5 pb-3 sm:px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-150',
                // The active tab sits on a bright bar that covers the hairline underneath.
                'after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:transition-colors',
                isActive
                  ? 'text-fg after:bg-fg'
                  : 'text-fg-subtle after:bg-transparent hover:text-fg-secondary hover:after:bg-line-strong',
              )
            }
          >
            {/* On a phone the four tabs only fit side by side as words. */}
            <Icon aria-hidden="true" className="hidden size-4 opacity-80 sm:block" />
            {label}
          </NavLink>
        ))}
      </nav>

      <Outlet context={{ project }} />
    </>
  );
}
