import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import { useDeployments } from '../../api/deployments.js';
import { Pagination } from '../../components/Pagination.jsx';
import { Alert, Button, Card, SelectField, Spinner } from '../../components/ui/index.js';
import { DeploymentRow } from './DeploymentRow.jsx';
import { STATUS_OPTIONS } from './labels.js';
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
        {!isRecording && <Button onClick={() => setIsRecording(true)}>Record deployment</Button>}
      </div>

      {isRecording && (
        <RecordDeploymentForm project={project} onDone={() => setIsRecording(false)} />
      )}

      <div className="mb-4 flex flex-wrap gap-4">
        <SelectField
          label="Environment"
          value={filters.environment}
          options={[
            { value: '', label: 'All environments' },
            ...project.environments.map((env) => ({ value: env, label: env })),
          ]}
          onChange={(event) => updateParams({ environment: event.target.value, page: 1 })}
          className="w-48"
        />
        <SelectField
          label="Status"
          value={filters.status}
          options={[{ value: '', label: 'All statuses' }, ...STATUS_OPTIONS]}
          onChange={(event) => updateParams({ status: event.target.value, page: 1 })}
          className="w-48"
        />
      </div>

      {isPending && (
        <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
          <Spinner /> Loading deployments...
        </p>
      )}

      {error && (
        <Alert tone="error" title="Could not load deployments">
          {error.message}
        </Alert>
      )}

      {data && deployments.length === 0 && (
        <Card className="text-center">
          <h3 className="font-semibold">
            {isFiltered ? 'No deployments match these filters' : 'No deployments yet'}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {isFiltered
              ? 'Try another environment or status.'
              : 'Report them from CI with an API key from Settings, or record one by hand.'}
          </p>
        </Card>
      )}

      {deployments.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white px-4">
          <table className={`w-full text-left text-sm ${isPlaceholderData ? 'opacity-60' : ''}`}>
            <thead className="text-xs tracking-wide text-slate-500 uppercase">
              <tr>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Deployed
                </th>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Environment
                </th>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Status
                </th>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Commit
                </th>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Lead time
                </th>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Source
                </th>
                <th scope="col" className="py-3 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {deployments.map((deployment) => (
                <DeploymentRow key={deployment.id} projectId={project.id} deployment={deployment} />
              ))}
            </tbody>
          </table>
        </div>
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
