import { DEMO_ACCOUNT, loginSchema, registerSchema } from '@bifrost/shared';
import { useState } from 'react';
import { useNavigate, useLocation, Link, Navigate } from 'react-router';
import { fieldErrors, validationErrors } from '../api/errors.js';
import { useLogin, useMe, useRegister } from '../api/auth.js';
import { ApiStatus } from '../components/ApiStatus.jsx';
import { Alert, Button, Card, TextField } from '../components/ui/index.js';

/**
 * True when someone who was already signed in opens this page, so it should send them on
 * to their projects. While /me is loading (or fails, as it does when signed out) the form
 * shows as usual. Once this page has sent its own request, its onSuccess decides where to
 * go instead, so a fresh login still returns to the page that was asked for.
 */
function useAlreadySignedIn(mutation) {
  const me = useMe();
  return Boolean(me.data) && mutation.isIdle;
}

export function LoginPage() {
  const login = useLogin();
  const location = useLocation();
  const navigate = useNavigate();
  const alreadySignedIn = useAlreadySignedIn(login);
  const [clientErrors, setClientErrors] = useState({});

  if (alreadySignedIn) return <Navigate to="/projects" replace />;

  function goToRequestedPage() {
    const from = location.state?.from;
    navigate(
      from ? { pathname: from.pathname, search: from.search, hash: from.hash } : '/projects',
      { replace: true },
    );
  }

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({
      email: form.get('email'),
      password: form.get('password'),
    });

    if (!parsed.success) {
      setClientErrors(validationErrors(parsed.error));
      return;
    }
    setClientErrors({});
    login.mutate(parsed.data, { onSuccess: goToRequestedPage });
  }

  // The demo account's data is generated and public (it is in the README), so reviewers can
  // look around without signing up.
  function logInAsDemo() {
    login.mutate(
      { email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password },
      { onSuccess: goToRequestedPage },
    );
  }

  const errors = { ...fieldErrors(login.error), ...clientErrors };

  return (
    <AuthForm
      title="Log in"
      submitLabel="Log in"
      pending={login.isPending}
      error={login.error}
      errors={errors}
      onSubmit={handleSubmit}
      footer={
        <>
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-medium text-indigo-600 hover:underline">
            Sign up
          </Link>
        </>
      }
      aside={
        <Card className="mt-6 text-center">
          <p className="text-sm text-slate-600">
            Just looking? The demo account has two projects with 180 days of history.
          </p>
          <Button
            variant="secondary"
            className="mt-3"
            isLoading={login.isPending}
            onClick={logInAsDemo}
          >
            Log in as the demo user
          </Button>
        </Card>
      }
    >
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={errors.email}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={errors.password}
      />
    </AuthForm>
  );
}

export function RegisterPage() {
  const register = useRegister();
  const navigate = useNavigate();
  const alreadySignedIn = useAlreadySignedIn(register);
  const [clientErrors, setClientErrors] = useState({});

  if (alreadySignedIn) return <Navigate to="/projects" replace />;

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = registerSchema.safeParse({
      name: form.get('name'),
      email: form.get('email'),
      password: form.get('password'),
    });

    if (!parsed.success) {
      setClientErrors(validationErrors(parsed.error));
      return;
    }
    setClientErrors({});
    register.mutate(parsed.data, { onSuccess: () => navigate('/projects', { replace: true }) });
  }

  const errors = { ...fieldErrors(register.error), ...clientErrors };

  return (
    <AuthForm
      title="Create your account"
      submitLabel="Sign up"
      pending={register.isPending}
      error={register.error}
      errors={errors}
      onSubmit={handleSubmit}
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-indigo-600 hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <TextField label="Name" name="name" autoComplete="name" required error={errors.name} />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={errors.email}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        error={errors.password}
      />
    </AuthForm>
  );
}

/**
 * The shared layout of both pages. `errors` holds the field messages, from the browser's
 * check and the server's; a request error with none of those is shown in an alert.
 */
function AuthForm({
  title,
  submitLabel,
  pending,
  error,
  errors,
  onSubmit,
  footer,
  aside,
  children,
}) {
  return (
    <section className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <title>{`${title} · Bifrost`}</title>
      <Link to="/" className="mb-8 flex items-center justify-center gap-2 text-lg font-semibold">
        <img src="/favicon.svg" alt="" className="h-7 w-7" />
        Bifrost
      </Link>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
      <Card>
        {/* noValidate: the shared schema checks the input, so its messages show under the
            fields the same way the server's do, instead of the browser's own pop-ups. */}
        <form className="space-y-4" onSubmit={onSubmit} noValidate>
          {error && Object.keys(errors).length === 0 && (
            <Alert
              tone="error"
              title={title === 'Log in' ? 'Could not log in' : 'Could not sign up'}
            >
              {error.message}
            </Alert>
          )}
          {children}
          <Button type="submit" isLoading={pending} className="w-full">
            {submitLabel}
          </Button>
        </form>
      </Card>
      <p className="mt-4 text-center text-sm text-slate-600">{footer}</p>
      {aside}
      <div className="mt-8 flex justify-center">
        <ApiStatus />
      </div>
    </section>
  );
}
