import { DEPLOYMENT_STATUSES } from '@bifrost/shared';

export const STATUS_LABELS = { success: 'Success', failed: 'Failed', rolled_back: 'Rolled back' };
export const STATUS_TONES = { success: 'green', failed: 'red', rolled_back: 'amber' };

export const STATUS_OPTIONS = DEPLOYMENT_STATUSES.map((status) => ({
  value: status,
  label: STATUS_LABELS[status],
}));

// Columns in the deployments table, for rows that span all of them.
export const DEPLOYMENT_COLUMNS = 7;

export const SOURCE_LABELS = { ci: 'CI', manual: 'Manual' };

// The environment a form or filter starts on: production when the project has it (that is
// what DORA measures), otherwise the last one listed.
export function defaultEnvironment(environments) {
  return environments.includes('production') ? 'production' : environments.at(-1);
}
