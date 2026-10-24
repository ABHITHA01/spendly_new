const jwt = require('jsonwebtoken');

function jwtSecret() {
  return process.env.JWT_SECRET || 'dev-only-secret-change-me';
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ detail: 'Please sign in.' });
  try {
    const payload = jwt.verify(token, jwtSecret());
    req.userId = payload.sub;
    next();
  } catch (err) {
    return res.status(401).json({ detail: 'Your session has expired. Please sign in again.' });
  }
}

function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, jwtSecret(), { expiresIn: '30d' });
}

module.exports = { requireAuth, signToken };
