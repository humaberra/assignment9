// Creates (or replaces) ONE administrator account from ADMIN_EMAIL and
// ADMIN_PASSWORD. This script is the ONLY way to get an admin: the API's
// register route always creates a normal "user".
//   npm run seed-admin
// If an account with this email already exists, its password is replaced and
// its role becomes "admin"; its books are kept.
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User, { BCRYPT_COST, checkPassword } from './models/User.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

if (!ADMIN_EMAIL) {
  console.error('ADMIN_EMAIL is missing. Set it in server/.env, e.g. ADMIN_EMAIL=admin@example.com');
  process.exit(1);
}
if (!ADMIN_PASSWORD) {
  console.error('ADMIN_PASSWORD is missing. Set it in server/.env (at least 8 characters, at most 72 bytes).');
  process.exit(1);
}
const passwordError = checkPassword(ADMIN_PASSWORD);
if (passwordError) {
  console.error(`ADMIN_PASSWORD is not valid: ${passwordError}`);
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await User.init(); // the unique email index must exist

  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email });
  const admin = existing ?? new User({ email });

  admin.role = 'admin';
  admin.passwordHash = await bcrypt.hash(ADMIN_PASSWORD, BCRYPT_COST);
  await admin.save(); // runs the schema validation (email format, role)

  console.log(`${existing ? 'Replaced' : 'Created'} administrator ${admin.email} (id ${admin.id}).`);
} catch (error) {
  console.error('Creating the administrator failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
