const express = require('express');
const router = express.Router();
const Profile = require('../models/Profile');

const TIERS = ['P', 'S', 'T'];
const MODES = ['UPI', 'Card', 'Cash', 'Net banking'];

const currentMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

async function getOrCreate(userId) {
  let doc = await Profile.findById(String(userId));
  if (!doc) doc = await Profile.create({ _id: String(userId) });
  return doc;
}

router.get('/', async (req, res, next) => {
  try {
    res.json(await getOrCreate(req.userId));
  } catch (err) {
    next(err);
  }
});

router.put('/', async (req, res, next) => {
  try {
    const doc = await getOrCreate(req.userId);
    const { name, salary, theme, onboarded, savingsTargetPercent, tierOverrides, budget, recurring, savingsGoal } = req.body;

    if (name !== undefined) {
      const trimmed = String(name).trim();
      if (trimmed.length < 1 || trimmed.length > 60) {
        return res.status(422).json({ detail: 'Name must be 1-60 characters.' });
      }
      doc.name = trimmed;
    }

    if (salary !== undefined) {
      const n = parseFloat(salary);
      if (isNaN(n) || n <= 0) {
        return res.status(422).json({ detail: 'Salary must be a number greater than 0.' });
      }
      // Salary changes apply from this month onward; earlier months keep the salary they had.
      const ym = currentMonth();
      const history = (doc.salaryHistory || []).filter((h) => h.from !== ym);
      if (history.length === 0 && doc.salary > 0 && doc.salary !== n) {
        // Older accounts had no history: remember the previous salary for the months before this one.
        const created = doc.createdAt ? new Date(doc.createdAt) : new Date();
        const from = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}`;
        if (from < ym) history.push({ from, amount: doc.salary });
      }
      history.push({ from: ym, amount: n });
      history.sort((a, b) => a.from.localeCompare(b.from));
      doc.salaryHistory = history;
      doc.salary = n;
    }

    if (theme !== undefined) {
      if (!['dark', 'light'].includes(theme)) return res.status(422).json({ detail: 'Invalid theme.' });
      doc.theme = theme;
    }

    if (onboarded !== undefined) doc.onboarded = !!onboarded;

    if (savingsGoal !== undefined) {
      if (savingsGoal === null) {
        doc.savingsGoal = null;
      } else {
        const amount = Number(savingsGoal.amount);
        const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
        if (!(amount > 0) || amount > 1e10 || !isDay(savingsGoal.deadline)) {
          return res.status(422).json({ detail: 'A goal needs an amount and a deadline.' });
        }
        doc.savingsGoal = {
          amount,
          deadline: savingsGoal.deadline,
          setOn: isDay(savingsGoal.setOn) ? savingsGoal.setOn : new Date().toISOString().slice(0, 10)
        };
      }
      doc.markModified('savingsGoal');
    }

    if (savingsTargetPercent !== undefined) {
      const n = parseFloat(savingsTargetPercent);
      if (isNaN(n) || n < 5 || n > 50) {
        return res.status(422).json({ detail: 'Savings target must be between 5 and 50.' });
      }
      doc.savingsTargetPercent = n;
    }

    if (tierOverrides !== undefined) {
      const clean = {};
      Object.entries(tierOverrides || {}).forEach(([k, v]) => {
        if (TIERS.includes(v) && String(k).length <= 40) clean[k] = v;
      });
      doc.tierOverrides = clean;
      doc.markModified('tierOverrides');
    }

    if (budget !== undefined) {
      const b = {};
      for (const k of ['P', 'S', 'I']) {
        const n = Number(budget[k]);
        if (!Number.isFinite(n) || n < 0 || n > 100) {
          return res.status(422).json({ detail: 'Budget percentages must be between 0 and 100.' });
        }
        b[k] = n;
      }
      const cap = Number(budget.T);
      if (!Number.isFinite(cap) || cap < 0) return res.status(422).json({ detail: 'Avoid cap must be 0 or more.' });
      b.T = cap;
      doc.budget = b;
    }

    if (recurring !== undefined) {
      if (!Array.isArray(recurring) || recurring.length > 100) {
        return res.status(422).json({ detail: 'Invalid repeating entries.' });
      }
      doc.recurring = recurring
        .filter((r) => r && r.id && r.category && Number(r.amount) > 0)
        .map((r) => ({
          id: String(r.id).slice(0, 40),
          type: r.type === 'income' ? 'income' : 'expense',
          category: String(r.category).slice(0, 40),
          amount: Math.round(Number(r.amount) * 100) / 100,
          note: String(r.note || '').slice(0, 200),
          mode: MODES.includes(r.mode) ? r.mode : 'UPI',
          day: Math.min(31, Math.max(1, parseInt(r.day, 10) || 1)),
          skip: (Array.isArray(r.skip) ? r.skip : []).filter((s) => /^\d{4}-\d{2}$/.test(s)).slice(-24)
        }));
    }

    await doc.save();
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

router.post('/categories', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    if (!name || name.length > 30) {
      return res.status(422).json({ detail: 'Category name must be 1-30 characters.' });
    }
    await getOrCreate(req.userId);
    const doc = await Profile.findByIdAndUpdate(
      String(req.userId),
      { $addToSet: { customCategories: name } },
      { new: true }
    );
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

router.delete('/categories/:name', async (req, res, next) => {
  try {
    const doc = await getOrCreate(req.userId);
    doc.customCategories = (doc.customCategories || []).filter((c) => c !== req.params.name);
    if (doc.tierOverrides && doc.tierOverrides[req.params.name]) {
      const next = { ...doc.tierOverrides };
      delete next[req.params.name];
      doc.tierOverrides = next;
      doc.markModified('tierOverrides');
    }
    await doc.save();
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
