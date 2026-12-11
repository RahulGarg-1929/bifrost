import { useNavigate, useLocation, Link } from 'react-router';
import { fieldErrors } from '../api/errors.js';
import { useLogin, useRegister } from '../api/auth.js';
import { Alert, Button, Card, TextField } from '../components/ui/index.js';

export function LoginPage() {
  const login = useLogin();
  const location = useLocation();
  const navigate = useNavigate();

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    login.mutate(
      { email: form.get('email'), password: form.get('password') },
      {
        onSuccess: () => {
          const from = location.state?.from;
          navigate(
            from ? { pathname: from.pathname, search: from.search, hash: from.hash } : '/projects',
            { replace: true },
          );
        },
      },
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

function AuthForm({ title, submitLabel, pending, error, onSubmit, footer, children }) {
  const errors = fieldErrors(error);

  return (
    <section className="mx-auto max-w-md">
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
    </section>
  );
}
