# Assignment 11 – A Multi-User Reading List (JWT, bcrypt, roles)

**Hüma Berra Kolukısa – 230408056**  
Web Programming – Fall 2026

The Reading List application from Assignment 10, now **multi-user**: people
register and log in, passwords are stored as **bcrypt** hashes, the API
recognises users through **JSON Web Tokens** sent in an
`Authorization: Bearer` header, every user sees and changes **only their own
books**, and changing or deleting authors is reserved for **administrators**.
The React client has a login and registration page, keeps the session between
reloads and protects its pages with React Router.

Work for this assignment starts after the tag `assignment10-final`.

---

## 1. How to install and run

### Requirements
- Node.js (current LTS) and npm
- Docker Desktop (for MongoDB)
- Git Bash (for the `curl` commands in this README)

### 1.1 Database (MongoDB with Docker Compose) – port 27017
From the repository root (unchanged since Assignment 10):

```bash
docker compose up -d          # starts MongoDB (mongo:8.0.4) on 127.0.0.1:27017
docker compose ps             # the "mongo" service should be "running"
```

### 1.2 Server (Express 5 + Mongoose) – port 3000
```bash
cd server
npm install                   # express, mongoose, cors, bcrypt, jsonwebtoken
cp .env.example .env          # Windows PowerShell: Copy-Item .env.example .env
```

Then edit `server/.env`. **`JWT_SECRET` must be replaced**: the placeholder is
too short on purpose, and the server refuses to start with it. Generate a strong
random secret with Node's `crypto` module and paste it in:

```bash
node -e "import('node:crypto').then(c => console.log(c.randomBytes(48).toString('base64url')))"
```

| Variable | Example / default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port of the API |
| `CLIENT_ORIGIN` | `http://localhost:5173` | The **only** origin allowed by CORS |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/readinglist` | MongoDB connection string |
| `JWT_SECRET` | *(required, ≥ 32 characters)* | Secret that signs the tokens (HS256). Missing or shorter → the server prints a message and exits with code 1 **before listening** |
| `JWT_EXPIRES_IN` | `1h` | Token lifetime: `1h`, `15m`, `30s` or a number of seconds |
| `SEED_PASSWORD` | *(required by `npm run seed`)* | Password of every account created by the seed script |
| `ADMIN_EMAIL` | `admin@example.com` | Administrator created by `npm run seed-admin` |
| `ADMIN_PASSWORD` | *(required by `npm run seed-admin`)* | Its password (8 characters to 72 bytes) |

```bash
npm run seed                  # empties books, authors AND users, then inserts sample data
npm run seed-admin            # creates (or replaces) the administrator from ADMIN_EMAIL / ADMIN_PASSWORD
npm run dev                   # node --watch --env-file=.env server.js
```

`npm run seed` creates **alice@example.com** and **bob@example.com** (normal
users) and **admin@example.com** (administrator), all with the password from
`SEED_PASSWORD`, plus 7 authors and 10 books spread between alice (6) and bob (4).
Both of them own "Dune", which shows that the unique rule is now per user. The
seed also runs `Book.syncIndexes()`, which **drops the old unique
`{ title, author }` index** of Assignment 10, so run it once after pulling.

**Administrators can only be created by these two scripts, never through the API.**
If `ADMIN_EMAIL` is the same as the seeded admin, `seed-admin` replaces its
password; if it is a new email, a second administrator account is created.

Other scripts: `npm run evidence` (runs all `curl` requests of section 5 and writes
`server/curl-evidence.md`) and `npm run bcrypt-timing` (reasoning question 2).

### 1.3 Client (React + Vite + React Router) – port 5173
```bash
cd client
npm install                   # react, react-dom, react-router
cp .env.example .env          # VITE_API_URL=http://localhost:3000
npm run dev
```
Open http://localhost:5173 and log in as `alice@example.com` with the seed password,
or create a new account with "Create one".

> `.env` files are listed in `.gitignore` and are **never committed**;
> only the `.env.example` files with placeholder values are.

---

## 2. File organization

```
assignment9/                      (same repository since Assignment 9)
 ├─ compose.yaml                  MongoDB service, named volume, local-only port
 ├─ server/
 │   ├─ models/
 │   │   ├─ toJSON.js             shared transform: _id -> id, removes __v AND passwordHash
 │   │   ├─ User.js               User schema (email, passwordHash select:false, role), password rules, bcrypt cost
 │   │   ├─ Author.js             Author schema (unique name)
 │   │   └─ Book.js               Book schema: owner (immutable), per-owner unique index
 │   ├─ middleware/
 │   │   ├─ logger.js             requestLogger (method, URL, status, duration on "finish")
 │   │   ├─ validateId.js         validateId (malformed :id -> 400)
 │   │   └─ auth.js               requireAuth, requireRole(...roles), signToken, sendUnauthorized
 │   ├─ scripts/
 │   │   ├─ evidence.js           npm run evidence: every curl request of section 5
 │   │   └─ bcrypt-timing.js      npm run bcrypt-timing: cost 10 / 12 / 14
 │   ├─ server.js                 configuration checks, middleware order, routes, error handler
 │   ├─ seed.js                   npm run seed
 │   ├─ seed-admin.js             npm run seed-admin
 │   ├─ .env.example
 │   └─ package.json
 ├─ client/
 │   ├─ src/
 │   │   ├─ api/
 │   │   │   ├─ request.js        the ONLY place that calls fetch: Bearer header, 401 handler
 │   │   │   ├─ auth.js           login, register, getMe
 │   │   │   ├─ books.js          book requests (+ X-Total-Count)
 │   │   │   └─ authors.js        author requests (PATCH / DELETE are admin only)
 │   │   ├─ components/           UserBar, BookForm, BookList, BookItem, BookFilters,
 │   │   │                        StatsPanel, AuthorManager, Pagination, ErrorMessage
 │   │   ├─ pages/
 │   │   │   ├─ LoginPage.jsx     login / register mode toggle
 │   │   │   ├─ BooksPage.jsx     the reading list (was App.jsx in Assignment 10)
 │   │   │   ├─ ProfilePage.jsx   GET /api/me
 │   │   │   └─ NotFoundPage.jsx
 │   │   ├─ AuthContext.jsx       AuthProvider + useAuth: user, token, login, register, logout
 │   │   ├─ ProtectedRoute.jsx    redirects to /login and remembers the requested page
 │   │   ├─ App.jsx               the routes
 │   │   ├─ constants.js
 │   │   └─ main.jsx              BrowserRouter > AuthProvider > App
 │   └─ .env.example
 ├─ .gitignore
 └─ README.md
```

No `express.Router` is used: the routes stay in `server.js`, and the models and
middleware are plain ES modules imported from it.

---

## 3. Middleware order

Registered in `server.js` in exactly this order:

| # | Middleware | Why it is here |
| --- | --- | --- |
| 1 | `requestLogger` | First, so **every** request is logged, also preflights, 401s, 404s and malformed JSON; it logs on `finish`, so it knows the final status and duration |
| 2 | `cors({ origin: CLIENT_ORIGIN, ... })` | Before `requireAuth`: the browser's `OPTIONS` preflight never carries the token, so `cors` must answer it before any auth check |
| 3 | `express.json()` | Before the routes that read `req.body`; a malformed body fails here and goes to the error handler (JSON `400`) |
| 4 | `POST /api/auth/register`, `POST /api/auth/login` | **Public** routes, registered before the `requireAuth` line so they never need a token |
| 5 | `app.use(['/api/me', '/api/books', '/api/authors', '/api/stats', '/api/crash'], requireAuth)` | Protects whole **path prefixes**: any route added later under these paths is protected automatically |
| 6 | Route-level `requireRole('admin')` → `validateId` → handler | The role is checked before the id (a normal user gets `403` whatever id they send); `validateId` answers `400` before any query |
| 7 | `app.use('/api', ...)` 404 fallback | After all routes: an unknown `/api` path gets `404 {"error":"Not found"}` |
| 8 | Error-handling middleware `(err, req, res, next)` | Last: malformed JSON → `400`, Mongoose errors → `400`/`409`, everything else (also a database error inside `requireAuth`) → `500` |

---

## 4. API overview and design decisions

### Routes and rules
| Method and path | Who | Success | Errors |
| --- | --- | --- | --- |
| `POST /api/auth/register` | public | `201` user (no hash) | `400`, `409` |
| `POST /api/auth/login` | public | `200 { token, user }` | `400`, `401` |
| `GET /api/me` | authenticated | `200` | `401` |
| `GET /api/books` (filters, sort, paging) | owner only | `200` + `X-Total-Count` | `400`, `401` |
| `GET/PUT/PATCH/DELETE /api/books/:id`, `POST /api/books` | owner only | `200` / `201` / `204` | `400`, `401`, `404`, `409` |
| `GET /api/stats` | authenticated, **own books only** | `200` | `401` |
| `GET /api/authors`, `GET /api/authors/:id`, `POST /api/authors` | authenticated | `200` / `201` | `400`, `401`, `404`, `409` |
| `PATCH /api/authors/:id`, `DELETE /api/authors/:id` | **admin only** | `200` / `204` | `400`, `401`, `403`, `404`, `409` |

### Users and passwords
- `User`: `email` (required, trimmed, **lower case**, plausible format,
  **unique index**), `passwordHash` (required, **`select: false`**), `role`
  (`user` | `admin`, default `user`), timestamps. There is no `password` field
  anywhere, and the schema is strict, so a `password` property is never stored.
- The shared `toJSON` transform also **deletes `passwordHash`**, so even a query
  that selected it (the login route does) can never send it.
- **Registration** reads only `email` and `password` from the body. A `role`
  or any other field is ignored, so it always creates a `user`. Both must be
  strings; the password must be **8+ characters and at most 72 bytes**
  (`Buffer.byteLength`, see the self-study notes). The email format is validated
  *before* hashing, then the password is hashed with **`await bcrypt.hash(password, 12)`**.
- A **duplicate email** is a `409` produced by the unique index (error `11000`
  in the shared `translateDatabaseError`), not by a search before the insert.
- **Login** lower-cases the email, loads the user with `.select('+passwordHash')`
  and **always** runs `bcrypt.compare`: against the user's hash, or against a
  **dummy hash** computed at start-up when the email is unknown. An unknown email and a wrong
  password both get the same `401 {"error":"Invalid email or password"}` with
  `WWW-Authenticate: Bearer realm="reading-list"`.

### Tokens
- `jwt.sign({ role }, JWT_SECRET, { algorithm: 'HS256', subject: user.id, expiresIn })`:
  the payload is `{ "role", "sub", "iat", "exp" }`: the id as `sub`, the
  role, and the two standard time claims that `jsonwebtoken` adds. No email and no hash
  (a JWT is signed, not encrypted: anyone can read the payload).
- `jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] })` **pins the
  algorithm**, so a token with `"alg": "none"` or any other algorithm is refused.
- `JWT_SECRET` has no fallback; `JWT_EXPIRES_IN` is checked at start-up too.

### `requireAuth` and the status codes
- No `Authorization` header → `401`; not `Bearer <a.b.c>` → `401`;
  `jwt.verify` throws `JsonWebTokenError` (bad signature, malformed, wrong
  algorithm) or its subclasses `TokenExpiredError` / `NotBeforeError` → `401`;
  `sub` not an ObjectId or the user no longer exists → `401`. Every `401` has the
  same generic message and a `WWW-Authenticate: Bearer` header
  (with `error="invalid_token"` when a token was sent but refused).
- Any other error, for example a **database error while loading the user**, goes
  to `next(err)` → the error handler → `500`. The user is loaded from the database on every
  request, so `req.user.role` is the *current* role, not the one in the token.
- **`403`** comes from `requireRole(...roles)`: the user is known but not allowed.
- **`404`** for a book that does not exist **or** belongs to someone else: every
  book query includes the owner (`{ _id, owner: req.user._id }`, and `owner` in
  the list filter, the count and the `$match` of both statistics pipelines), so
  the two cases cannot be told apart.

### Ownership
- `Book.owner` is a required `ObjectId` reference to `User`, marked
  **`immutable`**. It is set only by the server: `new Book({ ...fields, owner: req.user._id })`.
  `owner` is not in the list of copied fields, so an `owner` in a `POST`, `PUT` or
  `PATCH` body is ignored.
- The unique index is now `{ owner: 1, title: 1, author: 1 }` with the same
  case-insensitive collation as before: alice and bob can both own "Dune", but
  alice cannot own it twice.
- `GET /api/stats` starts both aggregation pipelines with `{ $match: { owner: req.user._id } }`.
  `aggregate()` does not cast values like `find()` does, so the owner must be an ObjectId,
  and `req.user._id` is one.
- The one deliberate exception: before deleting an author, the count of books uses
  **all users' books**, because an author must not disappear while anybody still has one of
  their books (`409`).

### Unchanged from Assignment 10
Filters, search, sorting and paging with `X-Total-Count`, the aggregation
statistics, the `400` with `details` for validation errors, `409` from the unique
indexes, the JSON answer for malformed JSON, the `/api` 404 fallback and the
four-parameter error handler. `validateId` now replaces the inline id checks of
all seven routes with an `:id`.

### The React client
- **`api/request.js`** keeps the current token in a module variable and adds
  `Authorization: Bearer <token>` to every request when there is one. If a request
  that **carried a token** gets a `401`, it calls the registered **unauthorized
  handler**. A `401` without a token, such as a wrong password at login, is only an error
  for the form.
- **`AuthContext`** (`useAuth()`) provides `user`, `token`, `login`, `register`
  and `logout`. The session `{ token, user }` (nothing else, never the
  password) is saved in `localStorage`. The stored token is handed to the request helper
  **when `AuthContext.jsx` is loaded, before React renders**, because child components'
  effects run before their parents' effects, and an effect in the provider would be
  too late for the first request of `BooksPage`. After a reload, `GET /api/me`
  refreshes the stored user.
- The **unauthorized handler** clears the session and sets the notice "Your session has
  expired. Please log in again."; `ProtectedRoute` then redirects to `/login`,
  where the notice is shown.
- **`ProtectedRoute`** redirects visitors without a session to `/login` with
  `state: { from: location }`, and the login page sends them back to that page after
  logging in (try opening `/profile` while logged out).
- **`LoginPage`** has a login / register toggle, shows the server's messages
  (including `details`), and disables the submit button during the request.
  Registration logs the new user in right away.
- **`UserBar`** on every protected page shows the signed-in email and role and a
  **Log out** button.
- **Role-aware UI:** only an administrator sees **Edit** and **Delete** next to
  the authors. If a non-admin request is sent anyway, the server's `403` message is shown.
  This only mirrors the server's rule.
- Still true: components never call `fetch`, the screen changes only after the
  server confirms, React state is updated immutably, and user text is rendered
  by React as text (never as HTML).

---

## 5. Testing evidence

### 5.1 curl

Shell variables in the commands: `$SEED_PASSWORD` and `$ADMIN_PASSWORD` are the values from `server/.env`;
`$ALICE`, `$BOB` and `$ADMIN` are the tokens returned by the login requests.

#### Registration

##### 1. Register a new account -> 201 (the response contains no hash)

```
$ curl --include --silent -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"carol.1796657728515@example.com","password":"correct-horse-42"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/me
Content-Type: application/json; charset=utf-8
Content-Length: 167
ETag: W/"a7-BOwhA9fT9elQWRqS0cl/NjfimdE"
Date: Mon, 07 Dec 2026 15:35:28 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"carol.1796657728515@example.com","role":"user","createdAt":"2026-12-07T15:35:28.792Z","updatedAt":"2026-12-07T15:35:28.792Z","id":"6b16d240daacbb06db23b667"}
```

##### 2. Register with an extra "role": "admin" -> 201, but the role is still "user"

```
$ curl --include --silent -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"mallory.1796657728515@example.com","password":"correct-horse-42","role":"admin"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/me
Content-Type: application/json; charset=utf-8
Content-Length: 169
ETag: W/"a9-QNfpULXEIVd5VLCcKXIHtfIaNFU"
Date: Mon, 07 Dec 2026 15:35:29 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"mallory.1796657728515@example.com","role":"user","createdAt":"2026-12-07T15:35:29.002Z","updatedAt":"2026-12-07T15:35:29.002Z","id":"6b16d240daacbb06db23b668"}
```

##### 3. Register the same email again (different case) -> 409 from the unique index

```
$ curl --include --silent -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"CAROL.1796657728515@EXAMPLE.COM","password":"correct-horse-42"}'
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 53
ETag: W/"35-NOQPYJ3cv7c3StACFp1g1xDrMhw"
Date: Mon, 07 Dec 2026 15:35:29 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"An account with this email already exists"}
```

##### 4. Register with an invalid email -> 400

```
$ curl --include --silent -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"not-an-email","password":"correct-horse-42"}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 79
ETag: W/"4f-eZqF39T4o8KHu4Lh3r8Zw1nvHKw"
Date: Mon, 07 Dec 2026 15:35:29 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["email must be a valid email address"]}
```

##### 5. Register with a too-short password -> 400

```
$ curl --include --silent -X POST http://localhost:3000/api/auth/register -H 'Content-Type: application/json' -d '{"email":"short.1796657728515@example.com","password":"abc"}'
HTTP/1.1 400 Bad Request
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 82
ETag: W/"52-LLX2skenY4VjNVsvMsZkYxmQRGI"
Date: Mon, 07 Dec 2026 15:35:29 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Validation failed","details":["password must be at least 8 characters"]}
```

#### Login

##### 6. Login as alice -> 200 with a token and the user

```
$ curl --include --silent -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"alice@example.com","password":"'"$SEED_PASSWORD"'"}'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 364
ETag: W/"16c-6hodDsCgC30L7R5Wa2Ojs3WpMq4"
Date: Mon, 07 Dec 2026 15:35:29 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoidXNlciIsImlhdCI6MTc5NjY1NzcyOSwiZXhwIjoxNzk2NjYxMzI5LCJzdWIiOiI2YjE2ZDIzMDYyMzI1NGMyZjQ0NjJmM2UifQ.o8Lq_c4035LUu1wlHFqrOnIXAyrlYuN8eq1Jc1BxNOg","user":{"email":"alice@example.com","role":"user","createdAt":"2026-12-07T15:35:12.781Z","updatedAt":"2026-12-07T15:35:12.781Z","id":"6b16d230623254c2f4462f3e"}}
```

##### 7. Login as bob -> 200 (token used below)

```
$ curl --include --silent -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"bob@example.com","password":"'"$SEED_PASSWORD"'"}'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 362
ETag: W/"16a-sxjVhmG7oYiSBWn/yIYF6ssyMFo"
Date: Mon, 07 Dec 2026 15:35:29 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoidXNlciIsImlhdCI6MTc5NjY1NzcyOSwiZXhwIjoxNzk2NjYxMzI5LCJzdWIiOiI2YjE2ZDIzMDYyMzI1NGMyZjQ0NjJmM2YifQ.NvH6XROaNNK5K49WC5zroccicdXqdz8P_JhgLcCyR6Q","user":{"email":"bob@example.com","role":"user","createdAt":"2026-12-07T15:35:12.781Z","updatedAt":"2026-12-07T15:35:12.781Z","id":"6b16d230623254c2f4462f3f"}}
```

##### 8. Login as the administrator -> 200 (token used below)

```
$ curl --include --silent -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"admin@example.com","password":"'"$ADMIN_PASSWORD"'"}'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 366
ETag: W/"16e-Amb2DVdKMkIWF6jnW2H3NPQ3mgA"
Date: Mon, 07 Dec 2026 15:35:30 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYWRtaW4iLCJpYXQiOjE3OTY2NTc3MzAsImV4cCI6MTc5NjY2MTMzMCwic3ViIjoiNmIxNmQyMzA2MjMyNTRjMmY0NDYyZjQwIn0.e2ZeHk76zQGr7u_WqkN8wCcyKmTcjMefgXIdbhrYfQM","user":{"email":"admin@example.com","role":"admin","createdAt":"2026-12-07T15:35:12.782Z","updatedAt":"2026-12-07T15:35:21.634Z","id":"6b16d230623254c2f4462f40"}}
```

##### 9. Login with a WRONG password -> 401

```
$ curl --include --silent -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"alice@example.com","password":"wrong-password-123"}'
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer realm="reading-list"
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 15:35:30 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

##### 10. Login with an UNKNOWN email -> 401 (identical to the previous response)

```
$ curl --include --silent -X POST http://localhost:3000/api/auth/login -H 'Content-Type: application/json' -d '{"email":"nobody@example.com","password":"wrong-password-123"}'
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer realm="reading-list"
Content-Type: application/json; charset=utf-8
Content-Length: 37
ETag: W/"25-3YG4LRpklFolV4uVOnUIRm2hZA0"
Date: Mon, 07 Dec 2026 15:35:30 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Invalid email or password"}
```

#### The token

##### 11. GET /api/me with a token -> 200

```
$ curl --include --silent -H "Authorization: Bearer $ALICE" http://localhost:3000/api/me
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 153
ETag: W/"99-N7UTjloONVoVnABVZ6FjdT3WZvo"
Date: Mon, 07 Dec 2026 15:35:30 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"email":"alice@example.com","role":"user","createdAt":"2026-12-07T15:35:12.781Z","updatedAt":"2026-12-07T15:35:12.781Z","id":"6b16d230623254c2f4462f3e"}
```

##### 12. GET /api/me WITHOUT a token -> 401

```
$ curl --include --silent http://localhost:3000/api/me
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer realm="reading-list"
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:35:30 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

##### 13. GET /api/me with a TAMPERED token -> 401

How it was made: alice's token was split at the dots, the payload was base64url-decoded, `"role":"user"` was changed to `"role":"admin"`, the payload was re-encoded and joined with the ORIGINAL header and signature. The signature no longer matches the payload, so `jwt.verify` throws `JsonWebTokenError: invalid signature`.

Tampered payload: `{"role":"admin","iat":1796657729,"exp":1796661329,"sub":"6b16d230623254c2f4462f3e"}`

For comparison, `jwt.decode` on the same token (no signature check!) returns: `{"role":"admin","iat":1796657729,"exp":1796661329,"sub":"6b16d230623254c2f4462f3e"}`

```
$ curl --include --silent -H "Authorization: Bearer $TAMPERED" http://localhost:3000/api/me
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer realm="reading-list", error="invalid_token"
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:35:30 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

##### 14. GET /api/me with an EXPIRED token -> 401

How it was made: the script signed a token for alice with the server's own JWT_SECRET and `expiresIn: '1s'`, waited 2 seconds and sent it. The signature is valid, but `jwt.verify` throws `TokenExpiredError`.

Its payload: `{"role":"user","iat":1796657730,"exp":1796657731,"sub":"6b16d230623254c2f4462f3e"}`

```
$ curl --include --silent -H "Authorization: Bearer $EXPIRED" http://localhost:3000/api/me
HTTP/1.1 401 Unauthorized
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
WWW-Authenticate: Bearer realm="reading-list", error="invalid_token"
Content-Type: application/json; charset=utf-8
Content-Length: 35
ETag: W/"23-5acMW0iwqotvKDNixkkFKwa08HY"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Authentication required"}
```

#### Ownership

##### 15. bob's books (bob's token) -> 200

```
$ curl --include --silent -H "Authorization: Bearer $BOB" http://localhost:3000/api/books?limit=1
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
X-Total-Count: 4
Content-Type: application/json; charset=utf-8
Content-Length: 303
ETag: W/"12f-ibCrCfO2argcE1HQrB+1jtwW78c"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"title":"Dune","owner":"6b16d230623254c2f4462f3f","author":{"name":"Frank Herbert","id":"6b16d230623254c2f4462f41"},"year":1965,"genre":"fiction","read":false,"rating":null,"tags":["space"],"createdAt":"2026-12-07T15:35:12.796Z","updatedAt":"2026-12-07T15:35:12.796Z","id":"6b16d230623254c2f4462f4e"}]
```

##### 16. alice asks for bob's book -> 404 (same as a book that does not exist)

```
$ curl --include --silent -H "Authorization: Bearer $ALICE" http://localhost:3000/api/books/6b16d230623254c2f4462f4e
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-nT8FWLpwR6N0f8ITUcRZ8YNTtR4"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id 6b16d230623254c2f4462f4e not found"}
```

##### 17. A book id that does not exist at all -> the same 404

```
$ curl --include --silent -H "Authorization: Bearer $ALICE" http://localhost:3000/api/books/000000000000000000000000
HTTP/1.1 404 Not Found
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 59
ETag: W/"3b-lS81OEVu224vHSE/1lAYnsWuPPU"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Book with id 000000000000000000000000 not found"}
```

##### 18. List the authors (any logged-in user) -> 200

```
$ curl --include --silent -H "Authorization: Bearer $ALICE" http://localhost:3000/api/authors
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 1026
ETag: W/"402-YZrQ68Vv9XhPvWTscsZVpE9vomI"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

[{"name":"Frank Herbert","born":1920,"createdAt":"2026-12-07T15:35:12.787Z","updatedAt":"2026-12-07T15:35:12.787Z","id":"6b16d230623254c2f4462f41"},{"name":"George Orwell","born":1903,"createdAt":"2026-12-07T15:35:12.787Z","updatedAt":"2026-12-07T15:35:12.787Z","id":"6b16d230623254c2f4462f45"},{"name":"J.R.R. Tolkien","born":1892,"createdAt":"2026-12-07T15:35:12.787Z","updatedAt":"2026-12-07T15:35:12.787Z","id":"6b16d230623254c2f4462f42"},{"name":"James Clear","createdAt":"2026-12-07T15:35:12.787Z","updatedAt":"2026-12-07T15:35:12.787Z","id":"6b16d230623254c2f4462f47"},{"name":"Patrick Rothfuss","born":1973,"createdAt":"2026-12-07T15:35:12.787Z","updatedAt":"2026-12-07T15:35:12.787Z","id":"6b16d230623254c2f4462f46"},{"name":"Stephen Hawking","born":1942,"createdAt":"2026-12-07T15:35:12.787Z","updatedAt":"2026-12-07T15:35:12.787Z","id":"6b16d230623254c2f4462f44"},{"name":"Yuval Noah Harari","born":1976,"createdAt":"2026-12-07T15:35:12.787Z","updatedAt":"2026-12-07T15:35:12.787Z","id":"6b16d230623254c2f4462f43"}]
```

##### 19. alice creates a book with "owner": bob's id (6b16d230623254c2f4462f3f) in the body -> 201, owner is alice

alice's id is `6b16d230623254c2f4462f3e`, bob's id is `6b16d230623254c2f4462f3f`.

```
$ curl --include --silent -H "Authorization: Bearer $ALICE" -X POST http://localhost:3000/api/books -H 'Content-Type: application/json' -d '{"title":"Evidence Book 1796657728515","author":"6b16d230623254c2f4462f47","year":2020,"genre":"other","owner":"6b16d230623254c2f4462f3f"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/books/6b16d244daacbb06db23b66b
Content-Type: application/json; charset=utf-8
Content-Length: 313
ETag: W/"139-mRgB/D6IbdOl/9uBNgxp4SrVqZY"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Evidence Book 1796657728515","owner":"6b16d230623254c2f4462f3e","author":{"name":"James Clear","id":"6b16d230623254c2f4462f47"},"year":2020,"genre":"other","read":false,"rating":null,"tags":[],"createdAt":"2026-12-07T15:35:32.757Z","updatedAt":"2026-12-07T15:35:32.757Z","id":"6b16d244daacbb06db23b66b"}
```

##### 20. alice tries to change the owner with PATCH -> 200, owner unchanged

```
$ curl --include --silent -H "Authorization: Bearer $ALICE" -X PATCH http://localhost:3000/api/books/6b16d244daacbb06db23b66b -H 'Content-Type: application/json' -d '{"owner":"6b16d230623254c2f4462f3f","read":true}'
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 312
ETag: W/"138-d8pALfxPuYeriz/XLA+2Ywad4SI"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"title":"Evidence Book 1796657728515","owner":"6b16d230623254c2f4462f3e","author":{"name":"James Clear","id":"6b16d230623254c2f4462f47"},"year":2020,"genre":"other","read":true,"rating":null,"tags":[],"createdAt":"2026-12-07T15:35:32.757Z","updatedAt":"2026-12-07T15:35:32.795Z","id":"6b16d244daacbb06db23b66b"}
```

#### Roles

##### 21. A normal user (alice) deletes an author -> 403

```
$ curl --include --silent -H "Authorization: Bearer $ALICE" -X DELETE http://localhost:3000/api/authors/6b16d230623254c2f4462f41
HTTP/1.1 403 Forbidden
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 62
ETag: W/"3e-cIInyID93u28JUnoGqKM01QeJzQ"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Forbidden: this action requires the role \"admin\""}
```

##### 22. The administrator deletes an author who still has books -> 409

The role check passes (admin), but Frank Herbert still has books (alice and bob both own "Dune"), so the API refuses with 409 instead of leaving books without an author.

```
$ curl --include --silent -H "Authorization: Bearer $ADMIN" -X DELETE http://localhost:3000/api/authors/6b16d230623254c2f4462f41
HTTP/1.1 409 Conflict
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 75
ETag: W/"4b-sJYlN1GN6KKJzPVPCZ9z69GQcfQ"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"error":"Cannot delete \"Frank Herbert\": the author still has 2 book(s)"}
```

##### 23. The administrator adds a new author (setup for the next request) -> 201

```
$ curl --include --silent -H "Authorization: Bearer $ADMIN" -X POST http://localhost:3000/api/authors -H 'Content-Type: application/json' -d '{"name":"Temporary Author 1796657728515"}'
HTTP/1.1 201 Created
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Location: /api/authors/6b16d244daacbb06db23b66c
Content-Type: application/json; charset=utf-8
Content-Length: 151
ETag: W/"97-VOYDOe/led8Rp43X1l44I2lDlSY"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"name":"Temporary Author 1796657728515","createdAt":"2026-12-07T15:35:32.877Z","updatedAt":"2026-12-07T15:35:32.877Z","id":"6b16d244daacbb06db23b66c"}
```

##### 24. The administrator deletes that author (no books) -> 204

```
$ curl --include --silent -H "Authorization: Bearer $ADMIN" -X DELETE http://localhost:3000/api/authors/6b16d244daacbb06db23b66c
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

#### Statistics per user

##### 25. GET /api/stats as alice -> only alice's books

```
$ curl --include --silent -H "Authorization: Bearer $ALICE" http://localhost:3000/api/stats
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 125
ETag: W/"7d-kOjd+E4K8e0J2TqJBUO3XE09yzw"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":7,"read":5,"unread":2,"averageRating":4.7,"byGenre":{"fantasy":2,"fiction":2,"history":1,"non-fiction":1,"other":1}}
```

##### 26. GET /api/stats as bob -> only bob's books

```
$ curl --include --silent -H "Authorization: Bearer $BOB" http://localhost:3000/api/stats
HTTP/1.1 200 OK
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Type: application/json; charset=utf-8
Content-Length: 97
ETag: W/"61-E2SQ2VW2wo9GIah4K5RTjNXOb9E"
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5

{"total":4,"read":2,"unread":2,"averageRating":3,"byGenre":{"fiction":2,"history":1,"science":1}}
```

#### CORS preflight (what the browser sends before a request with Authorization)

##### 27. OPTIONS preflight for GET /api/books with an Authorization header -> 204, no token needed

```
$ curl --include --silent -X OPTIONS http://localhost:3000/api/books -H 'Origin: http://localhost:5173' -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization'
HTTP/1.1 204 No Content
X-Powered-By: Express
Access-Control-Allow-Origin: http://localhost:5173
Vary: Origin, Access-Control-Request-Headers
Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE
Access-Control-Allow-Headers: authorization
Access-Control-Expose-Headers: X-Total-Count,Location
Content-Length: 0
Date: Mon, 07 Dec 2026 15:35:32 GMT
Connection: keep-alive
Keep-Alive: timeout=5
```

#### Login timing (reasoning question 5)

Five logins each, `time_total` in seconds, measured with `curl --write-out`:

| # | wrong password (known email) | unknown email |
| --- | --- | --- |
| 1 | 0.188400 | 0.185934 |
| 2 | 0.186600 | 0.184325 |
| 3 | 0.183252 | 0.183156 |
| 4 | 0.188672 | 0.188160 |
| 5 | 0.188661 | 0.185703 |

### 5.2 mongosh

Commands run inside the container:

```bash
docker compose exec mongo mongosh readinglist --quiet --eval "db.users.findOne()"
docker compose exec mongo mongosh readinglist --quiet --eval "db.books.findOne()"
```

#### db.users.findOne()

```
{
  _id: ObjectId('6b16d230623254c2f4462f3e'),
  email: 'alice@example.com',
  passwordHash: '$2b$12$PoQzYnM45w0L3NylDTYUS.53JKhWxIqBm2uE0Ybu2YpYPeOp5sD9u',
  role: 'user',
  __v: 0,
  createdAt: ISODate('2026-12-07T15:35:12.781Z'),
  updatedAt: ISODate('2026-12-07T15:35:12.781Z')
}
```

**What is stored:** `_id`, `email` (in lower case), `passwordHash`, `role`,
`createdAt`, `updatedAt` and `__v`. The `passwordHash` looks like
`$2b$12$` + 22 characters of **salt** + 31 characters of **hash**: `2b` is the
bcrypt version, `12` the cost factor, and the salt is random for every
user, so two users with the same password have different hashes.
**What is not stored:** the password itself (there is no `password` field at all),
the token (tokens are stateless and never saved), and nothing that would let the
server get the password back.

#### db.books.findOne()

```
{
  _id: ObjectId('6b16d230623254c2f4462f48'),
  title: 'Dune',
  owner: ObjectId('6b16d230623254c2f4462f3e'),
  author: ObjectId('6b16d230623254c2f4462f41'),
  year: 1965,
  genre: 'fiction',
  read: true,
  rating: 5,
  tags: [ 'classic', 'space' ],
  __v: 0,
  createdAt: ISODate('2026-12-07T15:35:12.796Z'),
  updatedAt: ISODate('2026-12-07T15:35:12.796Z')
}
```

**How owner and author are stored:** both are plain **references**,
`owner: ObjectId('...')` (the `_id` of a user) and `author: ObjectId('...')` (the
`_id` of an author). There is no email or author name inside the book. The API
fills the author's name with `populate`, and the owner is never populated. The
tags are still embedded as an array of strings.

### 5.3 CORS preflight in the browser

Logged in as alice, I opened DevTools > Network, typed `api/` in the Network filter and reloaded
the books page. Before every API call the browser sent a request of type **`preflight`**, for
example before `GET /api/books?order=asc&page=1&limit=5` (and the same for `stats`, `authors`
and `me`), because the real requests carry an `Authorization` header, which is not a "simple"
header.

- **Preflight** — Request URL `http://localhost:3000/api/books?order=asc&page=1&limit=5`,
  Request Method **`OPTIONS`**, Status Code **`204 No Content`**.
  - Request headers: `Origin: http://localhost:5173`, `Access-Control-Request-Method: GET`,
    `Access-Control-Request-Headers: authorization`, `Sec-Fetch-Mode: cors`.
    **There is no `Authorization` header in the preflight itself.**
  - Response headers that allowed the real request:
    `Access-Control-Allow-Origin: http://localhost:5173`,
    `Access-Control-Allow-Methods: GET,HEAD,PUT,PATCH,POST,DELETE`,
    `Access-Control-Allow-Headers: authorization` (the `cors` package mirrors the requested
    headers), `Access-Control-Expose-Headers: X-Total-Count,Location`,
    `Vary: Origin, Access-Control-Request-Headers`.
- **Real request** — right after it, the browser sent `GET` to the same URL **with**
  `Authorization: Bearer eyJ…` and got **`200 OK`** with
  `Access-Control-Allow-Origin: http://localhost:5173` and `X-Total-Count: 7` (the route is
  protected, so the 200 shows the token was accepted).
- The list also showed one cancelled (red) request per endpoint: in development React's
  `StrictMode` runs effects twice, and the first request is aborted by the `AbortController`
  of the effect's cleanup.

The same preflight sent with curl is the last request of 5.1.

---

## 6. Reasoning questions

### 1. Order
*Experiment:* I moved `app.use(cors(...))` below the `requireAuth` line, restarted the server
and reloaded the books page while logged in as alice. The console showed, for `/api/me`,
`/api/books?order=asc&page=1&limit=5`, `/api/stats` and `/api/authors`: *"Access to fetch at
'http://localhost:3000/api/me' from origin 'http://localhost:5173' has been blocked by CORS policy:
Response to preflight request doesn't pass access control check: No 'Access-Control-Allow-Origin'
header is present on the requested resource."*, followed by `GET ... net::ERR_FAILED`, and the page
showed "Could not load books: Failed to fetch". The server log showed what failed first: only
**`OPTIONS` preflights**, all answered with **`401`** (`OPTIONS /api/books?order=asc&page=1&limit=5 401`,
then `OPTIONS /api/me 401`, `/api/authors 401`, `/api/stats 401`), and **no `GET` at all**. The
browser never puts the token in a preflight, so `requireAuth` answered `401` before `cors` could add
its headers, the preflight failed, and the browser never sent the real requests.
Logging in failed too, in a different way: `POST /api/auth/login` is registered before
`requireAuth`, so the server processed it, but its response had no `Access-Control-Allow-Origin`
header (cors now ran only after the routes), so the browser blocked it ("No
'Access-Control-Allow-Origin' header is present on the requested resource") and the form showed
"Failed to fetch". I restored the order afterwards with `git checkout -- server/server.js`.

### 2. Hashing
SHA-256 is built to be **fast**: a GPU computes billions of hashes per second, so a stolen
table of SHA-256 hashes can be brute-forced quickly, and without a salt the same password
always gives the same hash (rainbow tables). bcrypt is **deliberately slow and salted**,
and its cost factor makes it slower as hardware gets faster.
*Experiment (`npm run bcrypt-timing`):* cost 10 took about **47 ms**, cost 12 about **184 ms**
and cost 14 about **741 ms** per hash on my computer (21.3, 5.4 and 1.3 hashes per second).
Every +1 doubles the work, so 14 is about 16× slower than 10 (741 / 47 ≈ 15.8). For an attacker
that means 16× fewer guesses per second for every stolen hash. For my login route it means every
login (and registration) waits that long and uses a CPU core, so cost 14 (about **0.75 s** per
login) would make logging in noticeably slow and make the server easier to overload with login
requests. Cost 12 is a compromise.

### 3. Tampering
*Experiment:* I decoded the payload of alice's token, changed `"role":"user"` to `"role":"admin"`,
re-encoded it and kept the original signature (request **13** in 5.1). The API answered
**`401`** with `error="invalid_token"`, because `jwt.verify` recomputes the HMAC-SHA256 of header +
payload with the secret and it no longer matched the signature (`JsonWebTokenError: invalid
signature`). `jwt.decode` on the same token returned the changed payload **with `role: "admin"`**
without any complaint, because it only base64-decodes and never checks the signature, so anyone
could make themselves admin if it were used for decisions. (Also, my server reads the role from
the database user, not from the token.)

### 4. Status codes
- **401:** `GET /api/me` without a token. We do not know who is calling, so `403` ("you are not
  allowed") would be wrong, and `404` would hide the real problem: the client must log in.
- **403:** alice (`user`) sends `DELETE /api/authors/:id`. She is authenticated, so `401` would
  wrongly tell the client to log in again (it would not help). The author exists and authors are
  shared, so there is nothing to hide, and `404` would be a lie.
- **404:** alice asks for `GET /api/books/<bob's book id>`. `403` would confirm that the book
  exists and belongs to someone else, which leaks information. `401` is wrong because alice is
  logged in. For her, that book simply does not exist.

### 5. Login messages
*Experiment:* the two responses had the same status line (`401 Unauthorized`), the same
`WWW-Authenticate` header and the same body `{"error":"Invalid email or password"}`; even
`Content-Length` (37) and the `ETag` are identical, because the body is the same; only `Date`
differs. Five measurements each (table at the end of 5.1): wrong password **0.183–0.189 s**,
unknown email **0.183–0.188 s**, so there is **no measurable difference**: both take about one
cost-12 bcrypt compare (~0.18 s, the same as the 184 ms of question 2), because the unknown email
is compared against the dummy hash. Without the dummy hash the unknown email would answer in a
few milliseconds and reveal which emails exist. What can still leak: **registration** answers
`409` for an existing email, small timing differences from the database lookup can be measured
over many requests, and no rate limiting means an attacker can try many emails.

### 6. Logout
*Experiment:* logged in as alice, I read my token in the DevTools console with
`JSON.parse(localStorage.getItem('readingList.session')).token`, clicked **Log out** and then sent
`curl -i -H "Authorization: Bearer <old token>" http://localhost:3000/api/me`. It **still returned
`200 OK` with alice's user** (`{"email":"alice@example.com","role":"user",...}`). The token was
issued at 18:48 and expires one hour later, so it keeps working until 19:48. Logging out only
deletes the token in the browser; the server is stateless and accepts any correctly signed,
unexpired token until its `exp`. To really invalidate it the server would need state: a deny list
of revoked token ids (`jti`) checked in `requireAuth`, or a `tokenVersion` stored on the user and
in the token that is increased on logout, or very short-lived access tokens with refresh tokens
that can be revoked.

### 7. Token storage
My client keeps `{ token, user }` in **`localStorage`**. Any JavaScript running on the page can
read it, so an **XSS** vulnerability (injected script, a malicious dependency) could steal the
token and use it from anywhere until it expires. With an **`httpOnly` cookie** JavaScript could not
read the token at all, so XSS could no longer steal it. But the browser would send the cookie
automatically with every request to the API, which brings **CSRF** (another site making the
browser send authenticated requests), so I would need `SameSite` cookies and/or CSRF tokens, plus
`credentials: 'include'` and `Access-Control-Allow-Credentials` in CORS.

---

## 7. Self-study notes

- **bcrypt's 72-byte limit.** bcrypt (from 1999) uses the password as the key of the Blowfish
  cipher, whose key setup accepts at most 72 bytes; everything after byte 72 is ignored, so two
  long passwords with the same first 72 bytes would have the same hash. The limit is in **bytes,
  not characters**: in UTF-8, `ü` or `ş` take 2 bytes and an emoji 4. I enforce it with
  `Buffer.byteLength(password, 'utf8') > 72` → `400` in `checkPassword` (`models/User.js`), used by
  registration and `seed-admin`, and login refuses longer passwords too.
- **Removing the timing difference.** `bcrypt.compare` costs ~a quarter of a second, a database
  lookup a few milliseconds. If the route returned immediately for an unknown email, response time
  would reveal which emails are registered. I compute `DUMMY_HASH = await bcrypt.hash(randomUUID(), 12)`
  once at start-up and compare against it when no user is found, so both paths do one compare at
  the same cost.
- **A strong random secret.** `crypto.randomBytes(48).toString('base64url')` gives 48
  cryptographically random bytes (384 bits) as 64 URL-safe characters. HS256 needs a secret at least
  as long as the hash (256 bits); a short or guessable secret can be brute-forced offline from any
  token, and the attacker could then sign their own admin tokens. That is why the server exits for
  secrets shorter than 32 characters and the `.env.example` placeholder is deliberately too short.
- **`jwt.verify` options and errors.** `algorithms: ['HS256']` pins the accepted algorithm (prevents
  `alg: none` and algorithm-confusion attacks). Errors: `TokenExpiredError` (has `expiredAt`),
  `NotBeforeError` (`nbf` in the future) and `JsonWebTokenError` for everything else (`invalid
  signature`, `jwt malformed`, `invalid algorithm`). The first two extend `JsonWebTokenError`, so one
  `instanceof jwt.JsonWebTokenError` catches all client-side problems; any other error is re-thrown
  to `next(err)`. Other options: `expiresIn` and `subject` in `jwt.sign`. A plain number string for
  `expiresIn` is read as **milliseconds**, so `getTokenLifetime()` turns `"3600"` into the number 3600.
- **`WWW-Authenticate`.** RFC 9110 requires a `401` response to include it: it tells the client which
  authentication scheme to use (`Bearer`). RFC 6750 adds `error="invalid_token"` when a token was sent
  but is expired, revoked or malformed. A `403` does not need it, because authenticating again would
  not help.
- **Producing an expired token.** The evidence script signs a token with the real secret and
  `expiresIn: '1s'`, waits two seconds and sends it. The other way is `JWT_EXPIRES_IN=5s` in `.env`,
  restart, log in and wait.
- **Refresh tokens (explained only).** The access token stays short-lived (for example 5–15 minutes) so a stolen
  one is useful only briefly. At login the server also issues a long-lived **refresh token**, stored
  on the server (or its hash) and usually in an `httpOnly` cookie. When the access token expires, the
  client sends the refresh token to an endpoint like `POST /api/auth/refresh` and gets a new access
  token without typing the password. Because refresh tokens are stored, they **can be revoked** on
  logout, and rotating them on every use helps detect theft.
- **`select: false` and `immutable`.** `select: false` keeps `passwordHash` out of every query unless
  it is requested with `.select('+passwordHash')`. `immutable: true` makes Mongoose ignore any later
  change to `Book.owner`.
- **`Model.syncIndexes()`.** `Model.init()` only creates missing indexes; it never deletes the old
  `title_1_author_1` index, which would still block two users from having the same book.
  `syncIndexes()` also drops indexes that are no longer in the schema, so the seed script calls it.

---

## 8. Challenges


- **Giving the token to the request helper early enough.** Setting the token inside a `useEffect`
  of the `AuthProvider` would be too late after a reload: React runs child effects **before**
  parent effects, so `BooksPage` would send its first request without a token and get a `401`.
  Reading `localStorage` once when `AuthContext.jsx` is loaded solves it.
- **The old unique index.** After adding `owner`, the Assignment 10 index `{ title, author }` stays
  in an existing database and would still block two users from owning the same book (`409`).
  `Model.init()` does not remove it; `Book.syncIndexes()` in the seed script does.
- **`aggregate()` and the owner.** `find({ owner: '…' })` casts a string to an ObjectId, but
  `$match` in an aggregation does not, so a string id would match nothing. The statistics pass
  `req.user._id`, which is already an ObjectId.
- **Logging out only on the right 401.** A wrong password at login is also a `401`. The request
  helper calls the unauthorized handler only if the request **carried a token**; otherwise the
  login form would show "Your session has expired" for a typo.
- **MongoDB was not ready right after starting Docker.** After opening Docker Desktop and running
  `docker compose up -d`, `npm run dev` connected to MongoDB but never printed "Connected" or
  "Server listening": the start-up waits for `Author.init()`, `Book.init()` and `User.init()`, and the
  container's log showed an operation "interrupted as its client disconnected" when I stopped the
  server. Restarting the server a few seconds later fixed it; the database simply needed a moment
  after the engine started.
- **`node --watch` restarted the server on its own.** The server log showed
  "Change detected in ...\node_modules\lodash.once\index.js" and later in `iconv-lite`, although I had
  not changed anything there (on Windows something else touches these files). If the browser sent a
  request during such a restart, the client showed "Failed to fetch". For the browser tests I ran the
  server with `npm start` (no `--watch`) and restarted it by hand after each server change.
- **Pasting multi-line commands.** Pasting a multi-line shell command (a heredoc) into the VS Code
  terminal joined all lines into one, so I added the new `.env` variables with one `echo` command per
  line instead.