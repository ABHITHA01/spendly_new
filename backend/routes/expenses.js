const express = require('express');
const router = express.Router();
const Expense = require('../models/Expense');

const MODES = ['UPI', 'Card', 'Cash', 'Net banking'];

// Every query is limited to the signed-in user's own entries.
const mine = (req, extra = {}) => ({ userId: req.userId, ...extra });

router.get('/', async (req, res, next) => {
  try {
    const docs = await Expense.find(mine(req)).sort({ date: -1, created_at: -1 });
    res.json(docs);
  } catch (err) {
    next(err);
  }
});

// Totals for ONE calendar month (default: the current month), so spending
// starts fresh every month instead of piling up forever.
// Optional query: ?month=YYYY-MM
router.get('/summary', async (req, res, next) => {
  try {
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth();
    const m = /^(\d{4})-(\d{2})$/.exec(String(req.query.month || ''));
    if (m) {
      year = Number(m[1]);
      month = Number(m[2]) - 1;
    }
    const start = new Date(year, month, 1);
    const end = new Date(year, month + 1, 1);

    const docs = await Expense.find(mine(req, { date: { $gte: start, $lt: end } })).lean();
    const totalsByCategory = {};
    const dayTotals = {};
    let totalSpent = 0;
    let totalIncome = 0;

    docs.forEach((e) => {
      if (e.type === 'income') {
        totalIncome += e.amount;
        return;
      }
      totalsByCategory[e.category] = round2((totalsByCategory[e.category] || 0) + e.amount);
      totalSpent += e.amount;
      const day = new Date(e.date).getDate();
      dayTotals[day] = round2((dayTotals[day] || 0) + e.amount);
    });

    res.json({
      month: `${year}-${String(month + 1).padStart(2, '0')}`,
      totalSpent: round2(totalSpent),
      totalIncome: round2(totalIncome),
      totalsByCategory,
      dayTotals,
      expenseCount: docs.filter((e) => e.type !== 'income').length
    });
  } catch (err) {
    next(err);
  }
});

function readBody(body, partial) {
  const out = {};
  if (!partial || body.category !== undefined) {
    if (!body.category || String(body.category).trim() === '') return { error: 'Category is required.' };
    out.category = String(body.category).trim().slice(0, 40);
  }
  if (!partial || body.amount !== undefined) {
    const amt = parseFloat(body.amount);
    if (isNaN(amt) || amt <= 0) return { error: 'Amount must be a number greater than 0.' };
    out.amount = round2(amt);
  }
  if (body.type !== undefined) {
    if (!['expense', 'income'].includes(body.type)) return { error: 'Type must be expense or income.' };
    out.type = body.type;
  }
  if (body.note !== undefined) out.note = String(body.note || '').trim().slice(0, 200);
  if (body.mode !== undefined) out.mode = MODES.includes(body.mode) ? body.mode : 'UPI';
  if (body.recurId !== undefined) out.recurId = body.recurId ? String(body.recurId).slice(0, 40) : null;
  if (body.date !== undefined && body.date !== null && body.date !== '') {
    const d = new Date(body.date);
    if (isNaN(d.getTime())) return { error: 'Invalid date.' };
    out.date = d;
  }
  return { data: out };
}

router.post('/', async (req, res, next) => {
  try {
    const { error, data } = readBody(req.body || {}, false);
    if (error) return res.status(422).json({ detail: error });
    const doc = await Expense.create({ type: 'expense', note: '', date: new Date(), ...data, userId: req.userId });
    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    const { error, data } = readBody(req.body || {}, true);
    if (error) return res.status(422).json({ detail: error });
    const doc = await Expense.findOneAndUpdate(mine(req, { _id: req.params.id }), data, { new: true });
    if (!doc) return res.status(404).json({ detail: 'Expense not found.' });
    res.json(doc);
  } catch (err) {
    if (err.name === 'CastError') return res.status(404).json({ detail: 'Expense not found.' });
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await Expense.findOneAndDelete(mine(req, { _id: req.params.id }));
    if (!doc) return res.status(404).json({ detail: 'Expense not found.' });
    res.json({ message: 'Expense deleted', id: req.params.id });
  } catch (err) {
    if (err.name === 'CastError') return res.status(404).json({ detail: 'Expense not found.' });
    next(err);
  }
});

function round2(n) {
  return Math.round(n * 100) / 100;
}

module.exports = router;
