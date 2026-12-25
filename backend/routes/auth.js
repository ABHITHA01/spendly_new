const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Profile = require('../models/Profile');
const Expense = require('../models/Expense');
const { requireAuth, signToken, signSwitchKey, readSwitchKey } = require('../middleware/auth');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PIN_RE = /^\d{4}$/;
const MAX_PIN_TRIES = 5;
const LOCK_MINUTES = 15;

// What the app gets after any successful sign-in
const session = (user) => ({
  token: signToken(user._id),
  switchKey: signSwitchKey(user._id),
  email: user.email,
  hasPin: !!user.pinHash
});

// The very first account to sign up takes over any data saved before logins existed,
// so nothing logged in the old single-user version is lost.
async function claimOldData(userId) {
  await Expense.updateMany({ userId: { $exists: false } }, { $set: { userId } });
  const old = await Profile.findById('singleton').lean();
  if (old) {
    const { _id, createdAt, updatedAt, __v, ...fields } = old;
    await Profile.create({ ...fields, _id: String(userId) });
    // Keep the original start date so earlier months still count your salary
    if (createdAt) {
      await Profile.updateOne({ _id: String(userId) }, { $set: { createdAt } }, { timestamps: false });
    }
    await Profile.deleteOne({ _id: 'singleton' });
  }
}

router.post('/register', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!EMAIL_RE.test(email)) return res.status(422).json({ detail: 'Enter a valid email address.' });
    if (password.length < 8) return res.status(422).json({ detail: 'Password must be at least 8 characters.' });
    if (await User.exists({ email })) {
      return res.status(409).json({ detail: 'An account with this email already exists. Sign in instead.' });
    }
    const isFirstUser = (await User.estimatedDocumentCount()) === 0;
    const user = await User.create({ email, passwordHash: await bcrypt.hash(password, 10) });
    if (isFirstUser) await claimOldData(user._id);
    res.status(201).json(session(user));
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ detail: 'Wrong email or password.' });
    }
    // A correct password also clears any PIN lock
    if (user.pinFails || user.pinLockedUntil) {
      await User.updateOne({ _id: user._id }, { $set: { pinFails: 0, pinLockedUntil: null } });
    }
    res.json(session(user));
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).lean();
    if (!user) return res.status(401).json({ detail: 'Please sign in.' });
    res.json({ email: user.email, hasPin: !!user.pinHash, switchKey: signSwitchKey(user._id) });
  } catch (err) {
    next(err);
  }
});

// Set or change the switching PIN. Changing an existing PIN needs the account password.
router.post('/pin', requireAuth, async (req, res, next) => {
  try {
    const pin = String(req.body.pin || '');
    if (!PIN_RE.test(pin)) return res.status(422).json({ detail: 'PIN must be exactly 4 digits.' });
    const user = await User.findById(req.userId);
    if (!user) return res.status(401).json({ detail: 'Please sign in.' });
    if (user.pinHash) {
      const ok = await bcrypt.compare(String(req.body.password || ''), user.passwordHash);
      if (!ok) return res.status(401).json({ detail: 'Wrong password.' });
    }
    user.pinHash = await bcrypt.hash(pin, 10);
    user.pinFails = 0;
    user.pinLockedUntil = null;
    await user.save();
    res.json({ ok: true, hasPin: true });
  } catch (err) {
    next(err);
  }
});

// Switch to an account saved on this device: its switch key + its PIN -> a normal session.
// 5 wrong PINs lock switching for 15 minutes (signing in with the password unlocks it).
router.post('/switch', async (req, res, next) => {
  try {
    const userId = readSwitchKey(req.body.switchKey);
    if (!userId) return res.status(401).json({ detail: 'This account needs its password again.', needsPassword: true });
    const user = await User.findById(userId);
    if (!user) return res.status(401).json({ detail: 'This account no longer exists.', needsPassword: true });
    if (!user.pinHash) return res.status(409).json({ detail: 'No PIN set yet. Sign in with the password.', needsPassword: true });

    if (user.pinLockedUntil && user.pinLockedUntil > new Date()) {
      const mins = Math.ceil((user.pinLockedUntil - new Date()) / 60000);
      return res.status(429).json({ detail: `Too many wrong PINs. Try again in ${mins} min, or use the password.` });
    }

    const pin = String(req.body.pin || '');
    if (!PIN_RE.test(pin) || !(await bcrypt.compare(pin, user.pinHash))) {
      user.pinFails = (user.pinFails || 0) + 1;
      const left = MAX_PIN_TRIES - user.pinFails;
      let detail = `Wrong PIN. ${left} ${left === 1 ? 'try' : 'tries'} left.`;
      if (user.pinFails >= MAX_PIN_TRIES) {
        user.pinFails = 0;
        user.pinLockedUntil = new Date(Date.now() + LOCK_MINUTES * 60000);
        detail = `Too many wrong PINs. Locked for ${LOCK_MINUTES} minutes, or use the password.`;
      }
      await user.save();
      return res.status(401).json({ detail });
    }

    user.pinFails = 0;
    user.pinLockedUntil = null;
    await user.save();
    res.json(session(user));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
