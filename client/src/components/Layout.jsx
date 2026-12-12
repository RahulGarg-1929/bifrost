import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router';
import { DEMO_ACCOUNT } from '@bifrost/shared';
import { useState } from 'react';
import { useLogout, useMe } from '../api/auth.js';
import { ApiStatus } from './ApiStatus.jsx';
import { BrandMark } from './BrandMark.jsx';
import { isUnauthenticated } from '../api/errors.js';
import { Alert, Button, Spinner } from './ui/index.js';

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

  return (
    <div className="flex min-h-screen flex-col">
      {/* Lets keyboard users jump past the header; it only shows when focused. */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-10 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-canvas"
      >
        Skip to main content
      </a>
      <div aria-hidden="true" className="h-0.5 bg-spectrum" />
      <header className="border-b border-line">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
          <Link to="/projects" className="flex items-center gap-2 font-semibold tracking-tight">
            <BrandMark className="h-7 w-7" />
            Bifrost
          </Link>
          <div className="flex items-center gap-2">
            <span className="text-sm text-fg-subtle">{me.data.name}</span>
            <Button size="sm" variant="ghost" isLoading={logout.isPending} onClick={onLogout}>
              Log out
            </Button>
          </div>
        </div>
      </header>
      {me.data.email === DEMO_ACCOUNT.email && (
        <p className="border-b border-line bg-surface px-4 py-2 text-center text-[13px] text-fg-muted">
          You are in the shared demo account. Adding deployments, incidents and keys works; deleting
          and renaming are switched off so the demo stays intact.
        </p>
      )}
      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        {logout.error && (
          <Alert tone="error" title="Could not log out" className="mb-4">
            {logout.error.message}
          </Alert>
        )}
        <Outlet />
      </main>
      <footer className="mx-auto w-full max-w-6xl px-4 pb-8">
        <ApiStatus />
      </footer>
    </div>
  );
}
