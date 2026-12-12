import { useHealth } from '../api/health.js';
import { shortSha } from '../lib/format.js';
import { StatusDot } from './ui/index.js';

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

  // The server reports the full SHA in production ("local" in development); 7 characters is
  // what GitHub shows, and the full SHA stays in the tooltip.
  return (
    <StatusRow
      tone="ok"
      label="API and database are ready"
      detail={`commit ${shortSha(data.commit)}`}
      title={data.commit}
    />
  );
}

const DOT_TONES = {
  pending: 'idle',
  error: 'bad',
  ok: 'ok',
};

function StatusRow({ tone, label, detail, title }) {
  return (
    <div role="status" className="flex items-start gap-2 text-xs text-fg-subtle">
      <StatusDot tone={DOT_TONES[tone]} pulse={tone === 'pending'} className="mt-1" />
      <div className="min-w-0 leading-snug">
        <p>{label}</p>
        {detail && (
          <p className="font-mono text-[11px] text-fg-faint" title={title}>
            {detail}
          </p>
        )}
      </div>
    </div>
  );
}
