import { FolderKanban, LogOut, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useProjects, useProjectsOverview } from '../api/projects.js';
import { LEVEL_STYLES } from './levels.js';
import { ApiStatus } from './ApiStatus.jsx';
import { BrandMark } from './BrandMark.jsx';
import { Button, Tooltip } from './ui/index.js';
import { cx } from './ui/cx.js';

const NAV_ITEM =
  'group flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium transition-colors duration-150';
const navItemState = ({ isActive }) =>
  cx(
    NAV_ITEM,
    isActive
      ? 'bg-muted text-fg shadow-card'
      : 'text-fg-subtle hover:bg-subtle hover:text-fg-secondary',
  );

/**
 * The app's frame: brand, the list of projects, the API's health and the signed-in account.
 * One element serves every screen size: fixed on the left from the lg breakpoint, and a
 * drawer below it, opened from the top bar. While the drawer is closed it is `invisible`,
 * which also takes its links out of the tab order.
 */
export function Sidebar({ user, logout, onLogout }) {
  const { pathname } = useLocation();
  // The drawer remembers the page it was opened on, so following a link closes it without
  // an effect. Escape closes it too.
  const [openedOn, setOpenedOn] = useState(null);
  const isOpen = openedOn === pathname;
  const setIsOpen = (open) => setOpenedOn(open ? pathname : null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKey = (event) => event.key === 'Escape' && setOpenedOn(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line-subtle bg-frame/90 px-4 backdrop-blur lg:hidden">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Open menu"
          aria-expanded={isOpen}
          aria-controls="sidebar"
          onClick={() => setIsOpen(true)}
        >
          <Menu aria-hidden="true" />
        </Button>
        <Link to="/projects" className="flex items-center gap-2 font-semibold tracking-tight">
          <BrandMark className="size-6" />
          Bifrost
        </Link>
      </header>

      {isOpen && (
        <button
          type="button"
          aria-label="Close menu"
          tabIndex={-1}
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-40 animate-enter bg-code/70 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        id="sidebar"
        aria-label="Main"
        className={cx(
          'fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-line-subtle bg-frame',
          'transition-[translate,visibility] duration-200 ease-out lg:visible lg:translate-x-0',
          isOpen ? 'visible translate-x-0 shadow-raised' : 'invisible -translate-x-full',
        )}
      >
        <div aria-hidden="true" className="h-0.5 bg-spectrum" />
        <div className="flex h-14 items-center justify-between px-4">
          <Link
            to="/projects"
            className="flex items-center gap-2.5 rounded-md font-semibold tracking-tight text-fg"
          >
            <BrandMark className="size-7" />
            <span className="text-[15px]">Bifrost</span>
          </Link>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close menu"
            className="lg:hidden"
            onClick={() => setIsOpen(false)}
          >
            <X aria-hidden="true" />
          </Button>
        </div>

        <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 pb-4">
          <NavLink to="/projects" end className={navItemState}>
            <FolderKanban aria-hidden="true" className="size-4 shrink-0" />
            All projects
          </NavLink>
          <ProjectLinks />
        </nav>

        <div className="space-y-3 border-t border-line-subtle p-3">
          <div className="px-1">
            <ApiStatus />
          </div>
          <Account user={user} logout={logout} onLogout={onLogout} />
        </div>
      </aside>
    </>
  );
}

// Each project as a monogram and a name. The current project stays highlighted on all of
// its tabs, since the link matches the start of the path.
function ProjectLinks() {
  const { data: projects } = useProjects();
  const { data: overview } = useProjectsOverview();
  if (!projects?.length) return null;
  const levelOf = (id) => overview?.find((entry) => entry.projectId === id)?.level;

  return (
    <>
      <p className="mt-6 mb-1.5 px-2 text-[11px] font-medium tracking-wide text-fg-faint">
        Projects
      </p>
      <ul className="space-y-0.5">
        {projects.map((project) => (
          <li key={project.id}>
            <NavLink to={`/projects/${project.id}`} className={navItemState}>
              <Monogram name={project.name} />
              <span className="flex-1 truncate">{project.name}</span>
              {/* The project's DORA level as a dot; the projects page says it in words. */}
              {levelOf(project.id) && (
                <span
                  aria-hidden="true"
                  className={cx('size-1.5 rounded-full', LEVEL_STYLES[levelOf(project.id)].bg)}
                />
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </>
  );
}

function Monogram({ name }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-5 shrink-0 place-items-center rounded-[5px] border border-line-strong bg-surface font-mono text-[10px] font-semibold text-fg-secondary uppercase group-aria-[current=page]:border-fg-faint group-aria-[current=page]:text-fg"
    >
      {name.trim().charAt(0)}
    </span>
  );
}

function Account({ user, logout, onLogout }) {
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('');

  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-line-subtle bg-surface p-2 shadow-card">
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-muted to-subtle text-xs font-semibold text-fg-secondary uppercase ring-1 ring-line-strong"
      >
        {initials}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-[13px] font-medium text-fg">{user.name}</p>
        <p className="truncate text-xs text-fg-faint">{user.email}</p>
      </div>
      <Tooltip content="Log out" side="top">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Log out"
          isLoading={logout.isPending}
          onClick={onLogout}
        >
          {!logout.isPending && <LogOut aria-hidden="true" />}
        </Button>
      </Tooltip>
    </div>
  );
}
