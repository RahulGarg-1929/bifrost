import { CircleCheck } from 'lucide-react';
import { useId, useState } from 'react';
import { useDeployment } from '../../api/deployments.js';
import { useDeleteIncident, useUpdateIncident } from '../../api/incidents.js';
import {
  Alert,
  Badge,
  Button,
  RowToggle,
  StatusDot,
  Td,
  useToast,
} from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import {
  formatDateTime,
  formatDuration,
  formatShortDay,
  formatTime,
  shortSha,
} from '../../lib/format.js';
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
          'group border-t border-line-subtle transition-colors hover:bg-subtle/50',
          isOpen && 'bg-subtle/50',
          // An open incident is the one thing on this page that needs someone: a red edge
          // marks its row even where the status column is off screen.
          !isResolved && 'shadow-[inset_2px_0_0_0_var(--color-bad)]',
        )}
      >
        <Td className="whitespace-nowrap">
          {/* Day and time side by side, or stacked on a phone where the title needs the room. */}
          <time
            dateTime={incident.startedAt}
            title={formatDateTime(incident.startedAt)}
            className="flex flex-col text-fg-secondary sm:flex-row sm:gap-1.5"
          >
            <span>{formatShortDay(incident.startedAt)}</span>
            <span className="text-xs text-fg-subtle sm:text-sm">
              {formatTime(incident.startedAt)}
            </span>
          </time>
        </Td>
        <Td className="min-w-40 font-medium text-fg">
          <span>{incident.title}</span>
          {/* The status column is hidden on a phone, so its state sits under the title. */}
          <span className="mt-0.5 block text-xs font-normal sm:hidden">
            <IncidentStatus incident={incident} compact />
          </span>
        </Td>
        <Td>
          <Badge tone={SEVERITY_TONES[incident.severity]}>{incident.severity.toUpperCase()}</Badge>
        </Td>
        <Td className="hidden text-fg-subtle md:table-cell">{incident.environment}</Td>
        <Td className="hidden whitespace-nowrap sm:table-cell">
          <IncidentStatus incident={incident} />
        </Td>
        <Td className="text-right">
          <RowToggle
            isOpen={isOpen}
            controls={detailsId}
            onToggle={() => setIsOpen((open) => !open)}
          />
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

/**
 * "Open" with a live red dot, or how long it took to resolve. `compact` is the shorter
 * wording that fits under a title on a phone.
 */
function IncidentStatus({ incident, compact = false }) {
  return incident.status === 'resolved' ? (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-fg-subtle">
      <CircleCheck aria-hidden="true" className="size-3.5 text-ok" />
      {compact ? 'Resolved in' : 'Resolved after'} {formatDuration(incident.durationSeconds)}
    </span>
  ) : (
    <span className="inline-flex items-center gap-2 font-medium text-bad">
      <StatusDot tone="bad" pulse />
      Open
    </span>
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
