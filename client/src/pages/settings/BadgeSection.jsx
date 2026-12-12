import { useUpdateProject } from '../../api/projects.js';
import { CopyButton } from '../../components/CopyButton.jsx';
import { Alert, Card, CheckboxField } from '../../components/ui/index.js';
import { badgeLinks } from './badgeLinks.js';

/**
 * Lets the owner publish the project's DORA level as an SVG badge for a README. Off by
 * default, because the badge needs no sign-in: anyone with the link sees the level (only the
 * level, never the numbers behind it).
 */
export function BadgeSection({ project }) {
  const updateProject = useUpdateProject(project.id);
  const { url, markdown } = badgeLinks({ origin: window.location.origin, projectId: project.id });

  return (
    <Card as="section" aria-labelledby="badge-heading">
      <h2 id="badge-heading" className="text-lg font-semibold">
        README badge
      </h2>
      <p className="mt-1 text-sm text-fg-muted">
        Show this project&apos;s DORA level for the last 30 days in your README, like a build status
        badge. It updates by itself as deployments come in.
      </p>

      <CheckboxField
        className="mt-4"
        label="Publish a public badge"
        hint="Anyone with the link can see the level (Elite, High, Medium or Low), nothing else."
        checked={project.publicBadge === true}
        disabled={updateProject.isPending}
        onChange={(event) => updateProject.mutate({ publicBadge: event.target.checked })}
      />

      {updateProject.error && (
        <Alert tone="error" title="Could not change the badge" className="mt-4">
          {updateProject.error.message}
        </Alert>
      )}

      {project.publicBadge && (
        <div className="mt-4 space-y-3">
          <img src={url} alt="This project's DORA level badge" height="20" />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-medium text-fg-secondary">Markdown for your README</p>
            <CopyButton text={markdown} label="Copy Markdown" />
          </div>
          <pre
            aria-label="Badge Markdown"
            tabIndex={0}
            className="overflow-x-auto rounded-lg bg-code p-4 font-mono text-xs text-fg-secondary"
          >
            {markdown}
          </pre>
        </div>
      )}
    </Card>
  );
}
