import React, { useMemo } from 'react';
import SmartInsights from '../components/SmartInsights';
import MonthComparisonInsights from '../components/MonthComparisonInsights';
import { withMonthIncome } from '../utils/finance';

// What your spending is telling you, in words. The charts live on the Charts page.
export default function Insights({ profile, expenses, entries, summary }) {
  const { currentTotals, previousTotals } = useMemo(() => {
    const today = new Date();
    const curYear = today.getFullYear();
    const curMonth = today.getMonth();
    const prevDate = new Date(curYear, curMonth - 1, 1);
    const current = {};
    const previous = {};
    (expenses || []).forEach((e) => {
      const d = new Date(e.date);
      if (d.getFullYear() === curYear && d.getMonth() === curMonth) {
        current[e.category] = (current[e.category] || 0) + Number(e.amount || 0);
      } else if (d.getFullYear() === prevDate.getFullYear() && d.getMonth() === prevDate.getMonth()) {
        previous[e.category] = (previous[e.category] || 0) + Number(e.amount || 0);
      }
    });
    return { currentTotals: current, previousTotals: previous };
  }, [expenses]);

  return (
    <div>
      <p className="page-title">Insights</p>
      <p className="page-subtitle">Patterns in your spending, and how this month compares to last.</p>

      <div className="section-stack">
        <SmartInsights
          profile={withMonthIncome(profile, entries)}
          baseProfile={profile}
          entries={entries}
          totalsByCategory={summary.totalsByCategory}
          totalSpent={summary.totalSpent}
        />
        <MonthComparisonInsights currentTotals={currentTotals} previousTotals={previousTotals} />
      </div>
    </div>
  );
}
