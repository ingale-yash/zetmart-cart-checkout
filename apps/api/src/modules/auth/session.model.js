import mongoose from 'mongoose';

/**
 * Server-side login session. Only a SHA-256 hash of the random session token
 * is stored, so a database leak does not expose usable sessions. Deleting the
 * document (sign out) revokes the session immediately.
 */
const sessionSchema = new mongoose.Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // TTL: expired sessions are purged automatically by MongoDB.
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true, versionKey: false },
);

export const Session = mongoose.models.Session ?? mongoose.model('Session', sessionSchema);
