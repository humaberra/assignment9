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

