import { ChevronDown, CircleCheck } from 'lucide-react';
import { useId, useState } from 'react';
import { useDeployment } from '../../api/deployments.js';
import { useDeleteIncident, useUpdateIncident } from '../../api/incidents.js';
import { Alert, Badge, Button, StatusDot, Td, useToast } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { formatDateTime, formatDuration, formatTime, shortSha } from '../../lib/format.js';
import { STATUS_LABELS } from '../deployments/labels.js';
import { DeploymentPicker } from './DeploymentPicker.jsx';
import { INCIDENT_COLUMNS, SEVERITY_LABELS, SEVERITY_TONES } from './labels.js';

// The mutation's own error state shows the message next to the row.
const ignore = () => undefined;

/** One incident in the table, with a details panel that opens underneath it. */
export function IncidentRow({ projectId, incident }) {
  const [isOpen, setIsOpen] = useState(false);
  const detailsId = useId();
  const isResolved = incident.status === 'resolved';

  return (
    <>
      <tr
        className={cx(
          'border-t border-line-subtle transition-colors hover:bg-subtle/50',
          isOpen && 'bg-subtle/50',
        )}
      >
        <Td className="whitespace-nowrap">
          <time
            dateTime={incident.startedAt}
            title={formatDateTime(incident.startedAt)}
            className="text-fg-secondary"
          >
            {formatTime(incident.startedAt)}
          </time>
        </Td>
        <Td className="min-w-48 font-medium text-fg">{incident.title}</Td>
        <Td>
          <Badge tone={SEVERITY_TONES[incident.severity]}>{incident.severity.toUpperCase()}</Badge>
        </Td>
        <Td className="hidden md:table-cell">
          <span className="rounded-md border border-line px-1.5 py-0.5 font-mono text-[11px] text-fg-subtle">
            {incident.environment}
          </span>
        </Td>
        <Td className="whitespace-nowrap">
          {isResolved ? (
            <span className="flex items-center gap-1.5 text-fg-subtle">
              <CircleCheck aria-hidden="true" className="size-3.5 text-ok" />
              Resolved after {formatDuration(incident.durationSeconds)}
            </span>
          ) : (
            <span className="flex items-center gap-2 font-medium text-bad">
              <StatusDot tone="bad" pulse />
              Open
            </span>
          )}
        </Td>
        <Td className="text-right">
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={isOpen}
            aria-controls={detailsId}
            onClick={() => setIsOpen((open) => !open)}
          >
            {isOpen ? 'Close' : 'Details'}
            <ChevronDown
              aria-hidden="true"
              className={cx('transition-transform duration-200', isOpen && 'rotate-180')}
            />
          </Button>
        </Td>
      </tr>
      {isOpen && (
        <tr id={detailsId}>
          <td colSpan={INCIDENT_COLUMNS} className="animate-enter bg-subtle/50 px-5 pt-2 pb-5">
            <IncidentDetails projectId={projectId} incident={incident} />
          </td>
        </tr>
      )}
    </>
  );
}

function IncidentDetails({ projectId, incident }) {
  const updateIncident = useUpdateIncident(projectId);
  const deleteIncident = useDeleteIncident(projectId);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const error = updateIncident.error ?? deleteIncident.error;
  const isResolved = incident.status === 'resolved';

  const toast = useToast();

  // mutateAsync, not mutate(..., { onSuccess }): the row can unmount before that callback
  // runs (a delete removes it, an update can move it out of the current filter), and
  // TanStack Query skips per-call callbacks of an unmounted component. An error shows inline.
  const update = (changes) =>
    updateIncident
      .mutateAsync({ id: incident.id, changes })
      .then(() => toast.show('Incident updated'), ignore);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="space-y-3 text-sm">
        <p className="text-fg-secondary">
          {SEVERITY_LABELS[incident.severity]} in {incident.environment}.
        </p>
        {incident.description && (
          <p className="whitespace-pre-line text-fg-secondary">{incident.description}</p>
        )}
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
          <dt className="text-fg-subtle">Started</dt>
          <dd>{formatDateTime(incident.startedAt)}</dd>
          <dt className="text-fg-subtle">Resolved</dt>
          <dd>{isResolved ? formatDateTime(incident.resolvedAt) : 'Not yet'}</dd>
          <dt className="text-fg-subtle">Users affected for</dt>
          <dd>{isResolved ? formatDuration(incident.durationSeconds) : 'Still going'}</dd>
        </dl>
        <LinkedDeployment projectId={projectId} deploymentId={incident.causedByDeploymentId} />
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {isResolved ? (
            <Button
              variant="secondary"
              size="sm"
              isLoading={updateIncident.isPending}
              onClick={() => update({ resolvedAt: null })}
            >
              Reopen
            </Button>
          ) : (
            <Button
              size="sm"
              isLoading={updateIncident.isPending}
              onClick={() => update({ resolvedAt: new Date().toISOString() })}
            >
              Resolve now
            </Button>
          )}
        </div>

        <DeploymentPicker
          projectId={projectId}
          environment={incident.environment}
          value={incident.causedByDeploymentId ?? ''}
          onChange={(deploymentId) => update({ causedByDeploymentId: deploymentId || null })}
        />

        {error && (
          <Alert tone="error" title="That did not work">
            {error.message}
          </Alert>
        )}

        {isConfirmingDelete ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-fg-secondary">
              Delete this incident? This cannot be undone.
            </p>
            <Button
              variant="danger"
              size="sm"
              isLoading={deleteIncident.isPending}
              onClick={() =>
                deleteIncident
                  .mutateAsync(incident.id)
                  .then(() => toast.show('Incident deleted'), ignore)
              }
            >
              Yes, delete
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setIsConfirmingDelete(false)}>
              Keep it
            </Button>
          </div>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => setIsConfirmingDelete(true)}>
            Delete incident
          </Button>
        )}
      </div>
    </div>
  );
}

function LinkedDeployment({ projectId, deploymentId }) {
  const { data: deployment, isPending, error } = useDeployment(projectId, deploymentId);

  if (!deploymentId) {
    return (
      <p className="text-fg-subtle">
        No deployment linked, so it does not count as a failed change.
      </p>
    );
  }
  if (isPending) return <p className="text-fg-subtle">Loading the linked deployment...</p>;
  if (error) return <p className="text-fg-subtle">The linked deployment could not be loaded.</p>;

  return (
    <p className="text-fg-secondary">
      Caused by the deployment of{' '}
      <span className="font-mono text-xs">
        {shortSha(deployment.commitSha) || 'unknown commit'}
      </span>{' '}
      on {formatDateTime(deployment.deployedAt)} ({STATUS_LABELS[deployment.status].toLowerCase()}).
    </p>
  );
}
