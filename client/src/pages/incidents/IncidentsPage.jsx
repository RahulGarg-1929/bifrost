import { useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import { useIncidents } from '../../api/incidents.js';
import { Pagination } from '../../components/Pagination.jsx';
import { Alert, Button, Card, SelectField, Spinner } from '../../components/ui/index.js';
import { IncidentRow } from './IncidentRow.jsx';
import { SEVERITY_OPTIONS, STATUS_FILTER_OPTIONS } from './labels.js';
import { OpenIncidentForm } from './OpenIncidentForm.jsx';

const PAGE_SIZE = 20;

/** The project's incidents, newest first, with filters and paging kept in the URL. */
export function IncidentsPage() {
  const { project } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isOpening, setIsOpening] = useState(false);

  const filters = {
    status: searchParams.get('status') ?? '',
    severity: searchParams.get('severity') ?? '',
    environment: searchParams.get('environment') ?? '',
    page: Math.max(1, Number(searchParams.get('page')) || 1),
    limit: PAGE_SIZE,
  };
  const { data, error, isPending, isPlaceholderData } = useIncidents(project.id, filters);
  const incidents = data?.data ?? [];
  const isFiltered = Boolean(filters.status || filters.severity || filters.environment);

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
    <section aria-labelledby="incidents-heading">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <h2 id="incidents-heading" className="text-lg font-semibold">
          Incidents
        </h2>
        {!isOpening && <Button onClick={() => setIsOpening(true)}>Open incident</Button>}
      </div>

      {isOpening && <OpenIncidentForm project={project} onDone={() => setIsOpening(false)} />}

      <div className="mb-4 flex flex-wrap gap-4">
        <SelectField
          label="Status"
          value={filters.status}
          options={STATUS_FILTER_OPTIONS}
          onChange={(event) => updateParams({ status: event.target.value, page: 1 })}
          className="w-48"
        />
        <SelectField
          label="Severity"
          value={filters.severity}
          options={[{ value: '', label: 'All severities' }, ...SEVERITY_OPTIONS]}
          onChange={(event) => updateParams({ severity: event.target.value, page: 1 })}
          className="w-48"
        />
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
      </div>

      {isPending && (
        <p role="status" className="flex items-center gap-2 text-sm text-slate-600">
          <Spinner /> Loading incidents...
        </p>
      )}

      {error && (
        <Alert tone="error" title="Could not load incidents">
          {error.message}
        </Alert>
      )}

      {data && incidents.length === 0 && (
        <Card className="text-center">
          <h3 className="font-semibold">
            {isFiltered ? 'No incidents match these filters' : 'No incidents recorded'}
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {isFiltered
              ? 'Try another status, severity or environment.'
              : 'When something breaks for users, open an incident and link the deployment that caused it.'}
          </p>
        </Card>
      )}

      {incidents.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white px-4">
          <table className={`w-full text-left text-sm ${isPlaceholderData ? 'opacity-60' : ''}`}>
            <thead className="text-xs tracking-wide text-slate-500 uppercase">
              <tr>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Started
                </th>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Title
                </th>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Severity
                </th>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Environment
                </th>
                <th scope="col" className="py-3 pr-4 font-medium">
                  Status
                </th>
                <th scope="col" className="py-3 font-medium">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {incidents.map((incident) => (
                <IncidentRow key={incident.id} projectId={project.id} incident={incident} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination
        meta={data?.meta}
        noun="incidents"
        isLoading={isPlaceholderData}
        onPageChange={(page) => updateParams({ page })}
      />
    </section>
  );
}
