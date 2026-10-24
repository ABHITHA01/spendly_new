const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Profile = require('../models/Profile');
const Expense = require('../models/Expense');
const { requireAuth, signToken } = require('../middleware/auth');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
    res.status(201).json({ token: signToken(user._id), email: user.email });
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
    res.json({ token: signToken(user._id), email: user.email });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.userId).lean();
    if (!user) return res.status(401).json({ detail: 'Please sign in.' });
    res.json({ email: user.email });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
