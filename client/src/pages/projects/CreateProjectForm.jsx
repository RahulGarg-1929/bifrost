import { createProjectSchema, DEFAULT_ENVIRONMENTS } from '@bifrost/shared';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { fieldErrors, listFieldError, validationErrors } from '../../api/errors.js';
import { useCreateProject } from '../../api/projects.js';
import { Alert, Button, Card, TextField } from '../../components/ui/index.js';
import { parseEnvironments } from './environments.js';

const optional = (value) => value.trim() || undefined;

/**
 * Creates a project. The input is checked with the same Zod schema the server uses, so most
 * mistakes show instantly; anything only the server can know (a slug already in use) comes
 * back as a 409 and is shown under the same field.
 */
export function CreateProjectForm({ onCancel }) {
  const navigate = useNavigate();
  const createProject = useCreateProject();
  const [clientErrors, setClientErrors] = useState({});

  const errors = { ...fieldErrors(createProject.error), ...clientErrors };
  const hasFieldErrors = Object.keys(errors).length > 0;

  function handleSubmit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = createProjectSchema.safeParse({
      name: form.get('name'),
      slug: optional(form.get('slug')),
      description: optional(form.get('description')),
      repoUrl: optional(form.get('repoUrl')),
      environments: parseEnvironments(form.get('environments')),
    });

    if (!parsed.success) {
      setClientErrors(validationErrors(parsed.error));
      return;
    }
    setClientErrors({});
    // A new project has no data yet, so start on its settings, where the pipeline is connected.
    createProject.mutate(parsed.data, {
      onSuccess: (project) =>
        navigate(`/projects/${project.id}/settings`, { state: { created: true } }),
    });
  }

  return (
    <Card as="section" aria-labelledby="new-project-heading" className="mb-8">
      <h2 id="new-project-heading" className="text-lg font-semibold">
        New project
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        One project per application you deploy. You can change all of this later.
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-6 grid gap-4 sm:grid-cols-2">
        <TextField label="Name" name="name" error={errors.name} autoFocus required />
        <TextField
          label="Slug (optional)"
          name="slug"
          hint="Leave empty to make one from the name."
          error={errors.slug}
        />
        <TextField
          label="Description (optional)"
          name="description"
          error={errors.description}
          className="sm:col-span-2"
        />
        <TextField
          label="Repository URL (optional)"
          name="repoUrl"
          type="url"
          placeholder="https://github.com/acme/checkout"
          error={errors.repoUrl}
        />
        <TextField
          label="Environments"
          name="environments"
          defaultValue={DEFAULT_ENVIRONMENTS.join(', ')}
          hint="Comma separated. Deployments and incidents are reported against one of these."
          error={listFieldError(errors, 'environments')}
        />

        {createProject.error && !hasFieldErrors && (
          <Alert tone="error" title="Could not create the project" className="sm:col-span-2">
            {createProject.error.message}
          </Alert>
        )}

        <div className="flex gap-2 sm:col-span-2">
          <Button type="submit" isLoading={createProject.isPending}>
            Create project
          </Button>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
