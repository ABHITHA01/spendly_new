import React, { useMemo, useState } from 'react';
import MonthBarChart from '../components/MonthBarChart';
import TrendChart from '../components/TrendChart';
import SpendingChart from '../components/SpendingChart';
import HeatmapCalendar from '../components/HeatmapCalendar';
import { monthIncome, spendOf, within, MON, addDays, iso, today } from '../utils/finance';
import { daysLeftInMonth } from '../utils/format';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const totalsFor = (expenses, year, month) => {
  const out = {};
  (expenses || []).forEach((e) => {
    const d = new Date(e.date);
    if (d.getFullYear() === year && d.getMonth() === month) {
      out[e.category] = (out[e.category] || 0) + Number(e.amount || 0);
    }
  });
  return out;
};

// All the charts in one place: month vs month, 6-month trend, daily spending, categories and the calendar.
export default function Charts({ profile, entries, expenses, summary }) {
  const t = today();
  // Which month to compare with the one before it (0 = this month, 1 = last month…)
  const [back, setBack] = useState(0);
  const cur = new Date(t.getFullYear(), t.getMonth() - back, 1);
  const prev = new Date(cur.getFullYear(), cur.getMonth() - 1, 1);
  const currentTotals = totalsFor(expenses, cur.getFullYear(), cur.getMonth());
  const previousTotals = totalsFor(expenses, prev.getFullYear(), prev.getMonth());
  const curSpend = Object.values(currentTotals).reduce((a, b) => a + b, 0);
  const prevSpend = Object.values(previousTotals).reduce((a, b) => a + b, 0);
  const change = prevSpend ? Math.round(((curSpend - prevSpend) / prevSpend) * 100) : null;

  const sixMonths = useMemo(() => {
    const labels = [];
    const inc = [];
    const sp = [];
    for (let i = 5; i >= 0; i--) {
      const s = new Date(t.getFullYear(), t.getMonth() - i, 1);
      const e = new Date(s.getFullYear(), s.getMonth() + 1, 0);
      labels.push(`${MON[s.getMonth()]} ${String(s.getFullYear()).slice(2)}`);
      inc.push(monthIncome(profile, entries, s.getFullYear(), s.getMonth()));
      sp.push(spendOf(within(entries, s, e)));
    }
    return { labels, inc, sp };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, entries]);

  const daily = useMemo(() => {
    const s = new Date(cur.getFullYear(), cur.getMonth(), 1);
    const e = new Date(cur.getFullYear(), cur.getMonth() + 1, 0);
    const labels = [];
    const vals = [];
    let hi = -1;
    for (let d = new Date(s), i = 0; d <= e; d = addDays(d, 1), i++) {
      labels.push(String(d.getDate()));
      vals.push(spendOf(within(entries, d, d)));
      if (iso(d) === iso(t)) hi = i;
    }
    return { labels, vals, hi };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, back]);

  const salary = monthIncome(profile, entries, t.getFullYear(), t.getMonth());
  const daysLeft = daysLeftInMonth();
  const safeDaily = daysLeft > 0 ? (salary - summary.totalSpent) / daysLeft : 0;

  return (
    <div>
      <p className="page-title">Charts</p>
      <p className="page-subtitle">Compare any month with the one before it, and see how your spending moves.</p>

      <div className="section-stack">
        <div className="card">
          <div className="bottom-card-head" style={{ marginBottom: 0, flexWrap: 'wrap', gap: 8 }}>
            <div className="sp-chip-row">
              <button type="button" className="quick-log-btn" aria-label="Earlier month" onClick={() => setBack((b) => b + 1)}>‹</button>
              <span className="bottom-card-title" style={{ minWidth: 150, textAlign: 'center' }}>
                {MONTH_NAMES[cur.getMonth()]} {cur.getFullYear()} vs {MONTH_NAMES[prev.getMonth()]}
              </span>
              <button type="button" className="quick-log-btn" aria-label="Later month" disabled={back === 0} onClick={() => setBack((b) => Math.max(0, b - 1))}>›</button>
            </div>
            <span className="sp-muted">
              Spent {Math.round(curSpend).toLocaleString('en-IN')} vs {Math.round(prevSpend).toLocaleString('en-IN')}
              {change !== null && (
                <span style={{ color: change > 0 ? 'var(--danger)' : 'var(--success)' }}>
                  {' '}({change > 0 ? '↑' : '↓'} {Math.abs(change)}%)
                </span>
              )}
            </span>
          </div>
        </div>

        <div className="month-compare-grid">
          <MonthBarChart label={`${MONTH_NAMES[prev.getMonth()]} ${prev.getFullYear()}`} totalsByCategory={previousTotals} color="#7c88a3" />
          <MonthBarChart label={`${MONTH_NAMES[cur.getMonth()]} ${cur.getFullYear()}`} totalsByCategory={currentTotals} color="#6366f1" />
        </div>

        <TrendChart
          title={`Daily spending, ${MONTH_NAMES[cur.getMonth()]}`}
          labels={daily.labels}
          series={[{ label: 'Spent', data: daily.vals, color: '#6366f1' }]}
          highlight={back === 0 ? daily.hi : -1}
        />

        <TrendChart
          title="Last 6 months: income vs spending"
          labels={sixMonths.labels}
          series={[
            { label: 'Income', data: sixMonths.inc, color: '#34d399' },
            { label: 'Spending', data: sixMonths.sp, color: '#6366f1' }
          ]}
          height={150}
        />

        <div className="bottom-row">
          <SpendingChart totalsByCategory={summary.totalsByCategory} />
          <HeatmapCalendar expenses={expenses} safeDaily={safeDaily} />
        </div>
      </div>
    </div>
  );
}
