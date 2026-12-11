import { useHealth } from '../api/health.js';

// Shows whether the API and database are reachable. Also a working example of the
// three states every data-driven component handles: loading, error and success.
export function ApiStatus() {
  const { data, error, isPending } = useHealth();

  if (isPending) {
    return <StatusRow tone="pending" label="Checking the API..." />;
  }

  if (error) {
    return <StatusRow tone="error" label={`API unavailable: ${error.message}`} />;
  }

  return (
    <StatusRow tone="ok" label="API and database are ready" detail={`commit ${data.commit}`} />
  );
}

const DOT_COLORS = {
  pending: 'bg-slate-400',
  error: 'bg-red-500',
  ok: 'bg-emerald-500',
};

function StatusRow({ tone, label, detail }) {
  return (
    <div
      role="status"
      className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3"
    >
      <span className={`h-2.5 w-2.5 rounded-full ${DOT_COLORS[tone]}`} aria-hidden="true" />
      <span className="text-sm">{label}</span>
      {detail && <span className="ml-auto font-mono text-xs text-slate-500">{detail}</span>}
    </div>
  );
}
