import { Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { DEMO_ACCOUNT } from '@bifrost/shared';
import { Info } from 'lucide-react';
import { useState } from 'react';
import { useLogout, useMe } from '../api/auth.js';
import { isUnauthenticated } from '../api/errors.js';
import { Sidebar } from './Sidebar.jsx';
import { SiteFooter } from './SiteFooter.jsx';
import { Alert, Spinner } from './ui/index.js';

export function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const logout = useLogout();

  function handleLogout() {
    setIsLoggingOut(true);
    logout.mutate(undefined, {
      onSuccess: () => navigate('/login', { replace: true }),
      onError: () => setIsLoggingOut(false),
    });
  }

  if (isLoggingOut) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8">
        <p role="status" className="flex items-center gap-2 text-sm text-fg-muted">
          <Spinner /> Logging out...
        </p>
      </main>
    );
  }

  return <AuthenticatedLayout location={location} logout={logout} onLogout={handleLogout} />;
}

function AuthenticatedLayout({ location, logout, onLogout }) {
  const me = useMe();

  if (me.isPending) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8">
        <p role="status" className="flex items-center gap-2 text-sm text-fg-muted">
          <Spinner /> Checking your session...
        </p>
      </main>
    );
  }

  if (isUnauthenticated(me.error)) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (me.error) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Alert tone="error" title="Could not check your session">
          {me.error.message}
        </Alert>
      </main>
    );
  }

  const isDemo = me.data.email === DEMO_ACCOUNT.email;

  return (
    <div className="min-h-screen lg:pt-14">
      {/* Lets keyboard users jump past the navigation; it only shows when focused. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-canvas"
      >
        Skip to main content
      </a>

      <Sidebar user={me.data} logout={logout} onLogout={onLogout} />

      <div className="flex min-h-screen flex-col">
        {isDemo && (
          <aside
            aria-label="Demo account"
            className="flex items-center gap-2 border-b border-line-subtle bg-frame px-4 py-2 text-[13px] text-fg-subtle sm:justify-center sm:text-center"
          >
            <Info aria-hidden="true" className="size-3.5 shrink-0 text-link" />
            {/* The full sentence wrapped to three lines on a phone, so phones get the gist. */}
            <p>
              <span className="sm:hidden">Shared demo: deleting and renaming are off.</span>
              <span className="hidden sm:inline">
                You are in the shared demo account. Deleting and renaming are off so it stays
                intact; everything else works.
              </span>
            </p>
          </aside>
        )}
        <main
          id="main"
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8"
        >
          {logout.error && (
            <Alert tone="error" title="Could not log out" className="mb-4">
              {logout.error.message}
            </Alert>
          )}
          {/* Keyed by project, so moving between projects (or pages) eases the new one in. */}
          <div key={location.pathname.split('/').slice(0, 3).join('/')} className="animate-page-in">
            <Outlet />
          </div>
        </main>
        <SiteFooter className="mt-10" showStatus={false} />
      </div>
    </div>
  );
}
