import React, { useState } from 'react';
import { formatINR, categoryEmoji } from '../utils/format';
import { parseQuick, dayLabel, toApiDate } from '../utils/finance';

// Type a line like "450 swiggy dinner", "+92000 salary" or "1.2k petrol cash yesterday" and press Enter.
export default function QuickEntry({ profile, onSave, onNeedsCategory }) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const parsed = parseQuick(text, profile);

  const save = async () => {
    if (!parsed || parsed.err || saving) return;
    if (!parsed.category) {
      onNeedsCategory(parsed);
      setText('');
      return;
    }
    setSaving(true);
    try {
      await onSave({
        type: parsed.type,
        category: parsed.category,
        amount: parsed.amount,
        note: parsed.note,
        mode: parsed.mode,
        date: toApiDate(parsed.date)
      });
      setText('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="sp-quick">
      <div className="sp-quick-row">
        <input
          className="sp-quick-input"
          placeholder="Type an entry, e.g. 450 swiggy dinner  or  +92000 salary"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              save();
            }
          }}
          aria-label="Quick entry"
          autoComplete="off"
        />
        <button type="button" className="quick-log-btn" onClick={save} disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      <div className="sp-chip-row sp-preview">
        {!parsed && (
          <span className="sp-muted">
            Amount + a word or two. Add <b>+</b> for income, <b>yesterday</b> or <b>cash</b> if needed. Press Enter to save.
          </span>
        )}
        {parsed?.err && <span style={{ color: 'var(--danger)' }}>{parsed.err}</span>}
        {parsed && !parsed.err && (
          <>
            <span className="sp-chip">{parsed.type === 'income' ? 'Income' : 'Expense'}</span>
            <span className="sp-chip">{formatINR(parsed.amount)}</span>
            <span className="sp-chip">
              {parsed.category ? `${categoryEmoji(parsed.category)} ${parsed.category}` : "Category: you'll pick one"}
            </span>
            <span className="sp-chip">{dayLabel(parsed.date)}</span>
            <span className="sp-chip">{parsed.mode}</span>
            {parsed.note && <span className="sp-muted">“{parsed.note}”</span>}
          </>
        )}
      </div>
    </div>
  );
}
