import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

// The ONLY algorithm used to sign and to verify tokens
const JWT_ALGORITHM = 'HS256';

// Read at call time: server.js has already checked that the secret exists
// and is long enough before the server started listening.
function getSecret() {
  return process.env.JWT_SECRET;
}

// "1h", "15m", "30s" ... are passed on as they are. A plain number must be
// converted: jsonwebtoken reads the STRING "3600" as 3600 milliseconds.
export function getTokenLifetime() {
  const value = process.env.JWT_EXPIRES_IN?.trim() || '1h';
  return /^\d+$/.test(value) ? Number(value) : value;
}

// Issues a token for a user. The payload holds ONLY the user's id (as the
// standard "sub" claim) and the role; jsonwebtoken adds "iat" and "exp".
// No email, no hash: a JWT is only signed, not encrypted, so anyone holding
// it can read the payload.
export function signToken(user) {
  return jwt.sign({ role: user.role }, getSecret(), {
    algorithm: JWT_ALGORITHM,
    subject: user.id,
    expiresIn: getTokenLifetime(),
  });
}

// Every 401 of the API goes through here: same shape, a GENERIC message,
// and the WWW-Authenticate header that a 401 response must carry (RFC 9110).
// "Bearer" tells the client which scheme to use; error="invalid_token" is
// added when a token was sent but could not be accepted (RFC 6750).
export function sendUnauthorized(res, { message = 'Authentication required', invalidToken = false } = {}) {
  const challenge = invalidToken
    ? 'Bearer realm="reading-list", error="invalid_token"'
    : 'Bearer realm="reading-list"';
  return res.status(401).set('WWW-Authenticate', challenge).json({ error: message });
}

// "Bearer <header>.<payload>.<signature>" (each part is base64url)
const BEARER_PATTERN = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/;

// Authentication: WHO is calling?
// Reads the Authorization header, verifies the token, loads the user and
// stores it in req.user. Every failure that is the CLIENT's fault ends in a
// 401 with a generic message. Any other error (for example the database is
// down while loading the user) is passed to the error handler -> 500.
export async function requireAuth(req, res, next) {
  try {
    const header = req.get('Authorization');
    if (!header) {
      return sendUnauthorized(res);
    }

    const match = BEARER_PATTERN.exec(header);
    if (!match) {
      return sendUnauthorized(res, { invalidToken: true });
    }

    let payload;
    try {
      // jwt.verify checks the signature AND the expiry. The algorithm is
      // PINNED: a token signed with any other algorithm (or "none") is refused.
      payload = jwt.verify(match[1], getSecret(), { algorithms: [JWT_ALGORITHM] });
    } catch (error) {
      // TokenExpiredError and NotBeforeError are subclasses of
      // JsonWebTokenError (bad signature, malformed token, wrong algorithm...)
      if (error instanceof jwt.JsonWebTokenError) {
        return sendUnauthorized(res, { invalidToken: true });
      }
      throw error; // not the client's fault
    }

    if (typeof payload.sub !== 'string' || !mongoose.isObjectIdOrHexString(payload.sub)) {
      return sendUnauthorized(res, { invalidToken: true });
    }

    // The user is loaded from the DATABASE on every request: a deleted user's
    // token stops working at once, and req.user.role is the CURRENT role,
    // not the one written in the token when it was issued.
    // A database error here is thrown -> catch below -> next(err) -> 500.
    const user = await User.findById(payload.sub);
    if (!user) {
      return sendUnauthorized(res, { invalidToken: true });
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

// Authorization: is this user ALLOWED to do it?
// A function that RETURNS a middleware, so each route can say which roles it
// accepts: requireRole('admin'). It must run after requireAuth (it needs
// req.user). The user is known, but not allowed -> 403 (not 401).
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      // A programming mistake (wrong order), not the client's fault -> 500
      return next(new Error('requireRole() must be registered after requireAuth'));
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: `Forbidden: this action requires the role "${roles.join('" or "')}"` });
    }
    next();
  };
}
