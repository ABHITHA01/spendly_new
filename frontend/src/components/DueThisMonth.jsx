import React from 'react';
import { formatINR, categoryEmoji } from '../utils/format';
import { dueRecurring, ordinal, iso, today, toApiDate } from '../utils/finance';

// Monthly repeating items (rent, SIP, salary, bills) that are due and not yet added.
export default function DueThisMonth({ profile, entries, onAdd, onSkip }) {
  const due = dueRecurring(profile, entries);
  if (!due.length) return null;

  return (
    <div className="card">
      <p className="bottom-card-title" style={{ marginBottom: 6 }}>Due this month</p>
      {due.map((r) => (
        <div className="activity-row" key={r.id}>
          <span>{categoryEmoji(r.category)}</span>
          <span className="activity-cat">{r.category}</span>
          <span className="activity-note">
            {r.note ? `${r.note} · ` : ''}every month on the {ordinal(r.day)}
          </span>
          <span className="activity-amount" style={{ color: r.type === 'income' ? 'var(--success)' : undefined }}>
            {r.type === 'income' ? '+' : ''}
            {formatINR(r.amount)}
          </span>
          <button
            type="button"
            className="quick-log-btn"
            onClick={() =>
              onAdd({
                type: r.type,
                category: r.category,
                amount: r.amount,
                note: r.note,
                mode: r.mode,
                recurId: r.id,
                date: toApiDate(iso(today()))
              })
            }
          >
            Add
          </button>
          <button type="button" className="btn-danger" onClick={() => onSkip(r.id)}>
            Skip
          </button>
        </div>
      ))}
    </div>
  );
}
