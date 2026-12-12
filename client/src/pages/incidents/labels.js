import { INCIDENT_SEVERITIES } from '@bifrost/shared';

export const SEVERITY_LABELS = {
  sev1: 'SEV1 · critical',
  sev2: 'SEV2 · major',
  sev3: 'SEV3 · minor',
  sev4: 'SEV4 · low',
};
export const SEVERITY_TONES = { sev1: 'red', sev2: 'orange', sev3: 'amber', sev4: 'slate' };

// Columns in the incidents table, for rows that span all of them.
export const INCIDENT_COLUMNS = 6;

export const SEVERITY_OPTIONS = INCIDENT_SEVERITIES.map((severity) => ({
  value: severity,
  label: SEVERITY_LABELS[severity],
}));

export const STATUS_FILTER_OPTIONS = [
  { value: '', label: 'Open and resolved' },
  { value: 'open', label: 'Open' },
  { value: 'resolved', label: 'Resolved' },
];
