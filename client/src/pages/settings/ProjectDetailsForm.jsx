import { updateProjectSchema } from '@bifrost/shared';
import { useState } from 'react';
import { fieldErrors, listFieldError, validationErrors } from '../../api/errors.js';
import { useUpdateProject } from '../../api/projects.js';
import { Alert, Button, Card, TextField } from '../../components/ui/index.js';
import { parseEnvironments } from '../projects/environments.js';
import { changedFields } from './changedFields.js';

/** Edits a project's name, slug, description, repository link and environments. */
export function ProjectDetailsForm({ project }) {
  const updateProject = useUpdateProject(project.id);
  const [clientErrors, setClientErrors] = useState({});
  const [notice, setNotice] = useState(null);

  const errors = { ...fieldErrors(updateProject.error), ...clientErrors };
  const hasFieldErrors = Object.keys(errors).length > 0;

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    // An emptied optional field is sent as null, which clears it on the server.
    const changes = changedFields(project, {
      name: form.get('name').trim(),
      slug: form.get('slug').trim().toLowerCase(),
      description: form.get('description').trim() || null,
      repoUrl: form.get('repoUrl').trim() || null,
      environments: parseEnvironments(form.get('environments')),
    });

    setNotice(null);
    if (Object.keys(changes).length === 0) {
      setClientErrors({});
      setNotice('Nothing has changed.');
      return;
    }
    const parsed = updateProjectSchema.safeParse(changes);
    if (!parsed.success) {
      setClientErrors(validationErrors(parsed.error));
      return;
    }
    setClientErrors({});
    updateProject.mutate(parsed.data, { onSuccess: () => setNotice('Saved.') });
  }

  return (
    <Card as="section" aria-labelledby="details-heading">
      <h2 id="details-heading" className="text-lg font-semibold">
        Project details
      </h2>

      <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-4 sm:grid-cols-2">
        <TextField label="Name" name="name" defaultValue={project.name} error={errors.name} />
        <TextField
          label="Slug"
          name="slug"
          defaultValue={project.slug}
          hint="Links use the project id, so changing this breaks nothing."
          error={errors.slug}
        />
        <TextField
          label="Description (optional)"
          name="description"
          defaultValue={project.description ?? ''}
          error={errors.description}
          className="sm:col-span-2"
        />
        <TextField
          label="Repository URL (optional)"
          name="repoUrl"
          type="url"
          defaultValue={project.repoUrl ?? ''}
          error={errors.repoUrl}
        />
        <TextField
          label="Environments"
          name="environments"
          defaultValue={project.environments.join(', ')}
          hint="Comma separated. Removing one keeps its deployments and incidents."
          error={listFieldError(errors, 'environments')}
        />

        {updateProject.error && !hasFieldErrors && (
          <Alert tone="error" title="Could not save" className="sm:col-span-2">
            {updateProject.error.message}
          </Alert>
        )}

        <div className="flex items-center gap-3 sm:col-span-2">
          <Button type="submit" isLoading={updateProject.isPending}>
            Save changes
          </Button>
          <p role="status" className="text-sm text-slate-600">
            {notice}
          </p>
        </div>
      </form>
    </Card>
  );
}
