import { createDeploymentSchema } from '@bifrost/shared';
import { useState } from 'react';
import { useCreateDeployment } from '../../api/deployments.js';
import { fieldErrors, validationErrors } from '../../api/errors.js';
import {
  Alert,
  Button,
  Card,
  CheckboxField,
  SelectField,
  TextField,
} from '../../components/ui/index.js';
import { localInputToIso } from '../../lib/format.js';
import { defaultEnvironment, STATUS_OPTIONS } from './labels.js';

const optional = (value) => value.trim() || undefined;

/**
 * Records a deployment by hand, for teams that have not wired up CI yet or to fill a gap.
 * Checked in the browser with the same schema the API uses before anything is sent.
 */
export function RecordDeploymentForm({ project, onDone }) {
  const createDeployment = useCreateDeployment(project.id);
  const [clientErrors, setClientErrors] = useState({});

  const errors = { ...fieldErrors(createDeployment.error), ...clientErrors };
  const hasFieldErrors = Object.keys(errors).length > 0;

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = createDeploymentSchema.safeParse({
      environment: form.get('environment'),
      status: form.get('status'),
      commitSha: optional(form.get('commitSha')),
      ref: optional(form.get('ref')),
      url: optional(form.get('url')),
      committedAt: localInputToIso(form.get('committedAt')),
      deployedAt: localInputToIso(form.get('deployedAt')),
      isHotfix: form.get('isHotfix') === 'on',
    });

    if (!parsed.success) {
      setClientErrors(validationErrors(parsed.error));
      return;
    }
    setClientErrors({});
    createDeployment.mutate(parsed.data, { onSuccess: onDone });
  }

  return (
    <Card as="section" aria-labelledby="record-deployment-heading" className="mb-6">
      <h2 id="record-deployment-heading" className="text-lg font-semibold">
        Record a deployment
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Most deployments arrive from CI. Use this for one that was not reported.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Environment"
          name="environment"
          defaultValue={defaultEnvironment(project.environments)}
          options={project.environments.map((env) => ({ value: env, label: env }))}
          error={errors.environment}
        />
        <SelectField
          label="Status"
          name="status"
          defaultValue="success"
          options={STATUS_OPTIONS}
          error={errors.status}
        />
        <TextField label="Commit SHA (optional)" name="commitSha" error={errors.commitSha} />
        <TextField
          label="Branch or tag (optional)"
          name="ref"
          placeholder="main"
          error={errors.ref}
        />
        <TextField
          label="Committed at (optional)"
          name="committedAt"
          type="datetime-local"
          hint="Needed for lead time."
          error={errors.committedAt}
        />
        <TextField
          label="Deployed at"
          name="deployedAt"
          type="datetime-local"
          hint="Leave empty for now."
          error={errors.deployedAt}
        />
        <TextField
          label="Link (optional)"
          name="url"
          type="url"
          placeholder="https://github.com/acme/checkout/actions/runs/123"
          error={errors.url}
          className="sm:col-span-2"
        />
        <CheckboxField
          label="Hotfix"
          name="isHotfix"
          hint="An unplanned deployment to fix a problem. Counts towards the rework rate."
          className="sm:col-span-2"
        />

        {createDeployment.error && !hasFieldErrors && (
          <Alert tone="error" title="Could not record the deployment" className="sm:col-span-2">
            {createDeployment.error.message}
          </Alert>
        )}

        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" isLoading={createDeployment.isPending}>
            Record deployment
          </Button>
          <Button variant="secondary" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
