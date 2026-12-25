import React, { useEffect, useRef, useState } from 'react';
import { formatINR, compactINR } from '../utils/format';
import { summarize, within, today, monthIncome, monthlyAvg, buildRecs, section80C, emergencyFund, fyLabel } from '../utils/finance';

// Budgets (50/30/20 + Avoid cap), 80C meter, emergency fund, surplus and investment suggestions.
export default function MoneyPlan({ profile, entries, saveProfile, openEntry }) {
  const t = today();
  const cur = summarize(within(entries, new Date(t.getFullYear(), t.getMonth(), 1), t), profile);
  const avg = monthlyAvg(entries, profile);
  const base = monthIncome(profile, entries, t.getFullYear(), t.getMonth()) || avg.inc;
  const [budget, setBudget] = useState(() => ({ P: 50, S: 30, I: 20, T: 0, ...(profile?.budget || {}) }));
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const changeBudget = (k, v) => {
    const next = { ...budget, [k]: Math.max(0, Number(v) || 0) };
    setBudget(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => saveProfile({ budget: next }).catch(() => {}), 500);
  };

  const rows = [
    ['P', 'Essentials', cur.P, 'var(--success)'],
    ['S', 'Lifestyle', cur.S, 'var(--warn)'],
    ['I', 'Saving & investing', cur.inv, 'var(--accent-1)']
  ];
  const c80 = section80C(entries);
  const emer = emergencyFund(entries);
  const emerGoal = Math.round(avg.ess * 6);
  const surplus = Math.max(0, avg.inc - avg.spend);
  const recs = buildRecs(entries, profile).sort((a, b) => b.missing - a.missing);

  return (
    <>
      <div className="month-compare-grid">
        <div className="card">
          <div className="bottom-card-head" style={{ marginBottom: 4 }}>
            <p className="bottom-card-title">This month's budget</p>
            <span className="dropdown-pill">Split of {base ? formatINR(base) : 'income'}</span>
          </div>
          <p className="sp-muted" style={{ margin: '0 0 10px' }}>
            Starts from the 50/30/20 rule. Change the percentages to suit you. Avoid has a cap of its own.
          </p>
          {rows.map(([k, name, spent, color]) => {
            const lim = (base * budget[k]) / 100;
            const over = k !== 'I' && spent > lim;
            return (
              <div key={k} className="sp-budget">
                <div className="sp-budget-row">
                  <span>
                    <b>{name}</b>{' '}
                    <input className="sp-num-input" type="number" min="0" max="100" value={budget[k]} onChange={(e) => changeBudget(k, e.target.value)} aria-label={`${name} percent`} />%
                  </span>
                  <span style={{ color: over ? 'var(--danger)' : undefined }}>
                    {formatINR(spent)} of {formatINR(lim)}
                    {k === 'I' ? ' target' : ''}
                  </span>
                </div>
                <div className="mini-bar">
                  <div className="mini-bar-fill" style={{ width: `${lim ? Math.min(100, (spent / lim) * 100) : 0}%`, backgroundColor: over ? 'var(--danger)' : color }} />
                </div>
              </div>
            );
          })}
          <div className="sp-budget">
            <div className="sp-budget-row">
              <span>
                <b>Avoid cap</b> ₹
                <input className="sp-num-input" style={{ width: '6em' }} type="number" min="0" step="500" value={budget.T} onChange={(e) => changeBudget('T', e.target.value)} aria-label="Avoid monthly cap" />
              </span>
              <span style={{ color: budget.T && cur.T > budget.T ? 'var(--danger)' : undefined }}>{formatINR(cur.T)} spent</span>
            </div>
            <div className="mini-bar">
              <div className="mini-bar-fill" style={{ width: `${budget.T ? Math.min(100, (cur.T / budget.T) * 100) : cur.T ? 100 : 0}%`, backgroundColor: 'var(--danger)' }} />
            </div>
          </div>
          {budget.P + budget.S + budget.I !== 100 && (
            <p className="modal-error">Percentages add up to {budget.P + budget.S + budget.I}%, not 100%.</p>
          )}
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <div className="sp-budget-row">
              <b>Section 80C, {fyLabel(t)}</b>
              <span>{formatINR(c80)} / ₹1,50,000</span>
            </div>
            <div className="mini-bar"><div className="mini-bar-fill" style={{ width: `${Math.min(100, (c80 / 150000) * 100)}%`, backgroundColor: 'var(--accent-1)' }} /></div>
            <p className="sp-muted" style={{ margin: '6px 0 0' }}>
              Counts Savings entries noted as PPF, ELSS, EPF/VPF or Sukanya, term/life insurance and school fees since 1 April. Only applies under the old tax regime.
            </p>
          </div>
          <div>
            <div className="sp-budget-row">
              <b>Emergency fund</b>
              <span>{formatINR(emer)} / {formatINR(emerGoal)}</span>
            </div>
            <div className="mini-bar"><div className="mini-bar-fill" style={{ width: `${emerGoal ? Math.min(100, (emer / emerGoal) * 100) : 0}%`, backgroundColor: 'var(--success)' }} /></div>
            <p className="sp-muted" style={{ margin: '6px 0 0' }}>
              Goal is 6 months of essential spending (about {formatINR(avg.ess)} a month). Log it under Savings with a note like "Emergency fund".
            </p>
          </div>
          <div>
            <b>Monthly surplus</b>
            <p className="sp-muted" style={{ margin: '4px 0 0' }}>
              Averaging {formatINR(avg.inc)} in and {formatINR(avg.spend)} spent leaves about{' '}
              <b style={{ color: 'var(--text)' }}>{formatINR(surplus)}</b> a month to put to work. The suggestions below split it.
            </p>
          </div>
        </div>
      </div>

      <div className="bottom-card-head" style={{ marginTop: 12 }}>
        <p className="bottom-card-title">Investments and protection</p>
        <span className="sp-muted">{recs.filter((r) => r.missing).length} not found in your entries</span>
      </div>
      <div className="sp-recs">
        {recs.map((r) => (
          <div key={r.id} className="card sp-rec">
            <span className="compact-eyebrow">{r.tag}</span>
            <p className="bottom-card-title">{r.title}</p>
            <p className="sp-muted" style={{ margin: 0 }}>{r.why}</p>
            <div className="sp-chip-row" style={{ marginTop: 'auto', paddingTop: 6 }}>
              {r.missing ? (
                <button
                  type="button"
                  className="quick-log-btn sp-active"
                  onClick={() => openEntry({ initial: { type: 'expense', category: r.category, amount: r.amt || '', note: r.note, repeat: !!r.amt } })}
                >
                  {r.amt ? `Start ${compactINR(r.amt)}/month` : 'Log a premium'}
                </button>
              ) : (
                <span className="sp-chip" style={{ color: 'var(--success)' }}>Covered ✓</span>
              )}
              <span className="sp-muted">{r.category}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="sp-muted" style={{ marginTop: 8 }}>
        These are general ideas based on your logged spending, not financial advice. Check current rates, tax rules and fund details, or talk to a SEBI-registered adviser, before investing.
      </p>
    </>
  );
}
