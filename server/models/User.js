import mongoose from 'mongoose';
import { toJSONTransform } from './toJSON.js';

export const ROLES = ['user', 'admin'];

// bcrypt cost factor: 2^12 rounds of the key setup (see the README)
export const BCRYPT_COST = 12;

export const MIN_PASSWORD_LENGTH = 8;
// bcrypt only uses the first 72 BYTES of its input (see the README)
export const MAX_PASSWORD_BYTES = 72;

// A plausible email: something@something.something, without spaces.
// It is deliberately simple; the only real proof is sending an email.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Checks a plain-text password BEFORE it is hashed.
// Returns an error message, or null when the password is acceptable.
// Used by the register route and by seed-admin.js.
export function checkPassword(password) {
  if (typeof password !== 'string') {
    return 'password must be a string';
  }
  // [...password] counts characters (code points), not UTF-16 units
  if ([...password].length < MIN_PASSWORD_LENGTH) {
    return `password must be at least ${MIN_PASSWORD_LENGTH} characters`;
  }
  // "ü" or "ş" take 2 bytes in UTF-8, an emoji 4: count BYTES, not characters
  if (Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    return `password must be at most ${MAX_PASSWORD_BYTES} bytes`;
  }
  return null;
}

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'email is required'],
      trim: true,
      lowercase: true, // stored in lower case, so the unique index is case-insensitive too
      maxLength: [254, 'email must be at most 254 characters'],
      match: [EMAIL_PATTERN, 'email must be a valid email address'],
      // A unique INDEX (not a validator): a duplicate is rejected by MongoDB
      // with error code 11000, which the error handler turns into a 409.
      unique: true,
    },
    // Only the bcrypt hash is stored, never the password itself.
    // select: false -> excluded from every query unless asked for with
    // .select('+passwordHash') (only the login route does that).
    passwordHash: {
      type: String,
      required: [true, 'passwordHash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: { values: ROLES, message: `role must be one of: ${ROLES.join(', ')}` },
      default: 'user',
    },
  },
  {
    timestamps: true,
    strict: true, // unknown fields (for example "password") are never stored
    toJSON: { transform: toJSONTransform }, // also removes passwordHash
  }
);

const User = mongoose.model('User', userSchema);

export default User;
