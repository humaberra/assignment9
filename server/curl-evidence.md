# curl evidence (generated 2026-12-07T15:35:28.515Z)

Shell variables in the commands: `$SEED_PASSWORD` and `$ADMIN_PASSWORD` are the values from `server/.env`;
`$ALICE`, `$BOB` and `$ADMIN` are the tokens returned by the login requests.

## Registration

### 1. Register a new account -> 201 (the response contains no hash)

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

### 2. Register with an extra "role": "admin" -> 201, but the role is still "user"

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

### 3. Register the same email again (different case) -> 409 from the unique index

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

### 4. Register with an invalid email -> 400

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

### 5. Register with a too-short password -> 400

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

## Login

### 6. Login as alice -> 200 with a token and the user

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

### 7. Login as bob -> 200 (token used below)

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

### 8. Login as the administrator -> 200 (token used below)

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

### 9. Login with a WRONG password -> 401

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

### 10. Login with an UNKNOWN email -> 401 (identical to the previous response)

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

## The token

### 11. GET /api/me with a token -> 200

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

### 12. GET /api/me WITHOUT a token -> 401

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

### 13. GET /api/me with a TAMPERED token -> 401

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

### 14. GET /api/me with an EXPIRED token -> 401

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

## Ownership

### 15. bob's books (bob's token) -> 200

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

### 16. alice asks for bob's book -> 404 (same as a book that does not exist)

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

### 17. A book id that does not exist at all -> the same 404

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

### 18. List the authors (any logged-in user) -> 200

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

### 19. alice creates a book with "owner": bob's id (6b16d230623254c2f4462f3f) in the body -> 201, owner is alice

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

### 20. alice tries to change the owner with PATCH -> 200, owner unchanged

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

## Roles

### 21. A normal user (alice) deletes an author -> 403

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

### 22. The administrator deletes an author who still has books -> 409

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

### 23. The administrator adds a new author (setup for the next request) -> 201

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

### 24. The administrator deletes that author (no books) -> 204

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

## Statistics per user

### 25. GET /api/stats as alice -> only alice's books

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

### 26. GET /api/stats as bob -> only bob's books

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

## CORS preflight (what the browser sends before a request with Authorization)

### 27. OPTIONS preflight for GET /api/books with an Authorization header -> 204, no token needed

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

## Login timing (reasoning question 5)

Five logins each, `time_total` in seconds, measured with `curl --write-out`:

| # | wrong password (known email) | unknown email |
| --- | --- | --- |
| 1 | 0.188400 | 0.185934 |
| 2 | 0.186600 | 0.184325 |
| 3 | 0.183252 | 0.183156 |
| 4 | 0.188672 | 0.188160 |
| 5 | 0.188661 | 0.185703 |

