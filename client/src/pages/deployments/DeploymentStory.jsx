import { useDeploymentStory } from '../../api/deployments.js';
import { Alert, Skeleton } from '../../components/ui/index.js';
import { cx } from '../../components/ui/cx.js';
import { formatDateTime, formatDuration, shortSha } from '../../lib/format.js';

const SEVERITY = { sev1: 'SEV1', sev2: 'SEV2', sev3: 'SEV3', sev4: 'SEV4' };
const seconds = (from, to) => (new Date(to) - new Date(from)) / 1000;

// The colour of a link between two steps: lead time in blue, trouble in red, the fix in
// violet, recovery in green. Full class names, for Tailwind.
const LINK_TONES = {
  lead: 'bg-level-elite text-level-elite',
  bad: 'bg-level-low text-level-low',
  fix: 'bg-hotfix text-hotfix',
  ok: 'bg-level-high text-level-high',
};

/**
 * One deployment's change story, left to right: committed, deployed, then (if it went
 * wrong) the incident it caused, the fix and the recovery. It is the DORA chain for a single
 * change: lead time, failure, recovery. The steps unfold one after another when the row is
 * opened. As an ordered list, so screen readers read it in order.
 */
export function DeploymentStory({ projectId, deployment }) {
  const { data: story, error, isPending } = useDeploymentStory(projectId, deployment.id);

  if (isPending) return <Skeleton className="h-16" />;
  if (error) {
    return (
      <Alert tone="error" title="Could not load what happened next">
        {error.message}
      </Alert>
    );
  }

  const steps = [];
  if (deployment.committedAt) {
    steps.push({ label: 'Committed', time: deployment.committedAt });
    steps.push({
      link: `${formatDuration(deployment.leadTimeSeconds)} lead time`,
      tone: 'lead',
    });
  }
  steps.push({
    label: 'Deployed',
    time: deployment.deployedAt,
    detail: deployment.status === 'success' ? null : deployment.status.replace('_', ' '),
  });

  const incident = story.incidents[0];
  if (incident) {
    steps.push({
      link: `${formatDuration(seconds(deployment.deployedAt, incident.startedAt))} later`,
      tone: 'bad',
    });
    steps.push({
      label: 'Incident opened',
      time: incident.startedAt,
      detail: `${SEVERITY[incident.severity]} · ${incident.title}`,
      tone: 'bad',
    });
  }
  if (story.fixedBy) {
    steps.push({
      link: `${story.fixedBy.isHotfix ? 'hotfix' : 'fixed by'} ${shortSha(story.fixedBy.commitSha) || 'deploy'}`,
      tone: 'fix',
    });
  }
  if (story.failed) {
    const resolvedAt = incident
      ? story.incidents.every((i) => i.resolvedAt) &&
        story.incidents
          .map((i) => i.resolvedAt)
          .sort()
          .at(-1)
      : story.fixedBy?.deployedAt;
    steps.push(
      story.recoverySeconds === null
        ? { label: 'Not recovered yet', detail: 'Recovery time keeps counting', tone: 'bad' }
        : {
            label: 'Recovered',
            time: resolvedAt,
            detail: `${formatDuration(story.recoverySeconds)} to recover`,
            tone: 'ok',
          },
    );
  }

  return (
    <div>
      <h3 className="mb-2 text-[13px] font-semibold text-fg">Change story</h3>
      <ol className="flex flex-col gap-2 md:flex-row md:items-start md:gap-0">
        {steps.map((step, index) =>
          step.link ? (
            <li
              key={`link-${index}`}
              style={{ animationDelay: `${index * 90}ms` }}
              className="flex animate-drop items-center gap-2 text-xs font-semibold md:mt-1 md:flex-1 md:flex-col md:items-stretch md:gap-1 md:px-2 md:text-center"
            >
              <span
                aria-hidden="true"
                className={cx(
                  'h-4 w-0.5 rounded-full md:order-2 md:h-0.5 md:w-auto',
                  LINK_TONES[step.tone],
                )}
              />
              <span className={cx('md:order-1', LINK_TONES[step.tone].split(' ')[1])}>
                {step.link}
              </span>
            </li>
          ) : (
            <li
              key={step.label}
              style={{ animationDelay: `${index * 90}ms` }}
              className="min-w-0 animate-drop md:max-w-52 md:shrink-0"
            >
              <p
                className={cx(
                  'text-[11px]',
                  step.tone === 'bad' ? 'text-level-low' : 'text-fg-faint',
                )}
              >
                {step.label}
              </p>
              {step.time && (
                <p className="text-[13px] font-semibold whitespace-nowrap text-fg">
                  <time dateTime={step.time}>{formatDateTime(step.time)}</time>
                </p>
              )}
              {step.detail && (
                <p className="truncate text-xs text-fg-subtle" title={step.detail}>
                  {step.detail}
                </p>
              )}
            </li>
          ),
        )}
        {!story.failed && (
          <li className="animate-drop self-center text-xs text-fg-subtle md:ml-6">
            No incident linked. Shipped cleanly.
          </li>
        )}
      </ol>
    </div>
  );
}
