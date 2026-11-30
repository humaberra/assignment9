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
- the file is named `compose.yaml`, as in the required project structure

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

---

## 4. Testing evidence

All requests below were run with `curl --include` (Git Bash) against a freshly
seeded database (`npm run seed`). They cover every case required in Section 7,
plus malformed JSON, a repeated query parameter, an unknown route and a PATCH
that sends only `read`.

### curl evidence

#### 1. GET /api/stats (before the change)

```
$ curl --include http://localhost:3000/api/stats
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 127
ETag: W/"7f-0LTOD0F26xAABnrHuZTsESRPUCE"
Date: Mon, 30 Nov 2026 16:41:36 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":8,"read":4,"unread":4,"averageRating":4.7,"byGenre":{"fantasy":2,"fiction":3,"history":1,"non-fiction":1,"science":1}}
```

#### 2. 200: list with several query parameters (X-Total-Count)

```
$ curl --include "http://localhost:3000/api/books?genre=fiction&tag=classic&sort=year&order=desc&limit=2"
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
X-Total-Count: 3
Content-Type: application/json; charset=utf-8
Content-Length: 550
ETag: W/"226-f+97aYuVKLLK3XkoxAm1v2hQJgU"
Date: Mon, 30 Nov 2026 16:41:36 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"title":"Dune","author":{"name":"Frank Herbert","id":"6b0da73e45fe4eda1b683303"},"year":1965,"genre":"fiction","read":true,"rating":5,"tags":["classic","space"],"createdAt":"2026-11-30T16:41:34.192Z","updatedAt":"2026-11-30T16:41:34.192Z","id":"6b0da73e45fe4eda1b68330a"},{"title":"1984","author":{"name":"George Orwell","id":"6b0da73e45fe4eda1b683307"},"year":1949,"genre":"fiction","read":true,"rating":5,"tags":["classic","dystopia"],"createdAt":"2026-11-30T16:41:34.192Z","updatedAt":"2026-11-30T16:41:34.192Z","id":"6b0da73e45fe4eda1b68330e"}]
```

#### 3. 200: one book with the populated author

```
$ curl --include http://localhost:3000/api/books/6b0da73e45fe4eda1b68330a
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 272
ETag: W/"110-x4Kyejrvp+HOJz2U4PJKdBgQp5I"
Date: Mon, 30 Nov 2026 16:41:36 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Dune","author":{"name":"Frank Herbert","id":"6b0da73e45fe4eda1b683303"},"year":1965,"genre":"fiction","read":true,"rating":5,"tags":["classic","space"],"createdAt":"2026-11-30T16:41:34.192Z","updatedAt":"2026-11-30T16:41:34.192Z","id":"6b0da73e45fe4eda1b68330a"}
```

#### 4. 201: create a book (Location header)

```
$ curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title":"The Universe in a Nutshell","author":"6b0da73e45fe4eda1b683306","year":2001,"genre":"science","tags":["Physics"," Space "]}'
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/books/6b0da740cd39e27754f98d76
Content-Type: application/json; charset=utf-8
Content-Length: 300
ETag: W/"12c-kwMwmADiMAG5wnrnjc53qtr1BzA"
Date: Mon, 30 Nov 2026 16:41:36 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"The Universe in a Nutshell","author":{"name":"Stephen Hawking","id":"6b0da73e45fe4eda1b683306"},"year":2001,"genre":"science","read":false,"rating":null,"tags":["physics","space"],"createdAt":"2026-11-30T16:41:36.319Z","updatedAt":"2026-11-30T16:41:36.319Z","id":"6b0da740cd39e27754f98d76"}
```

#### 5. GET /api/stats (after the change: one more science book)

```
$ curl --include http://localhost:3000/api/stats
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 127
ETag: W/"7f-Cv9I5nnPeTWulN7unMVKWxZCnqQ"
Date: Mon, 30 Nov 2026 16:41:36 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":9,"read":4,"unread":5,"averageRating":4.7,"byGenre":{"fantasy":2,"fiction":3,"history":1,"non-fiction":1,"science":2}}
```

#### 6. 400: invalid body (details)

```
$ curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title":"   ","year":3000,"genre":"poetry","tags":["a","b","c","d","e","f"]}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 254
ETag: W/"fe-UcFSVQ5qzYRns7vazxbbr9sHrDA"
Date: Mon, 30 Nov 2026 16:41:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["author is required","title is required","year must be an integer between 1000 and the current year","genre must be one of: fiction, non-fiction, science, history, fantasy, other","a book can have at most 5 tags"]}
```

#### 7. 400: rating for a book that is not read

```
$ curl --include -X PATCH http://localhost:3000/api/books/6b0da740cd39e27754f98d76 -H "Content-Type: application/json" -d '{"rating":4}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 84
ETag: W/"54-RtLFNsYU7OR5GYvq+rBzhJIgbqs"
Date: Mon, 30 Nov 2026 16:41:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["rating is only allowed when read is true"]}
```

#### 8. 400: malformed id

```
$ curl --include http://localhost:3000/api/books/abc
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 70
ETag: W/"46-EOUYxYyEQk3NkFjJJ9JRuwV3d3I"
Date: Mon, 30 Nov 2026 16:41:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid id \"abc\": it must be a 24-character hex ObjectId"}
```

#### 9. 404: well-formed id that does not exist

```
$ curl --include http://localhost:3000/api/books/000000000000000000000000
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-lS81OEVu224vHSE/1lAYnsWuPPU"
Date: Mon, 30 Nov 2026 16:41:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id 000000000000000000000000 not found"}
```

#### 10. 400: author id that does not exist

```
$ curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title":"Ghost Book","author":"000000000000000000000000","year":2000}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 82
ETag: W/"52-uzjxQivoSaApBtfoSueEiJc0VXw"
Date: Mon, 30 Nov 2026 16:41:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"author \"000000000000000000000000\" does not match any existing author"}
```

#### 11. 409: duplicate book (same title in another case, same author)

```
$ curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title":"dune","author":"6b0da73e45fe4eda1b683303","year":1965}'
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 64
ETag: W/"40-3Fyiw3pFbWgyBAldzVf7Q/Mbanw"
Date: Mon, 30 Nov 2026 16:41:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"A book with this title by this author already exists"}
```

#### 12. 409: delete an author who still has books

```
$ curl --include -X DELETE http://localhost:3000/api/authors/6b0da73e45fe4eda1b683307
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 75
ETag: W/"4b-tY9p8crlLRXNQIkvvdiZrd4JZZY"
Date: Mon, 30 Nov 2026 16:41:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete \"George Orwell\": the author still has 2 book(s)"}
```

#### 13. 204: delete a book

```
$ curl --include -X DELETE http://localhost:3000/api/books/6b0da740cd39e27754f98d76
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Date: Mon, 30 Nov 2026 16:41:37 GMT
Connection: keep-alive
Keep-Alive: timeout=5


```

#### 14. 404: the same delete repeated

```
$ curl --include -X DELETE http://localhost:3000/api/books/6b0da740cd39e27754f98d76
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-IIQ578x1VV0WIq1S8t+FPz57r6E"
Date: Mon, 30 Nov 2026 16:41:38 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id 6b0da740cd39e27754f98d76 not found"}
```

#### 15. 400: malformed JSON

```
$ curl --include -X POST http://localhost:3000/api/books -H "Content-Type: application/json" -d '{"title": "Broken"'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 48
ETag: W/"30-aN4vOcZSAqz3S4T1znDK+th71A4"
Date: Mon, 30 Nov 2026 16:41:38 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Request body contains malformed JSON"}
```

#### 16. 400: repeated query parameter

```
$ curl --include "http://localhost:3000/api/books?genre=fiction&genre=history"
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 55
ETag: W/"37-8pR1kKbNTURjBwXLtJvNqG3oFeQ"
Date: Mon, 30 Nov 2026 16:41:38 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Query parameter must not be repeated: genre"}
```

#### 17. 404: unknown /api route

```
$ curl --include http://localhost:3000/api/nothing
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 21
ETag: W/"15-bm7tJgu8FHlq5QU+Y6gDxOGPfRc"
Date: Mon, 30 Nov 2026 16:41:38 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Not found"}
```

#### 18. 400: PATCH with only `read: false` on a rated book

The rating rule is checked even when only `read` is sent, because PATCH uses
find → change → `save()` and the whole document is validated.

```
$ curl --include -X PATCH http://localhost:3000/api/books/<id of Dune> -H "Content-Type: application/json" -d '{"read":false}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 84
Date: Mon, 30 Nov 2026 17:24:15 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["rating is only allowed when read is true"]}
```

### mongosh evidence

#### db.books.findOne()

```
{
  _id: ObjectId('6b0da73e45fe4eda1b68330a'),
  title: 'Dune',
  author: ObjectId('6b0da73e45fe4eda1b683303'),
  year: 1965,
  genre: 'fiction',
  read: true,
  rating: 5,
  tags: [ 'classic', 'space' ],
  __v: 0,
  createdAt: ISODate('2026-11-30T16:41:34.192Z'),
  updatedAt: ISODate('2026-11-30T16:41:34.192Z')
}
```

#### db.authors.findOne()

```
{
  _id: ObjectId('6b0da73e45fe4eda1b683303'),
  name: 'Frank Herbert',
  born: 1920,
  __v: 0,
  createdAt: ISODate('2026-11-30T16:41:34.186Z'),
  updatedAt: ISODate('2026-11-30T16:41:34.186Z')
}
```

#### db.books.getIndexes()

```
[
  { v: 2, key: { _id: 1 }, name: '_id_' },
  {
    v: 2,
    key: { title: 1, author: 1 },
    name: 'title_1_author_1',
    unique: true,
    collation: {
      locale: 'en',
      caseLevel: false,
      caseFirst: 'off',
      strength: 2,
      numericOrdering: false,
      alternate: 'non-ignorable',
      maxVariable: 'punct',
      normalization: false,
      backwards: false,
      version: '57.1'
    }
  },
  { v: 2, key: { author: 1 }, name: 'author_1' }
]
```

#### What the mongosh output shows

- **`db.books.findOne()`**: the book stores its author **only as a reference**,
  `author: ObjectId('...')`: there is no name inside the book document. The name
  in the API response comes from `populate`, which reads the `authors`
  collection. The tags, on the other hand, are **embedded** directly in the book
  as an array of strings. In the database the fields are `_id` and `__v`; the
  API never shows them because of the shared `toJSON` transform.
- **`db.authors.findOne()`**: an author is its own document in its own
  collection. Its `_id` is exactly the value stored in the book's `author`
  field. `createdAt` and `updatedAt` are maintained by Mongoose (`timestamps`).
- **`db.books.getIndexes()`**: besides the default `_id_` index there is
  **`title_1_author_1` with `unique: true`** and a **collation with
  `strength: 2`**. Strength 2 compares letters without looking at upper/lower
  case, so "Dune" and "dune" by the same author are the same key, which is why
  request 11 above was a `409`. `author_1` is a normal index that makes
  "books of this author" fast (the author filter and the check before deleting
  an author).

---

## 5. Reasoning questions

### 1. Persistence
Restarting only the server and running `docker compose down` + `up -d` both kept `total: 8`, but `docker compose down -v` + `up -d` gave `total: 0` (I did not seed in between).
The data lives neither in the server process nor in the container, but in the **named volume** `mongo-data`, mounted at `/data/db` (the `volumes:` part of `compose.yaml`).
`down` removes the container and keeps the volume, so the new container finds the old data.
`down -v` also deletes the volume (`Volume assignment9_mongo-data Removed`), so MongoDB starts with an empty database.

### 2. `unique`
Creating "Dune" by Frank Herbert a second time (in a scratch script) gave a
**`MongoServerError` with `code: 11000`** ("E11000 duplicate key error ...
index: title_1_author_1"), and `error instanceof mongoose.Error.ValidationError`
was `false`. `unique` is not a validator: Mongoose only uses it to **create a
unique index**, and the check happens inside MongoDB when the document is
written, because only the database can see all documents at once (a "search
first" check could miss a duplicate created at the same moment). My error helper
`translateDatabaseError` checks `error.code === 11000` and answers `409`
(request 11 in the evidence).

### 3. Update validators
In a scratch script, `findByIdAndUpdate` with **no options** saved the impossible year 3000 without any error, while the same update with `runValidators: true` failed with a `ValidationError` ("year must be an integer between 1000 and the current year").
So update queries skip the schema validators by default, and I restored the original year afterwards.
Even with `runValidators`, only the updated fields are checked and `this` is the query instead of the document, so a rule that depends on another field (a rating needs `read: true`) cannot work there.
With find → change → `save()` the whole document is validated every time, which is why `PATCH` and `PUT` use it.

### 4. Not found vs invalid
A **malformed** id is a string that cannot be an ObjectId at all (for example
`abc`); a **well-formed** id is 24 hex characters, so it is a valid ObjectId that
simply belongs to no document (for example `000000000000000000000000`). For a
malformed id Mongoose cannot cast it and the query fails with a `CastError`; for a
well-formed one the query runs normally and `findById` returns `null`. My API
checks every `:id` with `isObjectIdOrHexString` first and answers `400` for a
malformed id, and `404` when the query returns `null` (requests 8 and 9).

### 5. Embedding vs referencing
The tags are small strings that belong only to one book, have no data of their
own and are always shown together with the book, so embedding them keeps them in
the same document and needs no extra query. An author is shared by several books
and has its own data (name, born) that can change, so storing it once and
referencing it means a rename only changes one document. If tags got their own
data (a description, a colour) or had to be renamed for every book at once, I
would move them to their own collection and reference them; if an author were
only a name that is never edited, I could embed the name in the book.

### 6. Integrity and `populate`
I temporarily disabled my check (`if (false && bookCount > 0)`), deleted James Clear, who still had "Atomic Habits", and got `204`; requesting the book then returned it with **`"author": null`**. The book still stores the old ObjectId, but `populate` finds no author with that id, because MongoDB itself never protects references. With Mongoose's debug option I saw that a list of ten books with `populate` sends only **two queries**: one `books.find(...)` with `limit: 10`, then **one** `authors.find({ _id: { $in: [...] } })` with the distinct author ids (8 books but 7 ids, because Orwell has two books). I restored the check with `git checkout` and re-seeded the database.

### 7. Secrets and configuration
The real connection string is only in **`server/.env`**, which is in
`.gitignore` and never committed. `server/.env.example` (committed) contains only
the local placeholder `mongodb://127.0.0.1:27017/readinglist`, and the same local
value is the fallback in `server.js` and `seed.js`; it has no password. A
classmate copies `.env.example` to `.env`; to use a hosted database such as
MongoDB Atlas, they only put the Atlas `mongodb+srv://...` string in their own
`.env` (or in the hosting platform's environment variables), without editing any
code, and that string must never be committed because it contains a password.

---

## 6. Self-study notes

- **Case-insensitive uniqueness.** I used a unique compound index
  `{ title: 1, author: 1 }` with a **collation** `{ locale: 'en', strength: 2 }`.
  Strength 2 compares base letters and accents but ignores case, so the index
  treats "Dune" and "dune" as the same key. Tested with request 11 (`dune` → `409`)
  and visible in `db.books.getIndexes()`.
- **Statistics with the aggregation pipeline.** I chose `$group` so MongoDB
  does the counting and averaging and only the small result travels to Node,
  instead of loading every book. `$avg` ignores `null` ratings and returns `null`
  when no book is rated, which is exactly the rule for `averageRating`.
- **`isValidObjectId` vs `isObjectIdOrHexString`.** `isObjectIdOrHexString`
  accepts only an ObjectId or a 24-character hex string, which is exactly what my
  ids look like, so I use it. `isValidObjectId` is the looser one: it asks whether
  a value *could be cast* to an ObjectId. Many older articles say it returns `true`
  for any 12-character string; in my test with Mongoose 9.13 it returned `false`
  for `"aaaaaaaaaaaa"`, so that behaviour has changed. I corrected a comment in
  `server.js` after this test.
- **Logging queries.** `mongoose.set('debug', true)` prints every query that
  Mongoose sends. It showed that `populate` is a second query with `$in`, not a
  join.
- **`lean()`.** It returns plain JavaScript objects instead of Mongoose
  documents. They are faster, but they have no `toJSON` method, so the schema's
  transform does not run: my test showed the keys `_id` and `__v`, and the JSON
  started with `"_id"`. That would leak `_id` to the client, so I do not use
  `lean()` in the routes.
- **MongoDB logs.** `docker compose logs mongo --tail 30` showed why the `mongo:8`
  container stopped immediately (see *Challenges*).

---

## 7. Challenges

- **MongoDB 8 did not start in Docker.** `docker compose up -d` said "Started",
  but the container exited at once. `docker compose logs mongo` showed
  "MongoDB cannot start: Linux kernel versions 6.19.0 through 7.0.13 have a known
  incompatibility with this version of MongoDB" (SERVER-121912). Docker Desktop's
  kernel was `7.0.12-linuxkit`. The `GLIBC_TUNABLES` workaround did not help
  because the newest images stop on purpose after a version check, so I pinned
  the image to **`mongo:8.0.4`**, which is still MongoDB major version 8.
- **A file saved too late.** I once committed `package.json` before saving it in
  VS Code, so the scripts were still missing `--env-file`; I noticed it from the
  `npm run dev` output and fixed it in a separate commit.
- **A broken paste.** While editing `server.js` part of the file was lost, and
  `GET /api/authors` returned `404 Not found` from the fallback route. I replaced
  the file with the complete version and committed the fix separately.
- **curl and JSON quotes.** To avoid PowerShell's quoting problems with JSON
  bodies, I collected the curl evidence with a small script in Git Bash.
- **Terminals and folders.** Several commands failed only because the terminal
  was in the wrong folder (`server/` vs the repository root); running the server,
  the client and git in separate terminals helped.
