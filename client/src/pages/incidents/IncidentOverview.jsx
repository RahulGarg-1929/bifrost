import { useState } from 'react';
import { useIncidentSummary, useUpdateIncident } from '../../api/incidents.js';
import { Alert, Badge, Button, useToast } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { formatDateTime, formatDuration, formatRelative } from '../../lib/format.js';
import { DeploymentPicker } from './DeploymentPicker.jsx';
import { SEVERITY_TONES } from './labels.js';

const ignore = () => undefined;

/**
 * The top of the incidents page: every open incident as an alarm with the two things it
 * needs (a cause and a resolution), then the last 30 days at a glance, by severity. After
 * incident.io's post-incident view. Shown above the unfiltered list.
 */
export function IncidentOverview({ projectId }) {
  const { data, error } = useIncidentSummary(projectId);
  if (error) {
    return (
      <Alert tone="error" title="Could not load the incident summary" className="mb-6">
        {error.message}
      </Alert>
    );
  }
  if (!data?.bySeverity) return null;
  const total = data.bySeverity.reduce((sum, row) => sum + row.count, 0);

  return (
    <div className="mb-6 space-y-4">
      {data.open.map((incident) => (
        <OpenIncident key={incident.id} projectId={projectId} incident={incident} />
      ))}
      {total > 0 && <AtAGlance summary={data} />}
    </div>
  );
}

function OpenIncident({ projectId, incident }) {
  const update = useUpdateIncident(projectId);
  const toast = useToast();
  const [isLinking, setIsLinking] = useState(false);
  const save = (changes, message) =>
    update.mutateAsync({ id: incident.id, changes }).then(() => toast.show(message), ignore);

  return (
    <section
      aria-label={`Open incident: ${incident.title}`}
      className="animate-unfold rounded-2xl border border-level-low/50 bg-gradient-to-r from-level-low/18 to-level-low/5 px-5 py-4"
    >
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        {/* The dot keeps pulsing until someone resolves it. */}
        <span
          aria-hidden="true"
          className="size-3 shrink-0 animate-ping-soft rounded-full bg-level-low text-level-low"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-wide text-level-low uppercase">
            Open · {incident.severity} · {incident.environment}
          </p>
          <h3 className="font-display text-lg font-bold tracking-tight text-fg">
            {incident.title}
          </h3>
          <p className="text-xs text-fg-subtle">
            Started{' '}
            <time dateTime={incident.startedAt} title={formatDateTime(incident.startedAt)}>
              {formatRelative(incident.startedAt)}
            </time>
            . Recovery time keeps counting until it is resolved.
            {!incident.causedByDeploymentId && ' No deployment is linked yet.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!incident.causedByDeploymentId && (
            <Button variant="secondary" size="sm" onClick={() => setIsLinking((open) => !open)}>
              Link a deployment
            </Button>
          )}
          <Button
            size="sm"
            isLoading={update.isPending}
            onClick={() => save({ resolvedAt: new Date().toISOString() }, 'Incident resolved')}
          >
            Mark resolved
          </Button>
        </div>
      </div>
      {isLinking && (
        <div className="mt-4 max-w-xl animate-unfold">
          <DeploymentPicker
            projectId={projectId}
            environment={incident.environment}
            value=""
            onChange={(deploymentId) =>
              deploymentId &&
              save({ causedByDeploymentId: deploymentId }, 'Deployment linked').then(() =>
                setIsLinking(false),
              )
            }
          />
        </div>
      )}
      {update.error && (
        <Alert tone="error" title="That did not work" className="mt-3">
          {update.error.message}
        </Alert>
      )}
    </section>
  );
}

function AtAGlance({ summary }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-card">
      <table className="w-full min-w-[32rem] text-left text-sm">
        <caption className="px-5 pt-4 pb-2 text-left font-display text-base font-bold text-fg">
          At a glance, last {summary.days} days
        </caption>
        <thead className="text-xs text-fg-subtle">
          <tr className="border-b border-line-subtle">
            {['Severity', 'Incidents', 'Open', 'Median time to resolve', 'From a deployment'].map(
              (label) => (
                <th key={label} scope="col" className="px-5 py-2 font-medium">
                  {label}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {summary.bySeverity.map((row) => (
            <tr key={row.severity} className="border-t border-line-subtle first:border-t-0">
              <th scope="row" className="px-5 py-2.5">
                <Badge tone={SEVERITY_TONES[row.severity]}>{row.severity.toUpperCase()}</Badge>
              </th>
              <td
                className={cx(
                  'px-5 py-2.5',
                  row.count ? 'font-display font-bold' : 'text-fg-faint',
                )}
              >
                {row.count}
              </td>
              <td
                className={cx('px-5 py-2.5', row.open ? 'font-semibold text-bad' : 'text-fg-faint')}
              >
                {row.open}
              </td>
              <td className="px-5 py-2.5 font-display font-bold">
                {row.medianRecoverySeconds === null ? (
                  <span className="font-sans font-normal text-fg-faint">—</span>
                ) : (
                  formatDuration(row.medianRecoverySeconds)
                )}
              </td>
              <td className="px-5 py-2.5 text-fg-subtle">
                {row.count ? `${row.fromDeployment} of ${row.count}` : '—'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
