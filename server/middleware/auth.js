import jwt from 'jsonwebtoken';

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
