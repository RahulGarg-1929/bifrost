import { useState } from 'react';
import { Link } from 'react-router';
import { useProjects } from '../../api/projects.js';
import { Alert, Button, Card, PageHeader, Spinner } from '../../components/ui/index.js';
import { CreateProjectForm } from './CreateProjectForm.jsx';

export function ProjectsPage() {
  const { data: projects, error, isPending } = useProjects();
  const [isCreating, setIsCreating] = useState(false);

  return (
    <>
      <title>Projects · Bifrost</title>
      <PageHeader
        title="Projects"
        description="Each project is one application whose delivery Bifrost measures."
        actions={!isCreating && <Button onClick={() => setIsCreating(true)}>New project</Button>}
      />

      {isCreating && <CreateProjectForm onCancel={() => setIsCreating(false)} />}

      {isPending && (
        <p role="status" className="flex items-center gap-2 text-sm text-fg-muted">
          <Spinner /> Loading projects...
        </p>
      )}

      {error && (
        <Alert tone="error" title="Could not load your projects">
          {error.message}
        </Alert>
      )}

      {projects?.length === 0 && !isCreating && (
        <Card className="text-center">
          <h2 className="font-semibold">No projects yet</h2>
          <p className="mt-1 text-sm text-fg-muted">
            Create one, then add an API key so your CI pipeline can report deployments.
          </p>
          <Button className="mt-4" onClick={() => setIsCreating(true)}>
            Create your first project
          </Button>
        </Card>
      )}

      {projects?.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <li key={project.id}>
              <ProjectCard project={project} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ProjectCard({ project }) {
  return (
    <Link
      to={`/projects/${project.id}`}
      className="block h-full rounded-lg border border-line bg-surface p-5 transition-colors hover:border-line-strong hover:bg-subtle focus-visible:outline-2 focus-visible:outline-link"
    >
      <h2 className="font-semibold text-fg">{project.name}</h2>
      <p className="font-mono text-xs text-fg-subtle">{project.slug}</p>
      {project.description && (
        <p className="mt-2 line-clamp-2 text-sm text-fg-muted">{project.description}</p>
      )}
      <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Environments">
        {project.environments.map((environment) => (
          <li
            key={environment}
            className="rounded-md bg-muted px-2 py-0.5 text-xs text-fg-secondary"
          >
            {environment}
          </li>
        ))}
      </ul>
    </Link>
  );
}
