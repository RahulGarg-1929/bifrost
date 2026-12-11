import { useDeployments } from '../../api/deployments.js';
import { SelectField } from '../../components/ui/index.js';
import { formatDateTime, shortSha } from '../../lib/format.js';
import { STATUS_LABELS } from '../deployments/labels.js';

const RECENT = 20;

function describe(deployment) {
  const parts = [formatDateTime(deployment.deployedAt)];
  if (deployment.commitSha) parts.push(shortSha(deployment.commitSha));
  parts.push(STATUS_LABELS[deployment.status]);
  return parts.join(' · ');
}

/**
 * Chooses the deployment that caused an incident, from the most recent ones in the same
 * environment (the API rejects a link to another project's deployment anyway).
 */
export function DeploymentPicker({ projectId, environment, value, onChange, error, name }) {
  const { data, isPending } = useDeployments(projectId, {
    environment,
    page: 1,
    limit: RECENT,
  });
  const deployments = data?.data ?? [];

  const options = [
    { value: '', label: isPending ? 'Loading deployments...' : 'Not known' },
    ...deployments.map((deployment) => ({ value: deployment.id, label: describe(deployment) })),
  ];
  // Keep a linked deployment selectable even when it is older than the recent ones.
  if (value && !deployments.some((deployment) => deployment.id === value)) {
    options.push({ value, label: 'The deployment linked now' });
  }

  return (
    <SelectField
      label="Caused by deployment"
      name={name}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      options={options}
      hint={`The last ${RECENT} deployments to ${environment}. Feeds change fail rate and recovery time.`}
      error={error}
    />
  );
}
