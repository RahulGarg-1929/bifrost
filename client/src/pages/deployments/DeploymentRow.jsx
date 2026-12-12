import { Bot, GitCommitHorizontal, Hand } from 'lucide-react';
import { useId, useState } from 'react';
import { useDeleteDeployment, useUpdateDeployment } from '../../api/deployments.js';
import {
  Alert,
  Badge,
  Button,
  CheckboxField,
  RowToggle,
  SelectField,
  StatusDot,
  Td,
  Tooltip,
  useToast,
} from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { formatDateTime, formatRelative, formatTime, shortSha } from '../../lib/format.js';
import { DeploymentStory } from './DeploymentStory.jsx';
import { LeadTimeBar } from './LeadTimeBar.jsx';
import { DEPLOYMENT_COLUMNS, SOURCE_LABELS, STATUS_LABELS, STATUS_OPTIONS } from './labels.js';

// The mutation's own error state shows the message next to the row.
const ignore = () => undefined;

const STATUS_DOTS = { success: 'ok', failed: 'bad', rolled_back: 'warn' };
const SOURCE_ICONS = { ci: Bot, manual: Hand };

/** One deployment in the table, with a details panel that opens underneath it. */
export function DeploymentRow({ projectId, deployment }) {
  const [isOpen, setIsOpen] = useState(false);
  const detailsId = useId();

  return (
    <>
      <tr
        className={cx(
          'group border-t border-line-subtle transition-colors hover:bg-subtle/50',
          isOpen && 'bg-subtle/50',
        )}
      >
        <Td>
          <span className="flex items-center gap-2 whitespace-nowrap">
            <StatusDot tone={STATUS_DOTS[deployment.status]} />
            {/* Most deployments succeed: those stay quiet so the failures stand out. */}
            <span
              className={deployment.status === 'success' ? 'text-fg-subtle' : 'font-medium text-fg'}
            >
              {STATUS_LABELS[deployment.status]}
            </span>
            {deployment.causedIncidents > 0 && (
              <Badge tone="red">
                Caused{' '}
                {deployment.causedIncidents === 1
                  ? 'an incident'
                  : `${deployment.causedIncidents} incidents`}
              </Badge>
            )}
            {/* Violet: the one colour that is not a DORA level. */}
            {deployment.isHotfix && <Badge tone="violet">Hotfix</Badge>}
          </span>
        </Td>
        <Td>
          {deployment.commitSha ? (
            <span className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 font-mono text-xs text-fg-secondary">
                <GitCommitHorizontal
                  aria-hidden="true"
                  className="hidden size-3.5 text-fg-faint sm:block"
                />
                {shortSha(deployment.commitSha)}
              </span>
              {deployment.ref && (
                <span className="hidden max-w-40 truncate font-mono text-xs text-fg-faint lg:inline">
                  {deployment.ref}
                </span>
              )}
            </span>
          ) : (
            <span className="text-fg-faint">—</span>
          )}
        </Td>
        <Td className="hidden text-fg-subtle sm:table-cell">{deployment.environment}</Td>
        <Td className="whitespace-nowrap">
          <Tooltip content={formatRelative(deployment.deployedAt)}>
            <time
              dateTime={deployment.deployedAt}
              title={formatDateTime(deployment.deployedAt)}
              className="text-fg-secondary"
            >
              {formatTime(deployment.deployedAt)}
            </time>
          </Tooltip>
        </Td>
        <Td className="hidden whitespace-nowrap text-fg-secondary md:table-cell">
          <LeadTimeBar seconds={deployment.leadTimeSeconds} />
        </Td>
        <Td className="hidden text-fg-subtle lg:table-cell">
          <span className="flex items-center gap-1.5">
            <SourceIcon source={deployment.source} />
            {SOURCE_LABELS[deployment.source]}
          </span>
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
          <td colSpan={DEPLOYMENT_COLUMNS} className="animate-unfold bg-subtle/50 px-5 pt-3 pb-5">
            <DeploymentStory projectId={projectId} deployment={deployment} />
            <div className="mt-5 border-t border-line-subtle pt-4">
              <DeploymentDetails projectId={projectId} deployment={deployment} />
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function SourceIcon({ source }) {
  const Icon = SOURCE_ICONS[source];
  return Icon ? <Icon aria-hidden="true" className="size-3.5 text-fg-faint" /> : null;
}

function DeploymentDetails({ projectId, deployment }) {
  const updateDeployment = useUpdateDeployment(projectId);
  const deleteDeployment = useDeleteDeployment(projectId);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const error = updateDeployment.error ?? deleteDeployment.error;

  const toast = useToast();

  // mutateAsync, not mutate(..., { onSuccess }): the row can unmount before that callback
  // runs (a delete removes it, an update can move it out of the current filter), and
  // TanStack Query skips per-call callbacks of an unmounted component. An error shows inline.
  const update = (changes) =>
    updateDeployment
      .mutateAsync({ id: deployment.id, changes })
      .then(() => toast.show('Deployment updated'), ignore);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-fg-subtle">Commit</dt>
        <dd className="font-mono text-xs break-all">{deployment.commitSha ?? '—'}</dd>
        <dt className="text-fg-subtle">Branch or tag</dt>
        <dd>{deployment.ref ?? '—'}</dd>
        <dt className="text-fg-subtle">Committed at</dt>
        <dd>{formatDateTime(deployment.committedAt) || '—'}</dd>
        <dt className="text-fg-subtle">External ID</dt>
        <dd className="font-mono text-xs break-all">{deployment.externalId ?? '—'}</dd>
        <dt className="text-fg-subtle">Link</dt>
        <dd>
          {deployment.url ? (
            <a
              href={deployment.url}
              target="_blank"
              rel="noreferrer"
              className="text-link hover:underline"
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
            <p className="text-sm text-fg-secondary">
              Delete this deployment? Incidents linked to it are kept but unlinked.
            </p>
            <Button
              variant="danger"
              size="sm"
              isLoading={deleteDeployment.isPending}
              onClick={() =>
                deleteDeployment
                  .mutateAsync(deployment.id)
                  .then(() => toast.show('Deployment deleted'), ignore)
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
            Delete deployment
          </Button>
        )}
      </div>
    </div>
  );
}
