import { Plus, ShieldCheck } from 'lucide-react';
import { Fragment, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router';
import { useIncidents } from '../../api/incidents.js';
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
import { localMonth } from '../../lib/format.js';
import { IncidentOverview } from './IncidentOverview.jsx';
import { IncidentRow } from './IncidentRow.jsx';
import { INCIDENT_COLUMNS, SEVERITY_OPTIONS, STATUS_FILTER_OPTIONS } from './labels.js';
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
        {!isOpening && (
          <Button onClick={() => setIsOpening(true)}>
            <Plus aria-hidden="true" />
            Open incident
          </Button>
        )}
      </div>

      {isOpening && <OpenIncidentForm project={project} onDone={() => setIsOpening(false)} />}

      {!isFiltered && filters.page === 1 && <IncidentOverview projectId={project.id} />}

      {/* A compact filter bar: each select's "All ..." option already names it, so the
          labels are for screen readers only. */}
      <div className="mb-4 grid grid-cols-2 items-center gap-2 sm:flex sm:flex-wrap [&_label]:sr-only [&>div>div]:mt-0">
        <SelectField
          label="Status"
          value={filters.status}
          options={STATUS_FILTER_OPTIONS}
          onChange={(event) => updateParams({ status: event.target.value, page: 1 })}
          className="sm:w-44"
        />
        <SelectField
          label="Severity"
          value={filters.severity}
          options={[{ value: '', label: 'All severities' }, ...SEVERITY_OPTIONS]}
          onChange={(event) => updateParams({ severity: event.target.value, page: 1 })}
          className="sm:w-44"
        />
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
        {isFiltered && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => updateParams({ status: '', severity: '', environment: '', page: 1 })}
          >
            Clear filters
          </Button>
        )}
      </div>

      {error && (
        <Alert tone="error" title="Could not load incidents">
          {error.message}
        </Alert>
      )}

      {data && incidents.length === 0 && (
        <Card className="flex flex-col items-center px-6 py-12 text-center">
          <span className="grid size-11 place-items-center rounded-xl border border-line-strong bg-subtle text-ok shadow-card">
            <ShieldCheck aria-hidden="true" className="size-5" />
          </span>
          <h3 className="mt-4 font-semibold text-fg">
            {isFiltered ? 'No incidents match these filters' : 'No incidents recorded'}
          </h3>
          <p className="mt-1 max-w-sm text-sm text-fg-subtle">
            {isFiltered
              ? 'Try another status, severity or environment.'
              : 'When something breaks for users, open an incident and link the deployment that caused it.'}
          </p>
        </Card>
      )}

      {(isPending || incidents.length > 0) && (
        <TableShell label="Incidents" isStale={isPlaceholderData}>
          <thead>
            <tr>
              <Th>Started</Th>
              <Th>Title</Th>
              <Th>Severity</Th>
              <Th className="hidden md:table-cell">Environment</Th>
              <Th className="hidden sm:table-cell">Status</Th>
              <Th>
                <span className="sr-only">Actions</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {isPending ? (
              <SkeletonRows columns={INCIDENT_COLUMNS} />
            ) : (
              incidents.map((incident, index) => (
                <Fragment key={incident.id}>
                  {localMonth(incident.startedAt) !==
                    localMonth(incidents[index - 1]?.startedAt ?? 0) && (
                    <DayRow date={incident.startedAt} columns={INCIDENT_COLUMNS} unit="month" />
                  )}
                  <IncidentRow projectId={project.id} incident={incident} />
                </Fragment>
              ))
            )}
          </tbody>
        </TableShell>
      )}
      {isPending && (
        <p role="status" className="sr-only">
          Loading incidents...
        </p>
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
