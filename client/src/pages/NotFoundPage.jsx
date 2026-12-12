import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <section className="py-16 text-center">
      <title>Page not found · Bifrost</title>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-fg-muted">The page you asked for does not exist.</p>
      <Link to="/" className="mt-6 inline-block text-sm font-medium text-link hover:underline">
        Back to home
      </Link>
    </section>
  );
}
