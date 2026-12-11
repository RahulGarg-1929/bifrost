import mongoose from 'mongoose';

const apiKeySchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    // The first characters of the key ("bfr_AbCd1234"), stored in plain text so people can
    // tell their keys apart. Far too short to be useful to an attacker.
    prefix: { type: String, required: true },
    // SHA-256 of the full key. The key itself is shown once and never stored.
    keyHash: { type: String, required: true, unique: true, select: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    lastUsedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => ({
        id: ret._id.toString(),
        name: ret.name,
        prefix: ret.prefix,
        lastUsedAt: ret.lastUsedAt,
        revokedAt: ret.revokedAt,
        createdAt: ret.createdAt,
      }),
    },
  },
);

export const ApiKey = mongoose.model('ApiKey', apiKeySchema);
