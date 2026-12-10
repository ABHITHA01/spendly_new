const mongoose = require('mongoose');

const SalaryChangeSchema = new mongoose.Schema(
  {
    from: { type: String, required: true }, // 'YYYY-MM', the month the new salary starts
    amount: { type: Number, required: true, min: 0 }
  },
  { _id: false }
);

const RecurringSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: ['expense', 'income'], default: 'expense' },
    category: { type: String, required: true },
    amount: { type: Number, required: true, min: 0.01 },
    note: { type: String, default: '' },
    mode: { type: String, default: 'UPI' },
    day: { type: Number, min: 1, max: 31, default: 1 },
    skip: { type: [String], default: [] } // months ('YYYY-MM') the person skipped
  },
  { _id: false }
);

const ProfileSchema = new mongoose.Schema(
  {
    // One profile per user; _id is the user's id as a string.
    _id: { type: String },
    name: { type: String, default: '', trim: true },
    salary: { type: Number, default: 0, min: 0 },
    salaryHistory: { type: [SalaryChangeSchema], default: [] },
    theme: { type: String, enum: ['dark', 'light'], default: 'dark' },
    customCategories: { type: [String], default: [] },
    // Category name -> 'P' (Essentials), 'S' (Lifestyle) or 'T' (Avoid)
    tierOverrides: { type: mongoose.Schema.Types.Mixed, default: {} },
    // 50/30/20 split (percent of income) plus a monthly rupee cap for Avoid spending
    budget: {
      P: { type: Number, default: 50 },
      S: { type: Number, default: 30 },
      I: { type: Number, default: 20 },
      T: { type: Number, default: 0 }
    },
    recurring: { type: [RecurringSchema], default: [] },
    onboarded: { type: Boolean, default: false },
    savingsTargetPercent: { type: Number, default: 20, min: 5, max: 50 },
    // Savings goal: { amount, deadline: 'YYYY-MM-DD', setOn: 'YYYY-MM-DD' } or null
    savingsGoal: { type: mongoose.Schema.Types.Mixed, default: null }
  },
  { timestamps: true, _id: false }
);

module.exports = mongoose.model('Profile', ProfileSchema);
