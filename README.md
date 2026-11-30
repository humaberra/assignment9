# Assignment 10 – Reading List with MongoDB

**Hüma Berra Kolukısa – 230408056**
Web Programming – Fall 2026

The Reading List application from Assignment 9, now backed by a real database:
books and authors are stored in **MongoDB** (run locally with **Docker Compose**)
and accessed with **Mongoose**. Every book **references** an author (`populate`),
and the tags are **embedded** in the book document.

---

## 1. How to install and run

### Requirements
- Node.js (current LTS) and npm
- Docker Desktop (for MongoDB)

### 1.1 Database (MongoDB with Docker Compose)
From the repository root:

```bash
docker compose up -d          # starts MongoDB on 127.0.0.1:27017
docker compose ps             # the "mongo" service should be "running"
docker compose logs mongo     # MongoDB's own log (useful when something fails)
```

`compose.yaml` defines one service:
- image pinned to MongoDB major version 8 (`mongo:8.0.4`, see *Challenges*)
- port published **to this computer only** (`127.0.0.1:27017:27017`)
- data stored in the **named volume** `mongo-data`

### 1.2 Server (Express 5 + Mongoose) – port 3000
```bash
cd server
npm install
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
npm run seed                  # empties both collections, inserts 7 authors and 8 books
npm run dev                   # node --watch --env-file=.env server.js
```

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port of the API |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The **only** origin allowed by CORS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | MongoDB connection string |

The server **connects to MongoDB before it listens** and waits for the models'
indexes (`Model.init()`). If MongoDB is not reachable it prints
`Could not connect to MongoDB at ...` after about 5 seconds
(`serverSelectionTimeoutMS: 5000`) and exits with code 1.

### 1.3 Client (React + Vite) – port 5173
```bash
cd client
npm install
cp .env.example .env          # VITE_API_URL=http://localhost:3000
npm run dev
```
Open http://localhost:5173.

> `.env` files are listed in `.gitignore` and are **never committed**;
> only the `.env.example` files with placeholder values are.

---

## 2. File organization

```
assignment9/                      (same repository as Assignment 9)
 ├─ compose.yaml                  MongoDB service, named volume, local-only port
 ├─ server/
 │   ├─ models/
 │   │   ├─ toJSON.js             shared toJSON transform (_id -> id, no __v)
 │   │   ├─ Author.js             Author schema and model (unique name)
 │   │   └─ Book.js               Book schema: validation, rating rule, tags, indexes
 │   ├─ server.js                 Express app: routes, query options, stats, errors
 │   ├─ seed.js                   npm run seed
 │   ├─ .env.example
 │   └─ package.json
 ├─ client/
 │   ├─ src/
 │   │   ├─ api/
 │   │   │   ├─ request.js        the ONLY place that calls fetch (shared helper)
 │   │   │   ├─ books.js          book requests (+ X-Total-Count)
 │   │   │   └─ authors.js        author requests
 │   │   ├─ components/           BookForm, BookList, BookItem, BookFilters,
 │   │   │                        StatsPanel, AuthorManager, Pagination, ErrorMessage
 │   │   ├─ App.jsx               state, effects (with AbortController), handlers
 │   │   ├─ constants.js          genres and page size
 │   │   └─ main.jsx
 │   └─ .env.example
 ├─ .gitignore
 └─ README.md
```

`booksStore.js` and `validate.js` from Assignment 9 were removed in a commit of
their own: storage is now MongoDB, and the validation rules live in the schemas.

---

## 3. API overview and design decisions

### Resources
- **Author**: `name` (required, 1–100 characters after trimming, **unique**),
  `born` (optional integer between 1000 and the current year), timestamps.
- **Book**: `title`, `author` (ObjectId **reference** to an Author), `year`,
  `genre` (enum, default `other`), `read` (default `false`), `rating`
  (1–5 or `null`, only allowed when `read` is `true`), `tags` (**embedded** array,
  at most 5, each trimmed, lower case, 1–20 characters), timestamps.

All rules are in the schemas (`required`, `min`, `max`, `minLength`, `maxLength`,
`enum`, `default`, custom validators for the integer checks, the rating rule and
the number of tags). Both schemas use the **same `toJSON` transform**
(`models/toJSON.js`), so the JSON never contains `_id` or `__v`. Inside a book,
the author is populated with only `{ "id", "name" }`.

### Routes
| Method and path | Success | Errors |
| --- | --- | --- |
| `GET /api/authors` | `200` (sorted by name) | — |
| `GET /api/authors/:id` | `200` | `400`, `404` |
| `POST /api/authors` | `201` + `Location` | `400`, `409` |
| `PATCH /api/authors/:id` | `200` | `400`, `404`, `409` |
| `DELETE /api/authors/:id` | `204` | `400`, `404`, `409` (author still has books) |
| `GET /api/books` | `200` + `X-Total-Count` | `400` |
| `GET /api/books/:id` | `200` (author populated) | `400`, `404` |
| `POST /api/books` | `201` + `Location` | `400`, `409` |
| `PUT /api/books/:id` | `200` | `400`, `404`, `409` |
| `PATCH /api/books/:id` | `200` | `400`, `404`, `409` |
| `DELETE /api/books/:id` | `204` | `400`, `404` |
| `GET /api/stats` | `200` | — |

### Important decisions
- **Malformed id → 400, unknown id → 404.** Every `:id` is checked with
  `mongoose.isObjectIdOrHexString` before any query.
- **Unknown fields and `id` in a body are ignored**: only the known fields are
  copied (`pickFields`), and the schemas use strict mode.
- **The author of a book must exist**: before saving, `Author.exists()` is
  checked; otherwise `400` with a clear message.
- **Deleting an author who still has books → 409.** MongoDB does not enforce
  references, so `Book.countDocuments({ author })` is checked in the route.
- **PATCH and PUT use find → change → `save()`**, so Mongoose validates the
  whole document and the rating rule works when only `read` or only `rating`
  is sent. For `PUT`, omitted optional fields go back to their defaults.
- **One error-translation helper** (`translateDatabaseError` in `server.js`).
  Express 5 forwards the rejected promise of every async route to the error
  middleware, which calls this single function for every route:
  `ValidationError` → `400` with `details` (one message per field),
  `CastError` → `400`, duplicate key `11000` → `409`. Anything else is a real
  server error: logged, and answered with `500 {"error":"Something went wrong"}`.
- The `409` for duplicates comes **only from the unique indexes**
  (no "search first, then insert").
- Malformed JSON → `400` JSON error; unknown `/api` route → `404 {"error":"Not found"}`.
- **CORS** allows only `CLIENT_ORIGIN` and exposes `X-Total-Count` and
  `Location`, so the browser lets the client read them.

### Query options for `GET /api/books`
`genre`, `read`, `author`, `tag`, `q` (case-insensitive text in the title; the
text is escaped before it becomes a regular expression), `sort`
(`title`, `year`, `rating`, `createdAt`; default `createdAt`), `order`
(`asc`/`desc`), `limit` (1–50, default 10) and `page` (default 1). Parameters can
be combined. An invalid or **repeated** parameter is a `400`. The body is an
array of books; the total for the same filter (before paging) is in the
`X-Total-Count` header. The page query and the count run at the same time with
`Promise.all`. `_id` is used as a tie-breaker so paging is stable.

**Where do books without a rating appear when sorting by `rating`?**
With `order=asc` the unrated books (`rating: null`) come **first**, and with
`order=desc` they come **last**. MongoDB compares values of different types in a
fixed order (BSON comparison order), and `null` is smaller than every number, so
it is treated like the lowest possible rating. (In Assignment 9 I sorted in
JavaScript and always put them last; now the database decides.)

### Statistics
`GET /api/stats` is computed on every request with the **aggregation pipeline**
(`$group`), not by loading every book into JavaScript: one `$group` counts the
total, the read books and the average rating (`$avg` ignores `null`), and a
second `$group` counts the books per genre. The two pipelines run in parallel.

### The React client
- The API module is split into `api/request.js` (one shared helper),
  `api/books.js` and `api/authors.js`; components never call `fetch`.
- Author **select** in the add/edit form, the author's **name** in the list,
  a small **Authors** panel to add and delete authors (a `409` message is shown),
  and an **author filter**.
- **Tags** are edited as a comma-separated input and shown as chips.
- **Page controls** (previous / next / "Page X of Y") use `X-Total-Count` and
  are disabled when there is no previous or next page. After deleting the last
  book of a page, the client goes back one page.
- A `400` response shows the main message **and every item of `details`**.
- The screen only changes after the server confirms; submit buttons are disabled
  while a request is running; stale list requests are aborted.