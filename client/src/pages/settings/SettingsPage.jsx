import { useLocation, useOutletContext } from 'react-router';
import { Alert } from '../../components/ui/index.js';
import { ApiKeysSection } from './ApiKeysSection.jsx';
import { BadgeSection } from './BadgeSection.jsx';
import { CiSetup } from './CiSetup.jsx';
import { DeleteProject } from './DeleteProject.jsx';
import { ProjectDetailsForm } from './ProjectDetailsForm.jsx';

/** Project settings: details, API keys, how to connect CI, the README badge, and deleting. */
export function SettingsPage() {
  const { project } = useOutletContext();
  // Set by the new project form, which sends people here to connect their pipeline first.
  const isNew = useLocation().state?.created === true;

  return (
    <div className="space-y-6">
      {isNew && (
        <Alert tone="success" title={`${project.name} is ready`}>
          Next, create an API key and add the CI step below, so every deployment is recorded. You
          can also record deployments by hand on the Deployments tab.
        </Alert>
      )}
      <ProjectDetailsForm project={project} />
      <ApiKeysSection projectId={project.id} />
      <CiSetup project={project} />
      <BadgeSection project={project} />
      <DeleteProject project={project} />
    </div>
  );
}
