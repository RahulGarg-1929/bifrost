import { useHealth } from '../api/health.js';

// Shows whether the API and database are reachable, and which commit is running. Also a
// working example of the three states every data-driven component handles: loading, error
// and success. On the free hosting plan the first request after a quiet spell wakes the
// server, so "Checking the API..." can show for a while.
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
    <div role="status" className="flex items-center gap-2 text-xs text-slate-500">
      <span className={`h-2 w-2 rounded-full ${DOT_COLORS[tone]}`} aria-hidden="true" />
      <span>{label}</span>
      {detail && <span className="font-mono">· {detail}</span>}
    </div>
  );
}
