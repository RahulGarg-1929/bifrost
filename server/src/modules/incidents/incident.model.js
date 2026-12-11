import { INCIDENT_SEVERITIES } from '@bifrost/shared';
import mongoose from 'mongoose';

// Clocks drift a little, so "now" may be a few minutes ahead of the server.
const CLOCK_SKEW_MS = 5 * 60 * 1000;

const incidentSchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    severity: { type: String, enum: INCIDENT_SEVERITIES, required: true },
    environment: { type: String, required: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 2000, default: null },
    startedAt: { type: Date, required: true },
    // null while the incident is open. The status is worked out from this, never stored.
    resolvedAt: { type: Date, default: null },
    causedByDeploymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deployment',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => ({
        id: ret._id.toString(),
        title: ret.title,
        severity: ret.severity,
        status: ret.resolvedAt ? 'resolved' : 'open',
        environment: ret.environment,
        description: ret.description,
        startedAt: ret.startedAt,
        resolvedAt: ret.resolvedAt,
        // How long users were affected. This is the recovery time the metrics use.
        durationSeconds: ret.resolvedAt
          ? Math.round((ret.resolvedAt - ret.startedAt) / 1000)
          : null,
        causedByDeploymentId: ret.causedByDeploymentId?.toString() ?? null,
        createdAt: ret.createdAt,
        updatedAt: ret.updatedAt,
      }),
    },
  },
);

// Rules that involve two fields. They live on the model, not in the request schema, because
// an update sends only some fields: "resolved before it started" can only be judged once the
// change is merged with what is stored. Breaking a rule gives the usual 400 with details.
incidentSchema.pre('validate', function checkTimeline() {
  const latest = Date.now() + CLOCK_SKEW_MS;

  if (this.startedAt && this.startedAt.getTime() > latest) {
    this.invalidate('startedAt', 'Cannot be in the future');
  }
  if (this.resolvedAt && this.resolvedAt.getTime() > latest) {
    this.invalidate('resolvedAt', 'Cannot be in the future');
  }
  if (this.resolvedAt && this.startedAt && this.resolvedAt < this.startedAt) {
    this.invalidate('resolvedAt', 'Must not be before the incident started');
  }
});

// The incident list (newest first) and the metrics, which look incidents up by deployment.
incidentSchema.index({ projectId: 1, startedAt: -1 });
incidentSchema.index(
  { causedByDeploymentId: 1 },
  { partialFilterExpression: { causedByDeploymentId: { $type: 'objectId' } } },
);

export const Incident = mongoose.model('Incident', incidentSchema);
