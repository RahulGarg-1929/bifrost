import { DEPLOYMENT_SOURCES, DEPLOYMENT_STATUSES } from '@bifrost/shared';
import mongoose from 'mongoose';

const deploymentSchema = new mongoose.Schema(
  {
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    environment: { type: String, required: true, lowercase: true, trim: true },
    status: { type: String, enum: DEPLOYMENT_STATUSES, required: true },
    source: { type: String, enum: DEPLOYMENT_SOURCES, required: true },
    // The CI run's own id, e.g. "gh-123456789-1". Unique per project, which makes retries safe.
    externalId: { type: String, trim: true },
    commitSha: { type: String, lowercase: true, trim: true },
    ref: { type: String, trim: true },
    url: { type: String, trim: true },
    committedAt: { type: Date },
    deployedAt: { type: Date, required: true },
    isHotfix: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => ({
        id: ret._id.toString(),
        environment: ret.environment,
        status: ret.status,
        source: ret.source,
        externalId: ret.externalId ?? null,
        commitSha: ret.commitSha ?? null,
        ref: ret.ref ?? null,
        url: ret.url ?? null,
        committedAt: ret.committedAt ?? null,
        deployedAt: ret.deployedAt,
        // Change lead time for this one deployment, so the UI does not have to work it out.
        leadTimeSeconds: ret.committedAt
          ? Math.round((ret.deployedAt - ret.committedAt) / 1000)
          : null,
        isHotfix: ret.isHotfix,
        createdAt: ret.createdAt,
        updatedAt: ret.updatedAt,
      }),
    },
  },
);

// The idempotency guarantee: one deployment per (project, externalId). The partial filter
// leaves out manual deployments that have no externalId, so they never clash with each other.
deploymentSchema.index(
  { projectId: 1, externalId: 1 },
  { unique: true, partialFilterExpression: { externalId: { $type: 'string' } } },
);

// The list view (newest first) and the metrics queries (one environment, a date range).
deploymentSchema.index({ projectId: 1, deployedAt: -1 });
deploymentSchema.index({ projectId: 1, environment: 1, deployedAt: -1 });

export const Deployment = mongoose.model('Deployment', deploymentSchema);
