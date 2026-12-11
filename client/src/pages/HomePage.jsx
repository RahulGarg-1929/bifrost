import { ApiStatus } from '../components/ApiStatus.jsx';

export function HomePage() {
  return (
    <section className="max-w-2xl">
      <h1 className="text-3xl font-semibold tracking-tight">Bifrost</h1>
      <p className="mt-2 text-slate-600">
        The bridge from commit to production. Track the DORA delivery metrics of every project,
        straight from your CI pipeline.
      </p>
      <div className="mt-8">
        <ApiStatus />
      </div>
    </section>
  );
}
