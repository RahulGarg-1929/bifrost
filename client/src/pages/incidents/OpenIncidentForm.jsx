import { createIncidentSchema } from '@bifrost/shared';
import { useState } from 'react';
import { fieldErrors, validationErrors } from '../../api/errors.js';
import { useCreateIncident } from '../../api/incidents.js';
import { Alert, Button, Card, SelectField, TextField } from '../../components/ui/index.js';
import { localInputToIso } from '../../lib/format.js';
import { defaultEnvironment } from '../deployments/labels.js';
import { DeploymentPicker } from './DeploymentPicker.jsx';
import { SEVERITY_OPTIONS } from './labels.js';

const optional = (value) => value.trim() || undefined;

/** Records an incident: one that is happening now, or one that is already over. */
export function OpenIncidentForm({ project, onDone }) {
  const createIncident = useCreateIncident(project.id);
  const [environment, setEnvironment] = useState(defaultEnvironment(project.environments));
  const [deploymentId, setDeploymentId] = useState('');
  const [clientErrors, setClientErrors] = useState({});

  const errors = { ...fieldErrors(createIncident.error), ...clientErrors };
  const hasFieldErrors = Object.keys(errors).length > 0;

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = createIncidentSchema.safeParse({
      title: form.get('title'),
      severity: form.get('severity'),
      environment,
      description: optional(form.get('description')),
      startedAt: localInputToIso(form.get('startedAt')),
      resolvedAt: localInputToIso(form.get('resolvedAt')),
      causedByDeploymentId: deploymentId || undefined,
    });

    if (!parsed.success) {
      setClientErrors(validationErrors(parsed.error));
      return;
    }
    setClientErrors({});
    createIncident.mutate(parsed.data, { onSuccess: onDone });
  }

  return (
    <Card as="section" aria-labelledby="open-incident-heading" className="mb-6">
      <h2 id="open-incident-heading" className="text-lg font-semibold">
        Open an incident
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        A period when users were affected. Link the deployment that caused it, if you know it.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-4 sm:grid-cols-2">
        <TextField
          label="Title"
          name="title"
          placeholder="Checkout returns 500 for card payments"
          error={errors.title}
          className="sm:col-span-2"
          autoFocus
        />
        <SelectField
          label="Severity"
          name="severity"
          defaultValue="sev2"
          options={SEVERITY_OPTIONS}
          error={errors.severity}
        />
        <SelectField
          label="Environment"
          name="environment"
          value={environment}
          onChange={(event) => {
            setEnvironment(event.target.value);
            setDeploymentId('');
          }}
          options={project.environments.map((env) => ({ value: env, label: env }))}
          error={errors.environment}
        />
        <TextField
          label="Started at"
          name="startedAt"
          type="datetime-local"
          hint="Leave empty for now."
          error={errors.startedAt}
        />
        <TextField
          label="Resolved at (optional)"
          name="resolvedAt"
          type="datetime-local"
          hint="Only if it is already over."
          error={errors.resolvedAt}
        />
        <div className="sm:col-span-2">
          <DeploymentPicker
            projectId={project.id}
            environment={environment}
            value={deploymentId}
            onChange={setDeploymentId}
            error={errors.causedByDeploymentId}
          />
        </div>
        <TextField
          label="Description (optional)"
          name="description"
          multiline
          error={errors.description}
          className="sm:col-span-2"
        />

        {createIncident.error && !hasFieldErrors && (
          <Alert tone="error" title="Could not open the incident" className="sm:col-span-2">
            {createIncident.error.message}
          </Alert>
        )}

        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" isLoading={createIncident.isPending}>
            Open incident
          </Button>
          <Button variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
