import { DEFAULT_ENVIRONMENTS } from '@bifrost/shared';
import mongoose from 'mongoose';

const projectSchema = new mongoose.Schema(
  {
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, lowercase: true, trim: true, maxlength: 50 },
    description: { type: String, trim: true, maxlength: 500, default: null },
    repoUrl: { type: String, trim: true, default: null },
    environments: { type: [String], default: () => [...DEFAULT_ENVIRONMENTS] },
    // Off by default: the badge endpoint is public, so the owner has to switch it on.
    publicBadge: { type: Boolean, default: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => ({
        id: ret._id.toString(),
        name: ret.name,
        slug: ret.slug,
        description: ret.description,
        repoUrl: ret.repoUrl,
        environments: ret.environments,
        publicBadge: ret.publicBadge ?? false,
        createdAt: ret.createdAt,
        updatedAt: ret.updatedAt,
      }),
    },
  },
);

// One slug per owner (two people can both have "checkout-api"). ownerId comes first, so this
// index also serves "list my projects" and no separate index on ownerId is needed.
projectSchema.index({ ownerId: 1, slug: 1 }, { unique: true });

export const Project = mongoose.model('Project', projectSchema);
