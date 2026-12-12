import { Plus, Rocket } from 'lucide-react';
import { Fragment, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import { useDeployments } from '../../api/deployments.js';
import { Pagination } from '../../components/Pagination.jsx';
import {
  Alert,
  Button,
  Card,
  DayRow,
  SelectField,
  SkeletonRows,
  TableShell,
  Th,
} from '../../components/ui/index.js';
import { localDay } from '../../lib/format.js';
import { DeploymentRow } from './DeploymentRow.jsx';
import { DEPLOYMENT_COLUMNS, STATUS_OPTIONS } from './labels.js';
import { RecordDeploymentForm } from './RecordDeploymentForm.jsx';

const PAGE_SIZE = 20;

/**
 * Every deployment of the project, newest first. Filters and the page number live in the
 * URL (?environment=production&status=failed&page=2), so a filtered view can be shared
 * and survives a reload.
 */
export function DeploymentsPage() {
  const { project } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isRecording, setIsRecording] = useState(false);

  const filters = {
    environment: searchParams.get('environment') ?? '',
    status: searchParams.get('status') ?? '',
    page: Math.max(1, Number(searchParams.get('page')) || 1),
    limit: PAGE_SIZE,
  };
  const { data, error, isPending, isPlaceholderData } = useDeployments(project.id, filters);
  const deployments = data?.data ?? [];
  const isFiltered = Boolean(filters.environment || filters.status);

  function updateParams(changes) {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value && !(key === 'page' && value === 1)) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });
  }

  return (
    <section aria-labelledby="deployments-heading">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <h2 id="deployments-heading" className="text-lg font-semibold">
          Deployments
        </h2>
        {!isRecording && (
          <Button onClick={() => setIsRecording(true)}>
            <Plus aria-hidden="true" />
            Record deployment
          </Button>
        )}
      </div>

      {isRecording && (
        <RecordDeploymentForm project={project} onDone={() => setIsRecording(false)} />
      )}

      {/* A compact filter bar: each select's "All ..." option already names it, so the
          labels are for screen readers only. */}
      <div className="mb-4 grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap [&_label]:sr-only [&>div>div]:mt-0">
        <SelectField
          label="Environment"
          value={filters.environment}
          options={[
            { value: '', label: 'All environments' },
            ...project.environments.map((env) => ({ value: env, label: env })),
          ]}
          onChange={(event) => updateParams({ environment: event.target.value, page: 1 })}
          className="sm:w-44"
        />
        <SelectField
          label="Status"
          value={filters.status}
          options={[{ value: '', label: 'All statuses' }, ...STATUS_OPTIONS]}
          onChange={(event) => updateParams({ status: event.target.value, page: 1 })}
          className="sm:w-44"
        />
        {isFiltered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => updateParams({ environment: '', status: '', page: 1 })}
          >
            Clear filters
          </Button>
        )}
      </div>

      {error && (
        <Alert tone="error" title="Could not load deployments">
          {error.message}
        </Alert>
      )}

      {data && deployments.length === 0 && (
        <Card className="flex flex-col items-center px-6 py-12 text-center">
          <span className="grid size-11 place-items-center rounded-xl border border-line-strong bg-subtle text-fg-muted shadow-card">
            <Rocket aria-hidden="true" className="size-5" />
          </span>
          <h3 className="mt-4 font-semibold text-fg">
            {isFiltered ? 'No deployments match these filters' : 'No deployments yet'}
          </h3>
          <p className="mt-1 max-w-sm text-sm text-fg-subtle">
            {isFiltered
              ? 'Try another environment or status.'
              : 'Report them from CI with an API key from Settings, or record one by hand.'}
          </p>
        </Card>
      )}

      {(isPending || deployments.length > 0) && (
        <TableShell label="Deployments" isStale={isPlaceholderData}>
          <thead>
            <tr>
              <Th>Status</Th>
              <Th>Commit</Th>
              <Th className="hidden sm:table-cell">Environment</Th>
              <Th>Deployed</Th>
              <Th className="hidden md:table-cell">Lead time</Th>
              <Th className="hidden lg:table-cell">Source</Th>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {isPending ? (
              <SkeletonRows columns={DEPLOYMENT_COLUMNS} />
            ) : (
              deployments.map((deployment, index) => (
                <Fragment key={deployment.id}>
                  {/* Newest first, so a new day starts whenever the date changes. */}
                  {localDay(deployment.deployedAt) !==
                    localDay(deployments[index - 1]?.deployedAt ?? 0) && (
                    <DayRow date={deployment.deployedAt} columns={DEPLOYMENT_COLUMNS} />
                  )}
                  <DeploymentRow projectId={project.id} deployment={deployment} />
                </Fragment>
              ))
            )}
          </tbody>
        </TableShell>
      )}
      {isPending && (
        <p role="status" className="sr-only">
          Loading deployments...
        </p>
      )}

      <Pagination
        meta={data?.meta}
        noun="deployments"
        isLoading={isPlaceholderData}
        onPageChange={(page) => updateParams({ page })}
      />
    </section>
  );
}
