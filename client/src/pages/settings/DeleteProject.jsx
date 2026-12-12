import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useDeleteProject } from '../../api/projects.js';
import { Alert, Button, Card, TextField } from '../../components/ui/index.js';

/** Deletes the project and everything in it, after the user types its slug. */
export function DeleteProject({ project }) {
  const navigate = useNavigate();
  const deleteProject = useDeleteProject(project.id);
  const [isConfirming, setIsConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const matches = typed.trim() === project.slug;

  function handleSubmit(event) {
    event.preventDefault();
    if (!matches) return;
    deleteProject.mutate(undefined, {
      onSuccess: () => navigate('/projects', { replace: true }),
    });
  }

  return (
    <Card as="section" aria-labelledby="delete-heading" className="border-bad/25!">
      <h2 id="delete-heading" className="text-lg font-semibold">
        Delete this project
      </h2>
      <p className="mt-1 text-sm text-fg-muted">
        Deletes the project with all its deployments, incidents and API keys. This cannot be undone.
      </p>

      {isConfirming ? (
        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3">
          <TextField
            label={`Type ${project.slug} to confirm`}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            autoComplete="off"
            className="max-w-sm"
            autoFocus
          />
          {deleteProject.error && (
            <Alert tone="error" title="Could not delete the project">
              {deleteProject.error.message}
            </Alert>
          )}
          <div className="flex gap-2">
            <Button
              type="submit"
              variant="danger"
              disabled={!matches}
              isLoading={deleteProject.isPending}
            >
              Delete forever
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setIsConfirming(false);
                setTyped('');
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      ) : (
        <Button variant="danger-outline" className="mt-4" onClick={() => setIsConfirming(true)}>
          Delete project
        </Button>
      )}
    </Card>
  );
}
