// server/config/jwt.js
// Single source of truth for JWT settings (SRSL-28 / SRSL-33).
// Both the login controller (signs tokens) and the auth middleware


const JWT_SECRET = process.env.JWT_SECRET;


if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error(
    'JWT_SECRET is missing or too short (minimum 32 characters). ' +
      'Add it to server/.env - see server/.env.example.'
  );
}

// Token lifetime in one place, so changing it later is a one-line edit.
const JWT_EXPIRES_IN = '12h';

module.exports = { JWT_SECRET, JWT_EXPIRES_IN };