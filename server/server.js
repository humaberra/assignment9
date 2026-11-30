import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import Author from './models/Author.js';
import Book, { GENRES } from './models/Book.js';

const app = express();

// Configuration from environment variables (with fallbacks)
const PORT = Number(process.env.PORT) || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/readinglist';

// CORS: allow ONLY the client's exact origin (never '*').
// X-Total-Count and Location are exposed so the browser lets the client read them.
app.use(cors({ origin: CLIENT_ORIGIN, exposedHeaders: ['X-Total-Count', 'Location'] }));

// Parse JSON request bodies (must be registered BEFORE the routes)
app.use(express.json());

// ---------- Helpers ----------

const AUTHOR_FIELDS = ['name', 'born'];
const BOOK_FIELDS = ['title', 'author', 'year', 'genre', 'read', 'rating', 'tags'];

// Values that optional book fields return to when a PUT omits them
const BOOK_DEFAULTS = { genre: 'other', read: false, rating: null, tags: [] };

// Only the author's id and name are shown inside a book
const AUTHOR_POPULATE = { path: 'author', select: 'name' };

// true for { ... }, false for null, arrays, strings, numbers, undefined
function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// Keeps only the known fields that were actually sent (a new object).
// "id", "_id", timestamps and unknown fields are dropped.
function pickFields(body, fields) {
  return Object.fromEntries(
    fields.filter((field) => Object.hasOwn(body, field)).map((field) => [field, body[field]])
  );
}

// isObjectIdOrHexString accepts only real ObjectIds or 24-character hex strings.
// (isValidObjectId would also accept ANY 12-character string such as "aaaaaaaaaaaa".)
function isValidId(id) {
  return mongoose.isObjectIdOrHexString(id);
}

function sendInvalidId(res, id) {
  return res.status(400).json({ error: `Invalid id "${id}": it must be a 24-character hex ObjectId` });
}

function sendNotFound(res, resource, id) {
  return res.status(404).json({ error: `${resource} with id ${id} not found` });
}

function sendNotObject(res) {
  return res.status(400).json({ error: 'Request body must be a JSON object' });
}

// A book's author must be the id of an EXISTING author.
// A malformed id is left to the schema (it reports a cast error for "author").
async function authorIsMissing(authorId) {
  if (!isValidId(authorId)) {
    return false;
  }
  const exists = await Author.exists({ _id: authorId });
  return exists === null;
}

function sendUnknownAuthor(res, authorId) {
  return res.status(400).json({ error: `author "${authorId}" does not match any existing author` });
}

// THE error-translation helper. Every route forwards its errors to the error
// middleware (Express 5 does this for rejected promises), and the middleware
// calls this ONE function. It returns { status, body } for known database
// errors, or null for anything else (a real server error).
function translateDatabaseError(error) {
  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map((fieldError) =>
      fieldError.name === 'CastError'
        ? `${fieldError.path} has an invalid value (${JSON.stringify(fieldError.value)})`
        : fieldError.message
    );
    return { status: 400, body: { error: 'Validation failed', details } };
  }

  if (error instanceof mongoose.Error.CastError) {
    return { status: 400, body: { error: `${error.path} has an invalid value` } };
  }

  if (error?.code === 11000) {
    const fields = Object.keys(error.keyPattern ?? {});
    const message = fields.includes('name')
      ? 'An author with this name already exists'
      : 'A book with this title by this author already exists';
    return { status: 409, body: { error: message } };
  }

  return null;
}
// Escapes characters that have a special meaning in a regular expression,
// so a search for "c++" or "(" is treated as plain text.
function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ---------- Query options for GET /api/books ----------

const LIST_QUERY_PARAMS = ['genre', 'read', 'author', 'tag', 'q', 'sort', 'order', 'limit', 'page'];
const SORT_FIELDS = ['title', 'year', 'rating', 'createdAt'];
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

// Returns { options } with clean values, or { error } with a message.
// Query values are strings; a repeated parameter arrives as an array.
function parseListQuery(query) {
  const repeated = LIST_QUERY_PARAMS.filter((name) => Array.isArray(query[name]));
  if (repeated.length > 0) {
    return { error: `Query parameter must not be repeated: ${repeated.join(', ')}` };
  }

  const errors = [];
  const { genre, read, author, tag, q, sort, order, limit, page } = query;

  if (genre !== undefined && !GENRES.includes(genre)) {
    errors.push(`genre must be one of: ${GENRES.join(', ')}`);
  }
  if (read !== undefined && read !== 'true' && read !== 'false') {
    errors.push('read must be "true" or "false"');
  }
  if (author !== undefined && !isValidId(author)) {
    errors.push('author must be a valid author id');
  }
  if (tag !== undefined && (tag.trim().length < 1 || tag.trim().length > 20)) {
    errors.push('tag must be 1 to 20 characters');
  }
  if (q !== undefined && q.trim().length > 100) {
    errors.push('q must be at most 100 characters');
  }
  if (sort !== undefined && !SORT_FIELDS.includes(sort)) {
    errors.push(`sort must be one of: ${SORT_FIELDS.join(', ')}`);
  }
  if (order !== undefined && order !== 'asc' && order !== 'desc') {
    errors.push('order must be "asc" or "desc"');
  }
  if (limit !== undefined && (!/^[1-9]\d*$/.test(limit) || Number(limit) > MAX_LIMIT)) {
    errors.push(`limit must be an integer from 1 to ${MAX_LIMIT}`);
  }
  if (page !== undefined && (!/^[1-9]\d*$/.test(page) || !Number.isSafeInteger(Number(page)))) {
    errors.push('page must be a positive integer');
  }

  if (errors.length > 0) {
    return { error: errors.join('; ') };
  }

  return {
    options: {
      genre: genre ?? null,
      read: read === undefined ? null : read === 'true',
      author: author ?? null,
      tag: tag === undefined ? null : tag.trim().toLowerCase(),
      q: q?.trim() || null, // empty search = no filter
      sort: sort ?? 'createdAt',
      order: order ?? 'asc',
      limit: limit === undefined ? DEFAULT_LIMIT : Number(limit),
      page: page === undefined ? 1 : Number(page),
    },
  };
}

// Builds the MongoDB filter from the parsed options (a new object)
function buildBookFilter({ genre, read, author, tag, q }) {
  return {
    ...(genre !== null && { genre }),
    ...(read !== null && { read }),
    ...(author !== null && { author }),
    ...(tag !== null && { tags: tag }),
    ...(q !== null && { title: { $regex: escapeRegex(q), $options: 'i' } }),
  };
}

// ---------- Author routes ----------

// GET /api/books -> list with filters, sorting and paging.
// The body stays an array; the total for the same filter goes in X-Total-Count.
app.get('/api/books', async (req, res) => {
  const parsed = parseListQuery(req.query);
  if (parsed.error) {
    return res.status(400).json({ error: parsed.error });
  }

  const { sort, order, page, limit } = parsed.options;
  const filter = buildBookFilter(parsed.options);
  const direction = order === 'desc' ? -1 : 1;

  // _id is a tie-breaker so the order (and the paging) is stable
  const [books, total] = await Promise.all([
    Book.find(filter)
      .sort({ [sort]: direction, _id: direction })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(AUTHOR_POPULATE),
    Book.countDocuments(filter),
  ]);

  res.status(200).set('X-Total-Count', String(total)).json(books);
});

// GET /api/authors/:id -> one author
app.get('/api/authors/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    return sendInvalidId(res, id);
  }

  const author = await Author.findById(id);
  if (!author) {
    return sendNotFound(res, 'Author', id);
  }

  res.status(200).json(author);
});

// POST /api/authors -> create an author (duplicate name -> 409 from the unique index)
app.post('/api/authors', async (req, res) => {
  if (!isPlainObject(req.body)) {
    return sendNotObject(res);
  }

  const author = await Author.create(pickFields(req.body, AUTHOR_FIELDS));
  res.status(201).location(`/api/authors/${author.id}`).json(author);
});

// PATCH /api/authors/:id -> change only the fields sent (find -> change -> save)
app.patch('/api/authors/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    return sendInvalidId(res, id);
  }
  if (!isPlainObject(req.body)) {
    return sendNotObject(res);
  }

  const author = await Author.findById(id);
  if (!author) {
    return sendNotFound(res, 'Author', id);
  }

  author.set(pickFields(req.body, AUTHOR_FIELDS));
  await author.save();
  res.status(200).json(author);
});

// DELETE /api/authors/:id -> only an author who has no books.
// MongoDB does not protect references, so the check is done here.
app.delete('/api/authors/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    return sendInvalidId(res, id);
  }

  const author = await Author.findById(id);
  if (!author) {
    return sendNotFound(res, 'Author', id);
  }

  const bookCount = await Book.countDocuments({ author: id });
  if (bookCount > 0) {
    return res.status(409).json({
      error: `Cannot delete "${author.name}": the author still has ${bookCount} book(s)`,
    });
  }

  await author.deleteOne();
  res.status(204).end();
});

// ---------- Book routes ----------

// GET /api/books -> all books, oldest first, authors populated
app.get('/api/books', async (req, res) => {
  const books = await Book.find().sort({ createdAt: 1, _id: 1 }).populate(AUTHOR_POPULATE);
  res.status(200).json(books);
});

// GET /api/books/:id -> one book with its author populated
app.get('/api/books/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    return sendInvalidId(res, id);
  }

  const book = await Book.findById(id).populate(AUTHOR_POPULATE);
  if (!book) {
    return sendNotFound(res, 'Book', id);
  }

  res.status(200).json(book);
});

// POST /api/books -> create a book from a complete body
app.post('/api/books', async (req, res) => {
  if (!isPlainObject(req.body)) {
    return sendNotObject(res);
  }

  const fields = pickFields(req.body, BOOK_FIELDS);
  if (fields.author !== undefined && (await authorIsMissing(fields.author))) {
    return sendUnknownAuthor(res, fields.author);
  }

  const book = new Book(fields);
  await book.save(); // validation + unique index (409) happen here
  await book.populate(AUTHOR_POPULATE);
  res.status(201).location(`/api/books/${book.id}`).json(book);
});

// PUT /api/books/:id -> replace a book with a complete body (find -> change -> save).
// Optional fields that are omitted return to their defaults.
app.put('/api/books/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    return sendInvalidId(res, id);
  }
  if (!isPlainObject(req.body)) {
    return sendNotObject(res);
  }

  const book = await Book.findById(id);
  if (!book) {
    return sendNotFound(res, 'Book', id);
  }

  const fields = pickFields(req.body, BOOK_FIELDS);
  if (fields.author !== undefined && (await authorIsMissing(fields.author))) {
    return sendUnknownAuthor(res, fields.author);
  }

  // Required fields that are missing become undefined -> "required" errors
  book.set({ title: undefined, author: undefined, year: undefined, ...BOOK_DEFAULTS, ...fields });
  await book.save();
  await book.populate(AUTHOR_POPULATE);
  res.status(200).json(book);
});

// PATCH /api/books/:id -> change only the fields sent (find -> change -> save).
// save() validates the whole book, so the rating rule still applies.
app.patch('/api/books/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    return sendInvalidId(res, id);
  }
  if (!isPlainObject(req.body)) {
    return sendNotObject(res);
  }

  const book = await Book.findById(id);
  if (!book) {
    return sendNotFound(res, 'Book', id);
  }

  const fields = pickFields(req.body, BOOK_FIELDS);
  if (fields.author !== undefined && (await authorIsMissing(fields.author))) {
    return sendUnknownAuthor(res, fields.author);
  }

  book.set(fields);
  await book.save();
  await book.populate(AUTHOR_POPULATE);
  res.status(200).json(book);
});

// DELETE /api/books/:id -> 204 with no body
app.delete('/api/books/:id', async (req, res) => {
  const { id } = req.params;
  if (!isValidId(id)) {
    return sendInvalidId(res, id);
  }

  const deleted = await Book.findByIdAndDelete(id);
  if (!deleted) {
    return sendNotFound(res, 'Book', id);
  }

  res.status(204).end();
});

// ---------- Statistics ----------

// GET /api/stats -> computed by MongoDB's aggregation pipeline on every request
app.get('/api/stats', async (req, res) => {
  const [summaryRows, genreRows] = await Promise.all([
    Book.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          read: { $sum: { $cond: ['$read', 1, 0] } },
          averageRating: { $avg: '$rating' }, // $avg ignores null ratings
        },
      },
    ]),
    Book.aggregate([{ $group: { _id: '$genre', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
  ]);

  // An empty collection gives no summary row at all
  const summary = summaryRows[0] ?? { total: 0, read: 0, averageRating: null };

  res.status(200).json({
    total: summary.total,
    read: summary.read,
    unread: summary.total - summary.read,
    averageRating:
      summary.averageRating === null ? null : Math.round(summary.averageRating * 10) / 10,
    byGenre: Object.fromEntries(genreRows.map((row) => [row._id, row.count])),
  });
});

// GET /api/crash -> deliberately throws inside an async handler.
// Kept on purpose (documented in the README) to prove that Express 5
// forwards rejected promises to the error-handling middleware.
app.get('/api/crash', async () => {
  await Book.countDocuments();
  throw new Error('Deliberate crash to test the error-handling middleware');
});

// 404 fallback: any /api request that matched no route
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Error-handling middleware (4 parameters, registered after all routes)
app.use((err, req, res, next) => {
  // If a response was already started, let Express close the connection
  if (res.headersSent) {
    return next(err);
  }

  // Malformed JSON body -> 400 with a JSON error (not Express's HTML page)
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Request body contains malformed JSON' });
  }

  // Known database errors -> 400 / 409
  const translated = translateDatabaseError(err);
  if (translated) {
    return res.status(translated.status).json(translated.body);
  }

  // Anything else: log on the server, hide details from the client
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

// Connect to MongoDB BEFORE accepting requests.
// A short serverSelectionTimeoutMS makes a missing database fail fast.
try {
  await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  // Wait until the indexes (including the unique ones) are built
  await Promise.all([Author.init(), Book.init()]);
  console.log(`Connected to MongoDB at ${MONGODB_URI}`);
} catch (error) {
  console.error(`Could not connect to MongoDB at ${MONGODB_URI}: ${error.message}`);
  process.exit(1);
}

app.listen(PORT, (error) => {
  if (error) {
    throw error;
  }
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`Allowed client origin: ${CLIENT_ORIGIN}`);
});