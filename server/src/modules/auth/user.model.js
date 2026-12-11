import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    // The unique index is what really guarantees one account per email, even when two
    // sign-ups race each other. The service turns its duplicate-key error into a 409.
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // select: false means the hash is never loaded unless a query asks for it explicitly.
    passwordHash: { type: String, required: true, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      // What the API returns for a user: an `id` instead of `_id`, and never the hash.
      transform: (_doc, ret) => ({
        id: ret._id.toString(),
        name: ret.name,
        email: ret.email,
        createdAt: ret.createdAt,
      }),
    },
  },
);

export const User = mongoose.model('User', userSchema);
