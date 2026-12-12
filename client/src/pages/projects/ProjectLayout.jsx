import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router';
import { useProject } from '../../api/projects.js';
import { Alert, Spinner } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';

// The tabs of a project. Each page reads the loaded project with useOutletContext().
const TABS = [
  { to: '', label: 'Dashboard', end: true },
  { to: 'deployments', label: 'Deployments' },
  { to: 'incidents', label: 'Incidents' },
  { to: 'settings', label: 'Settings' },
];

export function ProjectLayout() {
  const { projectId } = useParams();
  const { data: project, error, isPending } = useProject(projectId);
  const { pathname } = useLocation();

  if (isPending) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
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
      <nav aria-label="Breadcrumb" className="text-sm text-slate-500">
        <Link to="/projects" className="hover:text-slate-900 hover:underline">
          Projects
        </Link>
        <span aria-hidden="true"> / </span>
        <span className="font-mono">{project.slug}</span>
      </nav>

      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{project.name}</h1>
        {project.repoUrl && (
          <a
            href={project.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="text-sm text-indigo-600 hover:underline"
          >
            Repository
          </a>
        )}
      </div>

      <nav
        aria-label="Project"
        className="mt-4 mb-6 flex gap-1 overflow-x-auto border-b border-slate-200"
      >
        {TABS.map((tab) => (
          <NavLink
            key={tab.label}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              cx(
                '-mb-px border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap',
                isActive
                  ? 'border-indigo-600 text-indigo-700'
                  : 'border-transparent text-slate-600 hover:text-slate-900',
              )
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <Outlet context={{ project }} />
    </>
  );
}
