import mongoose from 'mongoose';

/**
 * A customer account. The password is stored only as a salted scrypt hash and
 * is never selected by default, so it cannot leak into a response by accident.
 */
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true, versionKey: false },
);

export const User = mongoose.models.User ?? mongoose.model('User', userSchema);
