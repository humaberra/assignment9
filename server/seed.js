// Empties both collections and inserts sample authors and books.
// Safe to run repeatedly: every run starts from empty collections.
import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book from './models/Book.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

const authorsData = [
  { name: 'Frank Herbert', born: 1920 },
  { name: 'J.R.R. Tolkien', born: 1892 },
  { name: 'Yuval Noah Harari', born: 1976 },
  { name: 'Stephen Hawking', born: 1942 },
  { name: 'George Orwell', born: 1903 },
  { name: 'Patrick Rothfuss', born: 1973 },
  { name: 'James Clear' },
];

// "author" holds the author's NAME here; it is replaced by the real _id below
const booksData = [
  { title: 'Dune', author: 'Frank Herbert', year: 1965, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'space'] },
  { title: 'The Hobbit', author: 'J.R.R. Tolkien', year: 1937, genre: 'fantasy', read: true, rating: 4, tags: ['classic', 'adventure'] },
  { title: 'Sapiens', author: 'Yuval Noah Harari', year: 2011, genre: 'history', read: true },
  { title: 'A Brief History of Time', author: 'Stephen Hawking', year: 1988, genre: 'science', tags: ['physics', 'space'] },
  { title: '1984', author: 'George Orwell', year: 1949, genre: 'fiction', read: true, rating: 5, tags: ['classic', 'dystopia'] },
  { title: 'Animal Farm', author: 'George Orwell', year: 1945, genre: 'fiction', tags: ['classic'] },
  { title: 'The Name of the Wind', author: 'Patrick Rothfuss', year: 2007, genre: 'fantasy' },
  { title: 'Atomic Habits', author: 'James Clear', year: 2018, genre: 'non-fiction', tags: ['habits'] },
];

try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });

  // Make sure the indexes (including the unique ones) exist
  await Promise.all([Author.init(), Book.init()]);

  // Books first: they reference authors
  await Book.deleteMany({});
  await Author.deleteMany({});

  const authors = await Author.insertMany(authorsData);
  const idByName = Object.fromEntries(authors.map((author) => [author.name, author._id]));

  const books = await Book.insertMany(
    booksData.map((book) => ({ ...book, author: idByName[book.author] }))
  );

  console.log(`Seeded ${authors.length} authors and ${books.length} books.`);
} catch (error) {
  console.error('Seeding failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}