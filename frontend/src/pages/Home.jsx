import React from 'react';
import SummaryBanner from '../components/SummaryBanner';
import BurnRateCard from '../components/BurnRateCard';
import CategoryGrid from '../components/CategoryGrid';
import QuickLog from '../components/QuickLog';
import RecentActivity from '../components/RecentActivity';
import ReceiptScanner from '../components/ReceiptScanner';
import QuickEntry from '../components/QuickEntry';
import DueThisMonth from '../components/DueThisMonth';
import { withMonthIncome } from '../utils/finance';
import { formatINR } from '../utils/format';

// Home is for the day-to-day: where the month stands and logging new entries.
// Charts, insights and planning each have their own page in the sidebar.
export default function Home({
  profile,
  entries,
  expenses,
  summary,
  addExpense,
  deleteExpense,
  addCategory,
  deletedExpense,
  undoDelete,
  openEntry,
  lastAdded,
  undoAdd,
  skipRecurring
}) {
  const monthProfile = withMonthIncome(profile, entries);

  return (
    <div>
      <SummaryBanner profile={monthProfile} totalSpent={summary.totalSpent} />

      <div className="section-stack">
        <div className="tight-stack">
          <BurnRateCard profile={monthProfile} totalSpent={summary.totalSpent} />
          <DueThisMonth profile={profile} entries={entries} onAdd={addExpense} onSkip={skipRecurring} />

          <div className="quick-log-header">
  <div>
    <p className="section-title">Quick log</p>
    <QuickLog onLog={addExpense} />
    <QuickEntry
      profile={profile}
      onSave={(data) => addExpense(data, { undoable: true })}
      onNeedsCategory={(parsed) => openEntry({ initial: parsed })}
      onAddCategory={addCategory}
    />
  </div>

  <ReceiptScanner onAddExpense={addExpense} profile={profile} />
</div>

        <CategoryGrid
          profile={profile}
          totalsByCategory={summary.totalsByCategory}
          totalSpent={summary.totalSpent}
          onSelectCategory={(cat) => openEntry({ category: cat })}
          onAddCategory={addCategory}
        />

        <RecentActivity expenses={expenses} onDelete={deleteExpense} onEdit={(e) => openEntry({ initial: e })} />

{deletedExpense && (
  <div className="undo-toast">
    <span>Expense deleted.</span>

    <button type="button" onClick={undoDelete}>
      Undo
    </button>
  </div>
)}

{lastAdded && !deletedExpense && (
  <div className="undo-toast">
    <span>
      Saved {formatINR(lastAdded.amount)} · {lastAdded.category}
    </span>

    <button type="button" onClick={undoAdd}>
      Undo
    </button>
  </div>
)}
      </div>
      </div>
    </div>
  );
}
