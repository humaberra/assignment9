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

