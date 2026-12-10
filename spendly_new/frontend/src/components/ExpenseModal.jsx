import React, { useState } from 'react';
import confetti from 'canvas-confetti';
import { INCOME_CATEGORIES, PAYMENT_MODES, allExpenseCategories, categoryEmoji } from '../utils/format';
import { iso, today, addDays, entryDay, toApiDate } from '../utils/finance';

// Add or edit an entry.
//  - category: opened from a tile, so the category is fixed
//  - initial:  an existing entry (edit) or prefilled values (quick entry / suggestions)
export default function ExpenseModal({ category, initial, profile, onClose, onSubmit, onDelete }) {
  const editing = !!initial?._id;
  const [type, setType] = useState(initial?.type || 'expense');
  const [cat, setCat] = useState(category || initial?.category || '');
  const [amount, setAmount] = useState(initial?.amount != null ? String(initial.amount) : '');
  const [note, setNote] = useState(initial?.note || '');
  const [date, setDate] = useState(initial?.date ? (initial._id ? entryDay(initial) : initial.date) : iso(today()));
  const [mode, setMode] = useState(initial?.mode || 'UPI');
  const [repeat, setRepeat] = useState(!!initial?.repeat);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fixedCategory = !!category;
  const isIncome = type === 'income';
  const options = isIncome ? INCOME_CATEGORIES.map((c) => c.key) : allExpenseCategories(profile);
  const t = iso(today());
  const y = iso(addDays(today(), -1));

  const submit = async (another) => {
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) {
      setError('Enter an amount greater than ₹0.');
      return;
    }
    if (!cat) {
      setError('Pick a category.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(
        { type, category: cat, amount: num, note: note.trim(), mode, date: toApiDate(date) },
        { repeat: !editing && repeat, id: initial?._id, recurId: initial?.recurId }
      );
      if (cat === 'Savings' && !isIncome) {
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      }
      if (another) {
        setAmount('');
        setNote('');
        setRepeat(false);
        if (!fixedCategory) setCat('');
      } else {
        onClose();
      }
    } catch (err) {
      setError(err.message || 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  const title = editing ? 'Edit entry' : fixedCategory ? `Log ${category}` : isIncome ? 'Add income' : 'Add expense';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form
        className="modal-card"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          submit(false);
        }}
      >
        <h2>{title}</h2>

        {!fixedCategory && (
          <div className="sp-chip-row" style={{ marginBottom: 10 }}>
            {['expense', 'income'].map((k) => (
              <button
                key={k}
                type="button"
                className={`quick-log-btn ${type === k ? 'sp-active' : ''}`}
                onClick={() => {
                  if (type !== k) {
                    setType(k);
                    setCat('');
                  }
                }}
              >
                {k === 'expense' ? 'Expense' : 'Income'}
              </button>
            ))}
          </div>
        )}

        <div className="field">
          <label htmlFor="exp-amount">Amount (₹)</label>
          <input
            id="exp-amount"
            type="number"
            step="0.01"
            min="0"
            autoFocus
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>

        {!fixedCategory && (
          <div className="field" style={{ marginBottom: 10 }}>
            <label htmlFor="exp-cat">Category</label>
            <select id="exp-cat" value={cat} onChange={(e) => setCat(e.target.value)}>
              <option value="">Select category</option>
              {cat && !options.includes(cat) && <option value={cat}>{cat}</option>}
              {options.map((c) => (
                <option key={c} value={c}>
                  {categoryEmoji(c)} {c}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="field">
          <label>When</label>
          <div className="sp-chip-row">
            <button type="button" className={`quick-log-btn ${date === t ? 'sp-active' : ''}`} onClick={() => setDate(t)}>
              Today
            </button>
            <button type="button" className={`quick-log-btn ${date === y ? 'sp-active' : ''}`} onClick={() => setDate(y)}>
              Yesterday
            </button>
            <input
              type="date"
              className="sp-date-input"
              value={date}
              max={iso(addDays(today(), 365))}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              aria-label="Date"
            />
          </div>
        </div>

        <div className="field" style={{ marginTop: 8 }}>
          <label>{isIncome ? 'Received by' : 'Paid by'}</label>
          <div className="sp-chip-row">
            {PAYMENT_MODES.map((m) => (
              <button key={m} type="button" className={`quick-log-btn ${mode === m ? 'sp-active' : ''}`} onClick={() => setMode(m)}>
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="field" style={{ marginTop: 8 }}>
          <label htmlFor="exp-note">Note (optional)</label>
          <input
            id="exp-note"
            type="text"
            placeholder={isIncome ? 'e.g. October salary' : 'What was it for?'}
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        {!editing && (
          <label className="sp-check">
            <input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} />
            <span>Repeats every month (rent, SIP, salary, bills)</span>
          </label>
        )}

        {error && <p className="modal-error">{error}</p>}

        {confirmDelete && (
          <div className="insight-banner warn sp-confirm">
            <span>Delete this entry for good?</span>
            <button type="button" className="btn btn-danger" onClick={() => { onDelete(initial._id); onClose(); }}>
              Delete
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(false)}>
              Keep
            </button>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8, flexWrap: 'wrap' }}>
          {editing && onDelete && (
            <button type="button" className="btn btn-danger" style={{ marginRight: 'auto' }} onClick={() => setConfirmDelete(true)}>
              Delete
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          {!editing && (
            <button type="button" className="btn btn-secondary" disabled={submitting} onClick={() => submit(true)}>
              Save &amp; add another
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving…' : editing ? 'Save changes' : 'Save'}
          </button>
        </div>
      </form>
    </div>
  );
}
