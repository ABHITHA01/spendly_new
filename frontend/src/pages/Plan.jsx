import React from 'react';
import SavingsGoal from '../components/SavingsGoal';
import WhatIfSlider from '../components/WhatIfSlider';
import MoneyPlan from '../components/MoneyPlan';
import { withMonthIncome } from '../utils/finance';

// Goals, budget, tax-saving and investment ideas.
export default function Plan({ profile, entries, summary, saveProfile, openEntry }) {
  return (
    <div>
      <p className="page-title">Plan &amp; invest</p>
      <p className="page-subtitle">Your savings goal, budget, tax-saving and safety net, based on what you've logged.</p>

      <div className="section-stack">
        <SavingsGoal profile={profile} entries={entries} saveProfile={saveProfile} />
        <div className="bottom-row">
          <WhatIfSlider profile={withMonthIncome(profile, entries)} totalSpent={summary.totalSpent} />
        </div>
        <MoneyPlan profile={profile} entries={entries} saveProfile={saveProfile} openEntry={openEntry} />
      </div>
    </div>
  );
}
