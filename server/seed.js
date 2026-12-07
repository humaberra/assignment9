// Empties the books, authors and users collections, then inserts sample users
// (two normal users and one administrator), authors and books.
// Safe to run repeatedly: every run starts from empty collections.
// The password of every seeded account comes from SEED_PASSWORD (never from
// this file), and it is hashed with bcrypt like any other password.
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import Author from './models/Author.js';
import Book from './models/Book.js';
import User, { BCRYPT_COST, checkPassword } from './models/User.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';
const SEED_PASSWORD = process.env.SEED_PASSWORD;

const passwordError = checkPassword(SEED_PASSWORD ?? null);
if (!SEED_PASSWORD || passwordError) {
  console.error(
    `SEED_PASSWORD is missing or invalid (${passwordError ?? 'missing'}). Set it in server/.env.`
  );
  process.exit(1);
}

const usersData = [
  { email: 'alice@example.com', role: 'user' },
  { email: 'bob@example.com', role: 'user' },
  { email: 'admin@example.com', role: 'admin' },
];

const authorsData = [
  { name: 'Frank Herbert', born: 1920 },
  { name: 'J.R.R. Tolkien', born: 1892 },
  { name: 'Yuval Noah Harari', born: 1976 },
  { name: 'Stephen Hawking', born: 1942 },
  { name: 'George Orwell', born: 1903 },
  { name: 'Patrick Rothfuss', born: 1973 },
  { name: 'James Clear' },
];

// "owner" holds an email and "author" a name here; both are replaced by
// the real _id values below. Both users own "Dune": allowed, because the
// unique rule is now per owner.
const booksData = [
  // alice: 6 books
  { owner: 'alice@example.com', title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'space'] },
  { owner: 'alice@example.com', title: 'The Hobbit', author: 'J.R.R. Tolkien', year: 1937, genre: 'fantasy', read: true, rating: 4, tags: ['classic', 'adventure'] },
  { owner: 'alice@example.com', title: 'Sapiens', author: 'Yuval Noah Harari', year: 2011, genre: 'history', read: true },
  { owner: 'alice@example.com', title: '1984', author: 'George Orwell', year: 1949, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'dystopia'] },
  { owner: 'alice@example.com', title: 'The Name of the Wind', author: 'Patrick Rothfuss', year: 2007, genre: 'fantasy' },
  { owner: 'alice@example.com', title: 'Atomic Habits', author: 'James Clear', year: 2018, genre: 'non-fiction', tags: ['habits'] },
  // bob: 4 books
  { owner: 'bob@example.com', title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', tags: ['space'] },
  { owner: 'bob@example.com', title: 'A Brief History of Time', author: 'Stephen Hawking', year: 1988, genre: 'science', read: true, rating: 3, tags: ['physics', 'space'] },
  { owner: 'bob@example.com', title: 'Animal Farm', author: 'George Orwell', year: 1945, genre: 'fiction', read: true, tags: ['classic'] },
  { owner: 'bob@example.com', title: 'Sapiens', author: 'Yuval Noah Harari', year: 2011, genre: 'history' },
];

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

  // syncIndexes() also DROPS indexes that are no longer in the schema,
  // such as the old unique { title, author } index of Assignment 10.
  await Promise.all([Author.init(), User.init(), Book.syncIndexes()]);

  // Books first: they reference authors and users
  await Book.deleteMany({});
  await Author.deleteMany({});
  await User.deleteMany({});

  // Every user gets their own salt, so the hashes differ even though the
  // password is the same. bcrypt.hash is awaited (it returns a promise).
  const users = await User.insertMany(
    await Promise.all(
      usersData.map(async (user) => ({
        ...user,
        passwordHash: await bcrypt.hash(SEED_PASSWORD, BCRYPT_COST),
      }))
    )
  );
  const userIdByEmail = Object.fromEntries(users.map((user) => [user.email, user._id]));

  const authors = await Author.insertMany(authorsData);
  const authorIdByName = Object.fromEntries(authors.map((author) => [author.name, author._id]));

  const books = await Book.insertMany(
    booksData.map((book) => ({
      ...book,
      owner: userIdByEmail[book.owner],
      author: authorIdByName[book.author],
    }))
  );

  console.log(`Seeded ${users.length} users, ${authors.length} authors and ${books.length} books.`);
  console.log(`Accounts: ${usersData.map((u) => `${u.email} (${u.role})`).join(', ')}`);
  console.log('Their password is the value of SEED_PASSWORD in server/.env.');
} catch (error) {
  console.error('Seeding failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
