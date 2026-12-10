const mongoose = require('mongoose');

const ExpenseSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    // 'expense' (money out) or 'income' (salary, freelance, refunds…)
    type: { type: String, enum: ['expense', 'income'], default: 'expense' },
    category: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0.01 },
    note: { type: String, default: '', trim: true, maxlength: 200 },
    // How it was paid: UPI, Card, Cash, Net banking
    mode: { type: String, default: 'UPI', trim: true, maxlength: 20 },
    // Set when the entry was created from a monthly repeating item
    recurId: { type: String, default: null },
    date: { type: Date, default: Date.now }
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } }
);

module.exports = mongoose.model('Expense', ExpenseSchema);
