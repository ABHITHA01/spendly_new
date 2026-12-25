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
    // A "switch key" can only be traded for a session with the right PIN; it never opens data by itself
    if (payload.scope) return res.status(401).json({ detail: 'Please sign in.' });
    req.userId = payload.sub;
    next();
  } catch (err) {
    return res.status(401).json({ detail: 'Your session has expired. Please sign in again.' });
  }
}

function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, jwtSecret(), { expiresIn: '30d' });
}

// Kept on the device for accounts you are NOT using right now. Useless without that account's PIN.
function signSwitchKey(userId) {
  return jwt.sign({ sub: String(userId), scope: 'switch' }, jwtSecret(), { expiresIn: '90d' });
}

function readSwitchKey(key) {
  try {
    const payload = jwt.verify(String(key || ''), jwtSecret());
    return payload.scope === 'switch' ? payload.sub : null;
  } catch {
    return null;
  }
}

module.exports = { requireAuth, signToken, signSwitchKey, readSwitchKey };
