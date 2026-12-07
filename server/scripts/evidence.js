// Runs every request needed for the README's testing evidence with
// `curl --include` and writes the commands and their REAL output to
// curl-evidence.md (and to the console).
//
// Requirements: MongoDB running, "npm run seed" done, the server running
// (npm run dev) in another terminal, and curl on the PATH (Git Bash and
// Windows 10+ have it).
//   cd server
//   npm run evidence
//
// The token tricks (tampered and expired tokens) are explained next to each
// request in the generated file.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import jwt from 'jsonwebtoken';

const BASE = `http://localhost:${process.env.PORT || 3000}`;
const ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const SEED_PASSWORD = process.env.SEED_PASSWORD;
const JWT_SECRET = process.env.JWT_SECRET;

if (!SEED_PASSWORD || !JWT_SECRET) {
  console.error('Run this with the server .env loaded: npm run evidence');
  process.exit(1);
}

const lines = [];
let counter = 0;

function out(text = '') {
  lines.push(text);
  console.log(text);
}

// Quotes an argument for display the way you would type it in Git Bash
function shellQuote(arg) {
  return /^[A-Za-z0-9_\-./:=@?&%]+$/.test(arg) ? arg : `'${arg.replace(/'/g, `'\\''`)}'`;
}

// Runs curl, prints "$ curl ..." and the full response (status line,
// headers, body). `display` replaces secret values in the printed command.
function curl(title, args, { note, display } = {}) {
  counter += 1;
  const fullArgs = ['--include', '--silent', ...args];
  let raw;
  try {
    raw = execFileSync('curl', fullArgs, { encoding: 'utf8' });
  } catch (error) {
    console.error(`curl failed for "${title}". Is the server running on ${BASE}?`);
    console.error(error.message);
    process.exit(1);
  }
  const text = raw.replace(/\r\n/g, '\n').trimEnd();

  let shown = `$ curl ${fullArgs.map(shellQuote).join(' ')}`;
  for (const [secret, placeholder] of Object.entries(display ?? {})) {
    shown = shown.split(shellQuote(secret)).join(placeholder).split(secret).join(placeholder);
  }
  // Double quotes, so that Git Bash would expand $ALICE etc. if you re-run it
  shown = shown.replace(/'Authorization: Bearer (\$[A-Z]+)'/g, '"Authorization: Bearer $1"');

  out(`### ${counter}. ${title}`);
  out();
  if (note) {
    out(note);
    out();
  }
  out('```');
  out(shown);
  out(text);
  out('```');
  out();

  const [head, ...rest] = text.split('\n\n');
  const status = Number(head.split('\n')[0].split(' ')[1]);
  const bodyText = rest.join('\n\n');
  let body = null;
  try {
    body = JSON.parse(bodyText);
  } catch {
    // no JSON body (204)
  }
  return { status, body };
}

const json = (data) => ['-H', 'Content-Type: application/json', '-d', JSON.stringify(data)];
const bearer = (token) => ['-H', `Authorization: Bearer ${token}`];

// Hides a token in the printed command (it is long and changes every run)
const hide = (token, name) => ({ [token]: `$${name}` });

const stamp = Date.now();
const newEmail = `carol.${stamp}@example.com`;
const demoPassword = 'correct-horse-42';
const loginBody = (email) => ({ email, password: SEED_PASSWORD });
// The seed password is never printed: the command shows $SEED_PASSWORD instead
const hideSeed = Object.fromEntries(
  ['alice@example.com', 'bob@example.com'].map((email) => [
    JSON.stringify(loginBody(email)),
    `'{"email":"${email}","password":"'"$SEED_PASSWORD"'"}'`,
  ])
);

out(`# curl evidence (generated ${new Date().toISOString()})`);
out();
out('Shell variables in the commands: `$SEED_PASSWORD` and `$ADMIN_PASSWORD` are the values from `server/.env`;');
out('`$ALICE`, `$BOB` and `$ADMIN` are the tokens returned by the login requests.');
out();

out('## Registration');
out();
curl('Register a new account -> 201 (the response contains no hash)', ['-X', 'POST', `${BASE}/api/auth/register`, ...json({ email: newEmail, password: demoPassword })]);
curl('Register with an extra "role": "admin" -> 201, but the role is still "user"', ['-X', 'POST', `${BASE}/api/auth/register`, ...json({ email: `mallory.${stamp}@example.com`, password: demoPassword, role: 'admin' })]);
curl('Register the same email again (different case) -> 409 from the unique index', ['-X', 'POST', `${BASE}/api/auth/register`, ...json({ email: newEmail.toUpperCase(), password: demoPassword })]);
curl('Register with an invalid email -> 400', ['-X', 'POST', `${BASE}/api/auth/register`, ...json({ email: 'not-an-email', password: demoPassword })]);
curl('Register with a too-short password -> 400', ['-X', 'POST', `${BASE}/api/auth/register`, ...json({ email: `short.${stamp}@example.com`, password: 'abc' })]);

out('## Login');
out();
const alice = curl('Login as alice -> 200 with a token and the user', ['-X', 'POST', `${BASE}/api/auth/login`, ...json(loginBody('alice@example.com'))], { display: hideSeed });
const ALICE = alice.body?.token;
const bob = curl('Login as bob -> 200 (token used below)', ['-X', 'POST', `${BASE}/api/auth/login`, ...json(loginBody('bob@example.com'))], { display: hideSeed });
const BOB = bob.body?.token;
// The administrator's password is ADMIN_PASSWORD after "npm run seed-admin",
// otherwise SEED_PASSWORD (seeded admin). Find out quietly which one works.
function loginWorks(body) {
  const status = execFileSync('curl', ['--silent', '--output', process.platform === 'win32' ? 'NUL' : '/dev/null', '--write-out', '%{http_code}', '-X', 'POST', `${BASE}/api/auth/login`, ...json(body)], { encoding: 'utf8' });
  return status.trim() === '200';
}
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
const adminBody =
  ADMIN_EMAIL && ADMIN_PASSWORD && loginWorks({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD })
    ? { email: ADMIN_EMAIL, password: ADMIN_PASSWORD }
    : loginBody('admin@example.com');
const hideAdmin = {
  [JSON.stringify(adminBody)]: `'{"email":"${adminBody.email}","password":"'"$${adminBody.password === SEED_PASSWORD ? 'SEED_PASSWORD' : 'ADMIN_PASSWORD'}"'"}'`,
};
const admin = curl('Login as the administrator -> 200 (token used below)', ['-X', 'POST', `${BASE}/api/auth/login`, ...json(adminBody)], { display: hideAdmin });
const ADMIN = admin.body?.token;
if (!ALICE || !BOB || !ADMIN) {
  console.error('A login failed. Run "npm run seed" (and optionally "npm run seed-admin") first.');
  process.exit(1);
}
curl('Login with a WRONG password -> 401', ['-X', 'POST', `${BASE}/api/auth/login`, ...json({ email: 'alice@example.com', password: 'wrong-password-123' })]);
curl('Login with an UNKNOWN email -> 401 (identical to the previous response)', ['-X', 'POST', `${BASE}/api/auth/login`, ...json({ email: 'nobody@example.com', password: 'wrong-password-123' })]);

const tokens = { ...hide(ALICE, 'ALICE'), ...hide(BOB, 'BOB'), ...hide(ADMIN, 'ADMIN') };

out('## The token');
out();
curl('GET /api/me with a token -> 200', [...bearer(ALICE), `${BASE}/api/me`], { display: tokens });
curl('GET /api/me WITHOUT a token -> 401', [`${BASE}/api/me`]);

// Tampered: decode the payload, change the role, re-encode it, keep the
// ORIGINAL header and signature.
const [header, payload, signature] = ALICE.split('.');
const changed = { ...JSON.parse(Buffer.from(payload, 'base64url').toString()), role: 'admin' };
const TAMPERED = `${header}.${Buffer.from(JSON.stringify(changed)).toString('base64url')}.${signature}`;
curl('GET /api/me with a TAMPERED token -> 401', [...bearer(TAMPERED), `${BASE}/api/me`], {
  display: { [TAMPERED]: '$TAMPERED' },
  note:
    "How it was made: alice's token was split at the dots, the payload was base64url-decoded, " +
    '`"role":"user"` was changed to `"role":"admin"`, the payload was re-encoded and joined with the ' +
    "ORIGINAL header and signature. The signature no longer matches the payload, so `jwt.verify` throws " +
    `\`JsonWebTokenError: invalid signature\`.\n\nTampered payload: \`${JSON.stringify(changed)}\`\n\n` +
    `For comparison, \`jwt.decode\` on the same token (no signature check!) returns: \`${JSON.stringify(jwt.decode(TAMPERED))}\``,
});

// Expired: a token signed with the REAL secret for alice, valid for 1 second
const EXPIRED = jwt.sign({ role: 'user' }, JWT_SECRET, { algorithm: 'HS256', subject: alice.body.user.id, expiresIn: '1s' });
await new Promise((resolve) => setTimeout(resolve, 2000));
curl('GET /api/me with an EXPIRED token -> 401', [...bearer(EXPIRED), `${BASE}/api/me`], {
  display: { [EXPIRED]: '$EXPIRED' },
  note:
    "How it was made: the script signed a token for alice with the server's own JWT_SECRET and " +
    "`expiresIn: '1s'`, waited 2 seconds and sent it. The signature is valid, but `jwt.verify` throws " +
    `\`TokenExpiredError\`.\n\nIts payload: \`${JSON.stringify(jwt.decode(EXPIRED))}\``,
});

out('## Ownership');
out();
const bobsBooks = curl("bob's books (bob's token) -> 200", [...bearer(BOB), `${BASE}/api/books?limit=1`], { display: tokens });
const bobsBookId = bobsBooks.body?.[0]?.id;
curl("alice asks for bob's book -> 404 (same as a book that does not exist)", [...bearer(ALICE), `${BASE}/api/books/${bobsBookId}`], { display: tokens });
curl('A book id that does not exist at all -> the same 404', [...bearer(ALICE), `${BASE}/api/books/000000000000000000000000`], { display: tokens });

const authors = curl('List the authors (any logged-in user) -> 200', [...bearer(ALICE), `${BASE}/api/authors`], { display: tokens });
const herbert = authors.body.find((a) => a.name === 'Frank Herbert');
const clear = authors.body.find((a) => a.name === 'James Clear') ?? authors.body[0];
const bobId = bob.body.user.id;
const created = curl(`alice creates a book with "owner": bob's id (${bobId}) in the body -> 201, owner is alice`, [
  ...bearer(ALICE), '-X', 'POST', `${BASE}/api/books`,
  ...json({ title: `Evidence Book ${stamp}`, author: clear.id, year: 2020, genre: 'other', owner: bobId }),
], { display: tokens, note: `alice's id is \`${alice.body.user.id}\`, bob's id is \`${bobId}\`.` });
curl('alice tries to change the owner with PATCH -> 200, owner unchanged', [
  ...bearer(ALICE), '-X', 'PATCH', `${BASE}/api/books/${created.body.id}`, ...json({ owner: bobId, read: true }),
], { display: tokens });

out('## Roles');
out();
curl('A normal user (alice) deletes an author -> 403', [...bearer(ALICE), '-X', 'DELETE', `${BASE}/api/authors/${herbert.id}`], { display: tokens });
curl('The administrator deletes an author who still has books -> 409', [...bearer(ADMIN), '-X', 'DELETE', `${BASE}/api/authors/${herbert.id}`], {
  display: tokens,
  note: 'The role check passes (admin), but Frank Herbert still has books (alice and bob both own "Dune"), so the API refuses with 409 instead of leaving books without an author.',
});
const temp = curl('The administrator adds a new author (setup for the next request) -> 201', [...bearer(ADMIN), '-X', 'POST', `${BASE}/api/authors`, ...json({ name: `Temporary Author ${stamp}` })], { display: tokens });
curl('The administrator deletes that author (no books) -> 204', [...bearer(ADMIN), '-X', 'DELETE', `${BASE}/api/authors/${temp.body.id}`], { display: tokens });

out('## Statistics per user');
out();
curl("GET /api/stats as alice -> only alice's books", [...bearer(ALICE), `${BASE}/api/stats`], { display: tokens });
curl("GET /api/stats as bob -> only bob's books", [...bearer(BOB), `${BASE}/api/stats`], { display: tokens });

out('## CORS preflight (what the browser sends before a request with Authorization)');
out();
curl('OPTIONS preflight for GET /api/books with an Authorization header -> 204, no token needed', [
  '-X', 'OPTIONS', `${BASE}/api/books`,
  '-H', `Origin: ${ORIGIN}`,
  '-H', 'Access-Control-Request-Method: GET',
  '-H', 'Access-Control-Request-Headers: authorization',
]);

// Timing for reasoning question 5
out('## Login timing (reasoning question 5)');
out();
out('Five logins each, `time_total` in seconds, measured with `curl --write-out`:');
out();
out('| # | wrong password (known email) | unknown email |');
out('| --- | --- | --- |');
for (let i = 1; i <= 5; i += 1) {
  const time = (body) =>
    execFileSync('curl', ['--silent', '--output', process.platform === 'win32' ? 'NUL' : '/dev/null', '--write-out', '%{time_total}', '-X', 'POST', `${BASE}/api/auth/login`, ...json(body)], { encoding: 'utf8' }).trim();
  out(`| ${i} | ${time({ email: 'alice@example.com', password: 'wrong-password-123' })} | ${time({ email: 'nobody@example.com', password: 'wrong-password-123' })} |`);
}
out();

writeFileSync('curl-evidence.md', `${lines.join('\n')}\n`);
console.error(`\n${counter} requests written to server/curl-evidence.md`);
