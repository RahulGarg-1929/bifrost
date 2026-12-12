import { useId, useState } from 'react';
import { useDeployment } from '../../api/deployments.js';
import { useDeleteIncident, useUpdateIncident } from '../../api/incidents.js';
import { Alert, Badge, Button } from '../../components/ui/index.js';
import { formatDateTime, formatDuration, shortSha } from '../../lib/format.js';
import { STATUS_LABELS } from '../deployments/labels.js';
import { DeploymentPicker } from './DeploymentPicker.jsx';
import { SEVERITY_LABELS, SEVERITY_TONES } from './labels.js';

const COLUMNS = 6;

/** One incident in the table, with a details panel that opens underneath it. */
export function IncidentRow({ projectId, incident }) {
  const [isOpen, setIsOpen] = useState(false);
  const detailsId = useId();
  const isResolved = incident.status === 'resolved';

  return (
    <>
      <tr className="border-t border-line-subtle">
        <td className="py-3 pr-4 whitespace-nowrap">{formatDateTime(incident.startedAt)}</td>
        <td className="py-3 pr-4 font-medium text-fg">{incident.title}</td>
        <td className="py-3 pr-4">
          <Badge tone={SEVERITY_TONES[incident.severity]}>{incident.severity.toUpperCase()}</Badge>
        </td>
        <td className="py-3 pr-4">{incident.environment}</td>
        <td className="py-3 pr-4 whitespace-nowrap">
          {isResolved ? (
            <span className="text-fg-muted">
              Resolved after {formatDuration(incident.durationSeconds)}
            </span>
          ) : (
            <Badge tone="red">Open</Badge>
          )}
        </td>
        <td className="py-3 text-right">
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={isOpen}
            aria-controls={detailsId}
            onClick={() => setIsOpen((open) => !open)}
          >
            {isOpen ? 'Close' : 'Details'}
          </Button>
        </td>
      </tr>
      {isOpen && (
        <tr id={detailsId}>
          <td colSpan={COLUMNS} className="bg-subtle px-4 py-4">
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

  const update = (changes) => updateIncident.mutate({ id: incident.id, changes });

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
              onClick={() => deleteIncident.mutate(incident.id)}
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
