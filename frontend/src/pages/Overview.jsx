import React, { useMemo, useState } from 'react';
import { formatINR, compactINR, categoryEmoji, tierOf, isInvestCategory, TIERS } from '../utils/format';
import {
  today,
  addDays,
  range,
  shift,
  periodLabel,
  within,
  spendOf,
  summarize,
  incomeFor,
  monthIncome,
  fyStart,
  fyLabel,
  iso,
  entryDay,
  DOW,
  MON
} from '../utils/finance';
import TrendChart from '../components/TrendChart';

const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

function Delta({ cur, prev, label, upGood }) {
  if (!prev) return <span>No {label} data</span>;
  const d = pct(cur - prev, prev);
  if (d === 0) return <span>Same as {label}</span>;
  const bad = (d > 0) !== !!upGood;
  return (
    <span>
      <span style={{ color: bad ? 'var(--danger)' : 'var(--success)' }}>
        {d > 0 ? '↑' : '↓'} {Math.abs(d)}%
      </span>{' '}
      vs {label}
    </span>
  );
}

function Tile({ label, value, sub }) {
  return (
    <div className="card sp-tile">
      <span className="card-label">{label}</span>
      <span className="card-value">{value}</span>
      <span className="sp-tile-sub">{sub}</span>
    </div>
  );
}

export default function Overview({ profile, entries, deleteExpense, deletedExpense, undoDelete, openEntry }) {
  const [period, setPeriod] = useState('month');
  const [anchor, setAnchor] = useState(today());
  const [q, setQ] = useState('');
  const [ftype, setFtype] = useState('all');
  const [ftier, setFtier] = useState('all');

  const t = today();

  /* ----- Today / week / month / FY tiles ----- */
  const top = useMemo(() => {
    const [wS] = range('week', t);
    const mS = new Date(t.getFullYear(), t.getMonth(), 1);
    const lmS = new Date(t.getFullYear(), t.getMonth() - 1, 1);
    const lmSame = new Date(t.getFullYear(), t.getMonth() - 1, Math.min(t.getDate(), new Date(t.getFullYear(), t.getMonth(), 0).getDate()));
    const fy = fyStart(t);
    return {
      today: spendOf(within(entries, t, t)),
      yesterday: spendOf(within(entries, addDays(t, -1), addDays(t, -1))),
      week: spendOf(within(entries, wS, t)),
      lastWeek: spendOf(within(entries, addDays(wS, -7), addDays(t, -7))),
      month: spendOf(within(entries, mS, t)),
      lastMonth: spendOf(within(entries, lmS, lmSame)),
      fy: spendOf(within(entries, fy, t)),
      fyInc: incomeFor('fy', fy, t, profile, entries)
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, profile]);

  /* ----- Selected period ----- */
  const [ps, pe] = range(period, anchor);
  const end = pe > t ? t : pe;
  const periodList = within(entries, ps, pe);
  const cur = summarize(periodList, profile);
  const [pps, ppe] = range(period, shift(period, anchor, -1));
  const prev = summarize(within(entries, pps, ppe), profile);
  const curInc = incomeFor(period, ps, pe, profile, entries);
  const prevInc = incomeFor(period, pps, ppe, profile, entries);
  const days = Math.max(1, Math.round((end - ps) / 864e5) + 1);
  const saved = curInc - cur.spend;
  const tierTot = cur.P + cur.S + cur.T || 1;
  const cats = Object.entries(cur.byCat).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const cmax = cats[0] ? cats[0][1] : 1;

  let chart = null;
  if (period === 'week' || period === 'month') {
    const labels = [];
    const vals = [];
    let hi = -1;
    for (let d = new Date(ps), i = 0; d <= pe; d = addDays(d, 1), i++) {
      labels.push(period === 'week' ? DOW[d.getDay()] : String(d.getDate()));
      vals.push(spendOf(within(entries, d, d)));
      if (iso(d) === iso(t)) hi = i;
    }
    chart = <TrendChart title="Daily spending" labels={labels} series={[{ label: 'Spent', data: vals, color: '#6366f1' }]} highlight={hi} />;
  } else if (period === 'fy') {
    const labels = [];
    const inc = [];
    const sp = [];
    for (let i = 0; i < 12; i++) {
      const s = new Date(ps.getFullYear(), ps.getMonth() + i, 1);
      const e = new Date(s.getFullYear(), s.getMonth() + 1, 0);
      labels.push(MON[s.getMonth()]);
      inc.push(monthIncome(profile, entries, s.getFullYear(), s.getMonth()));
      sp.push(spendOf(within(entries, s, e)));
    }
    chart = (
      <TrendChart
        title="Income vs spending by month"
        labels={labels}
        series={[
          { label: 'Income', data: inc, color: '#34d399' },
          { label: 'Spending', data: sp, color: '#6366f1' }
        ]}
      />
    );
  }

  /* ----- Search & filters for the list ----- */
  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    let list = entries;
    if (ftype !== 'all') list = list.filter((e) => (e.type || 'expense') === ftype);
    if (ftier !== 'all') {
      list = list.filter((e) => e.type !== 'income' && (ftier === 'inv' ? isInvestCategory(e.category) : !isInvestCategory(e.category) && tierOf(e.category, profile) === ftier));
    }
    if (ql) {
      list = list.filter((e) => (e.note || '').toLowerCase().includes(ql) || e.category.toLowerCase().includes(ql) || String(e.amount).includes(ql));
    }
    return list;
  }, [entries, q, ftype, ftier, profile]);
  const fsum = summarize(filtered, profile);

  const downloadCSV = () => {
    if (!entries || entries.length === 0) {
      alert('No expenses to download.');
      return;
    }
    const headers = ['Date', 'Type', 'Category', 'Tier', 'Amount', 'Payment mode', 'Note'];
    const cell = (v) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = [...entries]
      .sort((a, b) => new Date(a.date) - new Date(b.date))
      .map((e) => {
        const income = e.type === 'income';
        const tier = income ? 'Income' : isInvestCategory(e.category) ? 'Investment' : TIERS[tierOf(e.category, profile)].name;
        return [entryDay(e), income ? 'income' : 'expense', e.category, tier, e.amount, e.mode || '', e.note || ''];
      });
    const csvContent = [headers, ...rows].map((r) => r.map(cell).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `spendly-${iso(t)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="overall-view-header">
        <div className="overall-view-title">
          <h1>Overview</h1>
          <p>Every expense you've logged.</p>
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button type="button" className="download-csv-btn" onClick={() => openEntry({ initial: { type: 'income' } })}>
            + Add income
          </button>
          <button type="button" className="download-csv-btn" onClick={downloadCSV}>
            ↓ Download CSV
          </button>
        </div>
      </div>

      {/* UNDO MESSAGE */}
      {deletedExpense && (
        <div className="undo-box">
          <span>Expense deleted</span>
          <button type="button" onClick={undoDelete}>
            ↩ Undo
          </button>
        </div>
      )}

      <div className="section-stack" style={{ marginTop: 16 }}>
        <div className="sp-tiles">
          <Tile label="Today" value={formatINR(top.today)} sub={<Delta cur={top.today} prev={top.yesterday} label="yesterday" />} />
          <Tile label="This week" value={formatINR(top.week)} sub={<Delta cur={top.week} prev={top.lastWeek} label="last week" />} />
          <Tile label="This month" value={formatINR(top.month)} sub={<Delta cur={top.month} prev={top.lastMonth} label="last month" />} />
          <Tile label={`${fyLabel(t)} so far`} value={compactINR(top.fy)} sub={top.fyInc ? `Earned ${compactINR(top.fyInc)}` : 'Spending since 1 Apr'} />
        </div>

        <div className="card">
          <div className="bottom-card-head" style={{ flexWrap: 'wrap', gap: 8 }}>
            <div className="sp-chip-row">
              <button type="button" className="quick-log-btn" aria-label="Previous" onClick={() => setAnchor(shift(period, anchor, -1))}>‹</button>
              <span className="bottom-card-title" style={{ minWidth: 90, textAlign: 'center' }}>{periodLabel(period, anchor)}</span>
              <button type="button" className="quick-log-btn" aria-label="Next" onClick={() => setAnchor(shift(period, anchor, 1))}>›</button>
            </div>
            <div className="sp-chip-row">
              {[['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['fy', 'Year (FY)']].map(([k, l]) => (
                <button
                  key={k}
                  type="button"
                  className={`quick-log-btn ${period === k ? 'sp-active' : ''}`}
                  onClick={() => {
                    setPeriod(k);
                    setAnchor(today());
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>

          <div className="sp-tiles">
            <Tile label="Income" value={formatINR(curInc)} sub={<Delta cur={curInc} prev={prevInc} label="previous" upGood />} />
            <Tile label="Spent" value={formatINR(cur.spend)} sub={<Delta cur={cur.spend} prev={prev.spend} label="previous" />} />
            <Tile label="Saved & invested" value={formatINR(cur.inv)} sub={curInc ? `${pct(cur.inv, curInc)}% of income` : 'Logged under Savings'} />
            <Tile label="Savings rate" value={curInc ? `${pct(saved, curInc)}%` : '—'} sub={curInc ? `Kept ${compactINR(saved)}` : 'Needs income'} />
            <Tile label="Avg per day" value={formatINR(cur.spend / days)} sub={`Over ${days} day${days > 1 ? 's' : ''}`} />
            <Tile label="Entries" value={String(cur.n)} sub={`${periodList.filter((e) => e.type !== 'income').length} expenses`} />
            <Tile label="Top category" value={cats[0] ? cats[0][0] : '—'} sub={cats[0] ? formatINR(cats[0][1]) : ''} />
            <Tile label="Avoid spend" value={formatINR(cur.T)} sub={cur.T ? `${pct(cur.T, tierTot)}% of spending` : 'Clean so far'} />
          </div>

          <p className="card-label" style={{ margin: '12px 0 6px' }}>Where it went, by tier</p>
          <div className="sp-tierbar">
            {['P', 'S', 'T'].map((k) => (
              <span key={k} style={{ width: `${(cur[k] / tierTot) * 100}%`, background: TIERS[k].color }} title={TIERS[k].name} />
            ))}
          </div>
          <div className="sp-tierlegend">
            {['P', 'S', 'T'].map((k) => (
              <div key={k}>
                <span className="sp-muted">
                  <i className="sp-dot" style={{ background: TIERS[k].color }} />
                  {TIERS[k].name} · {TIERS[k].short}
                </span>
                <span className="card-value">{formatINR(cur[k])}</span>
                <span className="sp-muted">{pct(cur[k], tierTot)}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="month-compare-grid">
          {chart || (
            <div className="card">
              <p className="bottom-card-title" style={{ marginBottom: 6 }}>Entries</p>
              {periodList.length === 0 ? (
                <p style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>Nothing recorded on this day.</p>
              ) : (
                periodList.map((e) => (
                  <div className="activity-row" key={e._id}>
                    <span>{categoryEmoji(e.category)}</span>
                    <span className="activity-cat">{e.category}</span>
                    <span className="activity-note">{e.note || '—'}</span>
                    <span className="activity-amount">{e.type === 'income' ? '+' : ''}{formatINR(e.amount)}</span>
                  </div>
                ))
              )}
            </div>
          )}
          <div className="card">
            <div className="bottom-card-head" style={{ marginBottom: 8 }}>
              <p className="bottom-card-title">Top categories</p>
              <span className="dropdown-pill">{periodLabel(period, anchor)}</span>
            </div>
            {cats.length === 0 ? (
              <p style={{ fontSize: 9.5, color: 'var(--text-muted)' }}>No spending in this period.</p>
            ) : (
              cats.map(([k, v]) => (
                <div key={k} className="sp-catbar">
                  <span>
                    {categoryEmoji(k)} {k}
                  </span>
                  <span>{formatINR(v)}</span>
                  <div className="mini-bar">
                    <div
                      className="mini-bar-fill"
                      style={{ width: `${(v / cmax) * 100}%`, backgroundColor: isInvestCategory(k) ? 'var(--accent-1)' : TIERS[tierOf(k, profile)].color }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="sp-filters">
        <input placeholder="Search notes, categories, amounts" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={ftype} onChange={(e) => setFtype(e.target.value)}>
          <option value="all">Income &amp; expense</option>
          <option value="expense">Expenses</option>
          <option value="income">Income</option>
        </select>
        <select value={ftier} onChange={(e) => setFtier(e.target.value)}>
          <option value="all">All tiers</option>
          {['P', 'S', 'T'].map((k) => (
            <option key={k} value={k}>
              {TIERS[k].name} ({TIERS[k].short})
            </option>
          ))}
          <option value="inv">Savings &amp; investments</option>
        </select>
        <span className="sp-muted">
          {filtered.length} entries · in {formatINR(fsum.inc)} · out {formatINR(fsum.exp)}
        </span>
      </div>

      <div className="card overall-expense-card" style={{ marginTop: 10 }}>
        {filtered.length === 0 ? (
          <p style={{ fontSize: 12, color: 'var(--card-muted)' }}>
            {entries.length === 0 ? 'No expenses logged yet.' : 'No entries match. Try a different search or filter.'}
          </p>
        ) : (
          filtered.map((e) => {
            const income = e.type === 'income';
            return (
              <div className="activity-row" key={e._id}>
                <span>{categoryEmoji(e.category)}</span>

                <span className="activity-cat">{e.category}</span>

                <span className="activity-note">
                  {e.note || '—'}
                  {e.mode ? ` · ${e.mode}` : ''}
                  {e.recurId ? ' · repeats' : ''}
                </span>

                <span style={{ fontSize: 10, color: 'var(--card-muted)', minWidth: 50 }}>
                  {new Date(e.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                </span>

                <span className="activity-amount" style={{ color: income ? 'var(--success)' : undefined }}>
                  {income ? '+' : ''}
                  {formatINR(e.amount)}
                </span>

                <button className="btn-danger sp-edit-btn" onClick={() => openEntry({ initial: e })} aria-label={`Edit ${e.category} entry`}>
                  ✎
                </button>

                <button className="btn-danger" onClick={() => deleteExpense(e._id)} aria-label={`Delete ${e.category} entry`}>
                  ✕
                </button>
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
