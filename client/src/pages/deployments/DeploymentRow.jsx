import { useId, useState } from 'react';
import { useDeleteDeployment, useUpdateDeployment } from '../../api/deployments.js';
import { Alert, Badge, Button, CheckboxField, SelectField } from '../../components/ui/index.js';
import { formatDateTime, formatDuration, shortSha } from '../../lib/format.js';
import { SOURCE_LABELS, STATUS_LABELS, STATUS_OPTIONS, STATUS_TONES } from './labels.js';

const COLUMNS = 7;

/** One deployment in the table, with a details panel that opens underneath it. */
export function DeploymentRow({ projectId, deployment }) {
  const [isOpen, setIsOpen] = useState(false);
  const detailsId = useId();

  return (
    <>
      <tr className="border-t border-slate-100">
        <td className="py-3 pr-4 whitespace-nowrap">{formatDateTime(deployment.deployedAt)}</td>
        <td className="py-3 pr-4">{deployment.environment}</td>
        <td className="py-3 pr-4">
          <span className="flex flex-wrap gap-1">
            <Badge tone={STATUS_TONES[deployment.status]}>{STATUS_LABELS[deployment.status]}</Badge>
            {deployment.isHotfix && <Badge tone="indigo">Hotfix</Badge>}
          </span>
        </td>
        <td className="py-3 pr-4 font-mono text-xs">
          {deployment.commitSha ? shortSha(deployment.commitSha) : '—'}
        </td>
        <td className="py-3 pr-4">{formatDuration(deployment.leadTimeSeconds)}</td>
        <td className="py-3 pr-4 text-slate-600">{SOURCE_LABELS[deployment.source]}</td>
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
          <td colSpan={COLUMNS} className="bg-slate-50 px-4 py-4">
            <DeploymentDetails projectId={projectId} deployment={deployment} />
          </td>
        </tr>
      )}
    </>
  );
}

function DeploymentDetails({ projectId, deployment }) {
  const updateDeployment = useUpdateDeployment(projectId);
  const deleteDeployment = useDeleteDeployment(projectId);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const error = updateDeployment.error ?? deleteDeployment.error;

  const update = (changes) => updateDeployment.mutate({ id: deployment.id, changes });

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-slate-500">Commit</dt>
        <dd className="font-mono text-xs break-all">{deployment.commitSha ?? '—'}</dd>
        <dt className="text-slate-500">Branch or tag</dt>
        <dd>{deployment.ref ?? '—'}</dd>
        <dt className="text-slate-500">Committed at</dt>
        <dd>{formatDateTime(deployment.committedAt) || '—'}</dd>
        <dt className="text-slate-500">External ID</dt>
        <dd className="font-mono text-xs break-all">{deployment.externalId ?? '—'}</dd>
        <dt className="text-slate-500">Link</dt>
        <dd>
          {deployment.url ? (
            <a
              href={deployment.url}
              target="_blank"
              rel="noreferrer"
              className="text-indigo-600 hover:underline"
            >
              Open CI run
            </a>
          ) : (
            '—'
          )}
        </dd>
      </dl>

      <div className="space-y-4">
        <SelectField
          label="Status"
          value={deployment.status}
          options={STATUS_OPTIONS}
          disabled={updateDeployment.isPending}
          onChange={(event) => update({ status: event.target.value })}
          hint="Mark it rolled back or failed if it went wrong after it was reported."
        />
        <CheckboxField
          label="Hotfix"
          checked={deployment.isHotfix}
          disabled={updateDeployment.isPending}
          onChange={(event) => update({ isHotfix: event.target.checked })}
          hint="An unplanned fix. Counts towards the rework rate."
        />

        {error && (
          <Alert tone="error" title="That did not work">
            {error.message}
          </Alert>
        )}

        {isConfirmingDelete ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-slate-700">
              Delete this deployment? Incidents linked to it are kept but unlinked.
            </p>
            <Button
              variant="danger"
              size="sm"
              isLoading={deleteDeployment.isPending}
              onClick={() => deleteDeployment.mutate(deployment.id)}
            >
              Yes, delete
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setIsConfirmingDelete(false)}>
              Keep it
            </Button>
          </div>
        ) : (
          <Button variant="secondary" size="sm" onClick={() => setIsConfirmingDelete(true)}>
            Delete deployment
          </Button>
        )}
      </div>
    </div>
  );
}
