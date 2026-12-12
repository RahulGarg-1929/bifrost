import { DEMO_ACCOUNT } from '@bifrost/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { App } from './App.jsx';
import { renderWithProviders } from './test/render.jsx';
import { server } from './test/server.js';

// The default /me handler is signed in, and a signed-in visitor is sent from /login and
// /register to /projects, so tests of those pages start signed out.
const signedOutMe = () =>
  http.get('*/api/v1/auth/me', () =>
    HttpResponse.json({ error: { code: 'UNAUTHENTICATED', message: 'Sign in' } }, { status: 401 }),
  );

describe('App', () => {
  it('opens the projects page at /, with the API status and running commit in the footer', async () => {
    renderWithProviders(<App />);

    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument();
    expect(await screen.findByText('API and database are ready')).toBeInTheDocument();
    expect(screen.getByText('commit abc1234')).toBeInTheDocument();
  });

  it("shows the server's message when the API is not ready", async () => {
    server.use(
      http.get('*/readyz', () =>
        HttpResponse.json(
          { error: { code: 'SERVICE_UNAVAILABLE', message: 'Database is not reachable' } },
          { status: 503 },
        ),
      ),
    );

    renderWithProviders(<App />);

    await waitFor(() =>
      expect(screen.getByText('API unavailable: Database is not reachable')).toBeInTheDocument(),
    );
  });

  it('shows a not-found page for unknown routes', async () => {
    renderWithProviders(<App />, { route: '/no-such-page' });

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('shows a loading state while checking the session instead of flashing the login page', async () => {
    server.use(
      http.get('*/api/v1/auth/me', async () => {
        await new Promise((resolve) => setTimeout(resolve, 50));
        return HttpResponse.json({
          data: { id: 'user-1', name: 'Rahul', email: 'rahul@example.com' },
        });
      }),
    );

    renderWithProviders(<App />, { route: '/projects' });

    expect(screen.getByRole('status')).toHaveTextContent('Checking your session');
    expect(screen.queryByRole('heading', { name: 'Log in' })).not.toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument();
  });

  it('redirects signed-out visitors to login from a protected project route', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json(
          { error: { code: 'UNAUTHENTICATED', message: 'Sign in' } },
          { status: 401 },
        ),
      ),
    );

    renderWithProviders(<App />, { route: '/projects' });

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
  });

  it('registers a user and opens the real projects page', async () => {
    server.use(
      signedOutMe(),
      http.post('*/api/v1/auth/register', () =>
        HttpResponse.json(
          {
            data: {
              id: 'new-user',
              name: 'Ada Lovelace',
              email: 'ada@example.com',
              createdAt: '2026-01-01T00:00:00.000Z',
            },
          },
          { status: 201 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/register' });

    await user.type(screen.getByLabelText('Name'), 'Ada Lovelace');
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument();
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(await screen.findByText('No projects yet')).toBeInTheDocument();
  });

  it('shows server field validation errors below the corresponding field', async () => {
    server.use(
      signedOutMe(),
      http.post('*/api/v1/auth/register', () =>
        HttpResponse.json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid input',
              details: [
                { location: 'body', path: 'email', message: 'Enter a valid email address' },
              ],
            },
          },
          { status: 400 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/register' });

    await user.type(screen.getByLabelText('Name'), 'Ada');
    await user.type(screen.getByLabelText('Email'), 'invalid@example.com');
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('returns to the originally requested page after login', async () => {
    server.use(
      http.get('*/api/v1/auth/me', () =>
        HttpResponse.json(
          { error: { code: 'UNAUTHENTICATED', message: 'Sign in' } },
          { status: 401 },
        ),
      ),
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json({
          data: { id: 'user-1', name: 'Rahul', email: 'rahul@example.com' },
        }),
      ),
    );
    const user = userEvent.setup();
    // Any page other than /projects (where login goes by default) shows that it came back.
    renderWithProviders(<App />, { route: '/no-such-page' });

    await screen.findByRole('heading', { name: 'Log in' });
    await user.type(screen.getByLabelText('Email'), 'rahul@example.com');
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('shows general login errors in an alert', async () => {
    server.use(
      signedOutMe(),
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json(
          { error: { code: 'UNAUTHENTICATED', message: 'Invalid email or password' } },
          { status: 401 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/login' });

    await user.type(screen.getByLabelText('Email'), 'rahul@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('clears the full query cache after logging out', async () => {
    let signedIn = true;
    server.use(
      http.get('*/api/v1/auth/me', () =>
        signedIn
          ? HttpResponse.json({
              data: { id: 'user-1', name: 'Rahul', email: 'rahul@example.com' },
            })
          : HttpResponse.json(
              { error: { code: 'UNAUTHENTICATED', message: 'Sign in' } },
              { status: 401 },
            ),
      ),
      http.post('*/api/v1/auth/logout', () => {
        signedIn = false;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const user = userEvent.setup();
    const { queryClient } = renderWithProviders(<App />, { route: '/projects' });
    queryClient.setQueryData(['projects', 'private'], ['previous-user-project']);

    await user.click(await screen.findByRole('button', { name: 'Log out' }));

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument();
    // The login page starts its own API status and session checks and loads the public demo
    // bridge, so only those queries may be in the cache, and the session check holds no user.
    // Nothing from the signed-in user is left.
    await waitFor(() =>
      expect(
        queryClient
          .getQueryCache()
          .getAll()
          .map((query) => query.queryKey)
          .filter(([first]) => !['health', 'auth', 'showcase'].includes(first)),
      ).toEqual([]),
    );
    expect(queryClient.getQueryData(['auth', 'me'])).toBeUndefined();
  });

  it('logs in as the demo user with one click', async () => {
    let sent;
    server.use(
      signedOutMe(),
      http.post('*/api/v1/auth/login', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({
          data: { id: 'demo', name: 'Demo User', email: DEMO_ACCOUNT.email },
        });
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/login' });

    await user.click(screen.getByRole('button', { name: 'Log in as the demo user' }));

    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument();
    expect(sent).toEqual({ email: DEMO_ACCOUNT.email, password: DEMO_ACCOUNT.password });
    expect(screen.getByText('Demo User')).toBeInTheDocument();
  });

  it('checks the sign-up form in the browser and sends nothing when it is invalid', async () => {
    let requests = 0;
    server.use(
      signedOutMe(),
      http.post('*/api/v1/auth/register', () => {
        requests += 1;
        return HttpResponse.json({ data: {} }, { status: 201 });
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/register' });

    await user.type(screen.getByLabelText('Name'), 'Ada');
    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.type(screen.getByLabelText('Password'), '12345');
    await user.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(await screen.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(requests).toBe(0);
  });

  it('sends the login email trimmed and lowercased', async () => {
    let sent;
    server.use(
      signedOutMe(),
      http.post('*/api/v1/auth/login', async ({ request }) => {
        sent = await request.json();
        return HttpResponse.json({
          data: { id: 'user-1', name: 'Rahul', email: 'rahul@example.com' },
        });
      }),
    );
    const user = userEvent.setup();
    renderWithProviders(<App />, { route: '/login' });

    await user.type(screen.getByLabelText('Email'), '  Rahul@Example.COM ');
    await user.type(screen.getByLabelText('Password'), 'secure-password');
    await user.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument();
    expect(sent).toEqual({ email: 'rahul@example.com', password: 'secure-password' });
  });

  it.each([
    ['/login', 'Log in'],
    ['/register', 'Create your account'],
  ])(
    'sends a signed-in user from %s to the projects page, showing the form while checking',
    async (route, heading) => {
      server.use(
        http.get('*/api/v1/auth/me', async () => {
          await new Promise((resolve) => setTimeout(resolve, 50));
          return HttpResponse.json({
            data: { id: 'user-1', name: 'Rahul', email: 'rahul@example.com' },
          });
        }),
      );

      renderWithProviders(<App />, { route });

      // No spinner while /me is loading: a signed-out visitor sees the form straight away.
      expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument();
      expect(await screen.findByRole('heading', { name: 'Projects' })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: heading })).not.toBeInTheDocument();
    },
  );
});
