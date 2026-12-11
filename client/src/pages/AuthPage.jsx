import { DEMO_ACCOUNT } from '@bifrost/shared';
import { useNavigate, useLocation, Link } from 'react-router';
import { fieldErrors } from '../api/errors.js';
import { useLogin, useRegister } from '../api/auth.js';
import { ApiStatus } from '../components/ApiStatus.jsx';
import { Alert, Button, Card, TextField } from '../components/ui/index.js';

export function LoginPage() {
  const login = useLogin();
  const location = useLocation();
  const navigate = useNavigate();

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
    login.mutate(
      { email: form.get('email'), password: form.get('password') },
      { onSuccess: goToRequestedPage },
    );
  }

  // The demo account's data is generated and public (it is in the README), so reviewers can
  // look around without signing up.
  function logInAsDemo() {
    login.mutate(
      { email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password },
      { onSuccess: goToRequestedPage },
    );
  }

  return (
    <AuthForm
      title="Log in"
      submitLabel="Log in"
      pending={login.isPending}
      error={login.error}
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
        error={fieldErrors(login.error).email}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={fieldErrors(login.error).password}
      />
    </AuthForm>
  );
}

export function RegisterPage() {
  const register = useRegister();
  const navigate = useNavigate();

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    register.mutate(
      {
        name: form.get('name'),
        email: form.get('email'),
        password: form.get('password'),
      },
      { onSuccess: () => navigate('/projects', { replace: true }) },
    );
  }

  return (
    <AuthForm
      title="Create your account"
      submitLabel="Sign up"
      pending={register.isPending}
      error={register.error}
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
      <TextField
        label="Name"
        name="name"
        autoComplete="name"
        required
        error={fieldErrors(register.error).name}
      />
      <TextField
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        required
        error={fieldErrors(register.error).email}
      />
      <TextField
        label="Password"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        error={fieldErrors(register.error).password}
      />
    </AuthForm>
  );
}

function AuthForm({ title, submitLabel, pending, error, onSubmit, footer, aside, children }) {
  const errors = fieldErrors(error);

  return (
    <section className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <p className="mb-8 flex items-center justify-center gap-2 text-lg font-semibold">
        <img src="/favicon.svg" alt="" className="h-7 w-7" />
        Bifrost
      </p>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
      <Card>
        <form className="space-y-4" onSubmit={onSubmit}>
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
