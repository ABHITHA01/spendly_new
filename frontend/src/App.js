import React, { useEffect, useState } from 'react';
import Splash from './components/Splash';
import Onboarding from './components/Onboarding';
import AuthScreen from './components/AuthScreen';
import Sidebar from './components/Sidebar';
import CursorGlow from './components/CursorGlow';
import ExpenseModal from './components/ExpenseModal';
import Home from './pages/Home';
import Insights from './pages/Insights';
import Overview from './pages/Overview';
import Settings from './pages/Settings';
import Charts from './pages/Charts';
import Plan from './pages/Plan';
import Categories from './pages/Categories';
import { useAppData } from './utils/useAppData';

// Each page has its own address (#/charts, #/plan…) so refresh and Back keep you where you were.
const PAGES = ['home', 'charts', 'insights', 'plan', 'overview', 'categories', 'settings'];
const pageFromHash = () => {
  const p = window.location.hash.replace(/^#\/?/, '');
  return PAGES.includes(p) ? p : 'home';
};

export default function App() {
  const [showSplash, setShowSplash] = useState(true);
  const [view, setViewState] = useState(pageFromHash);
  const setView = (v) => {
    window.location.hash = `/${v}`;
    setViewState(v);
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    const onHash = () => setViewState(pageFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  // The add/edit popup, shared by every page: { category?, initial? }
  const [entryModal, setEntryModal] = useState(null);
  const {
    token,
    email,
    profile,
    entries,
    expenses,
    summary,
    loading,
    error,
    login,
    signOut,
    saveProfile,
    addCategory,
    removeCategory,
    addExpense,
    updateExpense,
    deleteExpense,
    deletedExpense,
    undoDelete,
    lastAdded,
    undoAdd,
    addRecurring,
    removeRecurring,
    skipRecurring
  } = useAppData();

  // Once signed in, leave the #/login address and land on Home
  useEffect(() => {
    if (token && window.location.hash === '#/login') {
      window.history.replaceState(null, '', '#/home');
      setViewState('home');
    }
  }, [token]);

  const theme = profile?.theme || 'dark';

  useEffect(() => {
    document.body.setAttribute('data-theme', theme);
  }, [theme]);

  const handleToggleTheme = () => {
    saveProfile({ theme: theme === 'dark' ? 'light' : 'dark' });
  };

  const openEntry = (opts) => setEntryModal(opts || {});

  // Save from the popup: edit, plain add, or add + make it repeat monthly
  const saveEntry = async (payload, { repeat, id }) => {
    if (id) {
      await updateExpense(id, payload);
      return;
    }
    if (repeat) {
      const recurId = await addRecurring({
        type: payload.type,
        category: payload.category,
        amount: payload.amount,
        note: payload.note,
        mode: payload.mode,
        day: new Date(payload.date).getDate()
      });
      await addExpense({ ...payload, recurId });
      return;
    }
    await addExpense(payload);
  };

  if (showSplash) {
    return <Splash onFinish={() => setShowSplash(false)} />;
  }

  if (!token) {
    return <AuthScreen onSubmit={login} />;
  }

  if (loading) {
    return (
      <div className="onboarding-screen">
        <p style={{ color: 'var(--text-muted, #7c88a3)', fontSize: 11 }}>Loading Spendly…</p>
      </div>
    );
  }

  if (error && !profile) {
    return (
      <div className="onboarding-screen">
        <div className="onboarding-card">
          <h1>Couldn't connect</h1>
          <p>{error}</p>
          <button type="button" className="btn btn-secondary" onClick={signOut}>
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  if (!profile?.onboarded) {
    return <Onboarding onComplete={saveProfile} />;
  }

  return (
    <div className="app-shell">
      <CursorGlow />
      <Sidebar view={view} setView={setView} profileName={profile?.name} />
      <div className="main-area">
        {view === 'home' && (
          <Home
            profile={profile}
            entries={entries}
            expenses={expenses}
            summary={summary}
            addExpense={addExpense}
            deleteExpense={deleteExpense}
            addCategory={addCategory}
            deletedExpense={deletedExpense}
            undoDelete={undoDelete}
            openEntry={openEntry}
            lastAdded={lastAdded}
            undoAdd={undoAdd}
            skipRecurring={skipRecurring}
            theme={theme}
            onToggleTheme={handleToggleTheme}
          />
        )}
        {view === 'charts' && (
          <Charts profile={profile} entries={entries} expenses={expenses} summary={summary} />
        )}
        {view === 'insights' && (
          <Insights profile={profile} summary={summary} expenses={expenses} entries={entries} />
        )}
        {view === 'plan' && (
          <Plan profile={profile} entries={entries} summary={summary} saveProfile={saveProfile} openEntry={openEntry} />
        )}
        {view === 'overview' && (
          <Overview
            profile={profile}
            entries={entries}
            expenses={expenses}
            deleteExpense={deleteExpense}
            deletedExpense={deletedExpense}
            undoDelete={undoDelete}
            openEntry={openEntry}
          />
        )}
        {view === 'categories' && (
          <Categories profile={profile} saveProfile={saveProfile} addCategory={addCategory} removeCategory={removeCategory} />
        )}
        {(view === 'settings' || view === 'theme') && (
          <Settings
            profile={profile}
            saveProfile={saveProfile}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            email={email}
            onSignOut={signOut}
            removeRecurring={removeRecurring}
          />
        )}
      </div>

      {entryModal && (
        <ExpenseModal
          category={entryModal.category}
          initial={entryModal.initial}
          profile={profile}
          onClose={() => setEntryModal(null)}
          onSubmit={saveEntry}
          onDelete={deleteExpense}
        />
      )}
    </div>
  );
}
