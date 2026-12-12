import { useState } from 'react';
import { CopyButton } from '../../components/CopyButton.jsx';
import { Card, SelectField } from '../../components/ui/index.js';
import { defaultEnvironment } from '../deployments/labels.js';
import { githubActionsStep } from './ciSnippet.js';

/** Shows the GitHub Actions step that reports each deployment to this Bifrost server. */
export function CiSetup({ project }) {
  const [environment, setEnvironment] = useState(defaultEnvironment(project.environments));
  const snippet = githubActionsStep({ origin: window.location.origin, environment });

  return (
    <Card as="section" aria-labelledby="ci-heading">
      <h2 id="ci-heading" className="text-lg font-semibold">
        Report deployments from CI
      </h2>
      <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-fg-muted">
        <li>Create a key above and copy it.</li>
        <li>
          In your GitHub repository, add it under Settings, Secrets and variables, Actions, as a
          secret named <code className="font-mono text-xs">BIFROST_API_KEY</code>.
        </li>
        <li>Add this step at the end of the job that deploys.</li>
      </ol>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <SelectField
          label="Environment it deploys to"
          value={environment}
          onChange={(event) => setEnvironment(event.target.value)}
          options={project.environments.map((env) => ({ value: env, label: env }))}
          className="w-56"
        />
        <CopyButton text={snippet} label="Copy step" />
      </div>
      <pre
        aria-label="GitHub Actions step"
        // Focusable so keyboard users can scroll a long line sideways.
        tabIndex={0}
        className="mt-3 overflow-x-auto rounded-lg bg-code p-4 font-mono text-xs leading-relaxed text-fg-secondary"
      >
        {snippet}
      </pre>
      <p className="mt-2 text-xs text-fg-subtle">
        The run id is the deployment&apos;s externalId, so if a report is sent twice, the second one
        changes nothing and the deployment still counts once.
      </p>
    </Card>
  );
}
