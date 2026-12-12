import { Award, KeyRound, SlidersHorizontal, SquareTerminal, TriangleAlert } from 'lucide-react';
import { useLocation, useOutletContext } from 'react-router';
import { Alert } from '../../components/ui/index.js';
import { ApiKeysSection } from './ApiKeysSection.jsx';
import { BadgeSection } from './BadgeSection.jsx';
import { CiSetup } from './CiSetup.jsx';
import { DeleteProject } from './DeleteProject.jsx';
import { ProjectDetailsForm } from './ProjectDetailsForm.jsx';

// The sections, in page order, for the jump list. Each id is on the section's wrapper.
const SECTIONS = [
  { id: 'details', label: 'Details', Icon: SlidersHorizontal },
  { id: 'api-keys', label: 'API keys', Icon: KeyRound },
  { id: 'ci', label: 'Connect CI', Icon: SquareTerminal },
  { id: 'badge', label: 'README badge', Icon: Award },
  { id: 'danger', label: 'Delete project', Icon: TriangleAlert },
];

/**
 * Project settings: details, API keys, how to connect CI, the README badge, and deleting.
 * On wide screens a jump list stays beside the sections; it is plain in-page links.
 */
export function SettingsPage() {
  const { project } = useOutletContext();
  // Set by the new project form, which sends people here to connect their pipeline first.
  const isNew = useLocation().state?.created === true;

  return (
    <div className="lg:grid lg:grid-cols-[11rem_minmax(0,1fr)] lg:gap-10">
      <nav aria-label="Settings sections" className="hidden lg:block">
        <ul className="sticky top-8 space-y-0.5">
          {SECTIONS.map(({ id, label, Icon }) => (
            <li key={id}>
              <a
                href={`#${id}`}
                className="flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium text-fg-subtle transition-colors hover:bg-subtle hover:text-fg"
              >
                <Icon aria-hidden="true" className="size-4 shrink-0 opacity-80" />
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-6">
        {isNew && (
          <Alert tone="success" title={`${project.name} is ready`}>
            Next, create an API key and add the CI step below, so every deployment is recorded. You
            can also record deployments by hand on the Deployments tab.
          </Alert>
        )}
        <div id="details" className="scroll-mt-6">
          <ProjectDetailsForm project={project} />
        </div>
        <div id="api-keys" className="scroll-mt-6">
          <ApiKeysSection projectId={project.id} />
        </div>
        <div id="ci" className="scroll-mt-6">
          <CiSetup project={project} />
        </div>
        <div id="badge" className="scroll-mt-6">
          <BadgeSection project={project} />
        </div>
        <div id="danger" className="scroll-mt-6">
          <DeleteProject project={project} />
        </div>
      </div>
    </div>
  );
}
