import React, { useEffect, useState } from 'react';
import Splash from './components/Splash';
import Onboarding from './components/Onboarding';
import AuthScreen from './components/AuthScreen';
import AccountPicker from './components/AccountPicker';
import PinDialog from './components/PinDialog';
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
  // Login page on top of the app, to add one more account: false or { email? }
  const [addingAccount, setAddingAccount] = useState(false);
  // Login page instead of the "Who's using Spendly?" picker: null or { email? }
  const [authFor, setAuthFor] = useState(null);
  // Account we're switching to (asks its PIN)
  const [pinFor, setPinFor] = useState(null);
  // Setting/changing this account's PIN: null or { change?: true, then?: fn, reason? }
  const [pinSetup, setPinSetup] = useState(null);

  // Before leaving this account, make sure it has a PIN so you can come back to it
  const withPin = (action, reason) => {
    if (hasPin) action();
    else setPinSetup({ then: action, reason });
  };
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
    signOutAll,
    accounts,
    switchAccount,
    lockAccount,
    forgetAccount,
    hasPin,
    setPin,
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
    if (accounts.length && !authFor) {
      return (
        <AccountPicker
          accounts={accounts}
          onUnlock={switchAccount}
          onUsePassword={(mail) => setAuthFor({ email: mail })}
          onAddAccount={() => setAuthFor({})}
          onForget={forgetAccount}
        />
      );
    }
    return (
      <AuthScreen
        key={authFor?.email || 'new'}
        initialEmail={authFor?.email}
        onSubmit={async (mail, password, isNew) => {
          await login(mail, password, isNew);
          setAuthFor(null);
        }}
        onCancel={accounts.length ? () => setAuthFor(null) : undefined}
      />
    );
  }

  if (addingAccount) {
    return (
      <AuthScreen
        key={addingAccount.email || 'add'}
        initialEmail={addingAccount.email}
        onSubmit={async (mail, password, isNew) => {
          await login(mail, password, isNew);
          setAddingAccount(false);
        }}
        onCancel={() => {
          setAddingAccount(false);
          window.history.replaceState(null, '', `#/${view}`);
        }}
      />
    );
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
      <Sidebar
        view={view}
        setView={setView}
        profileName={profile?.name}
        email={email}
        accounts={accounts}
        onSwitchAccount={(mail) =>
          withPin(() => setPinFor(accounts.find((a) => a.email === mail)), 'so you can switch back to it')
        }
        onAddAccount={() => withPin(() => setAddingAccount({}), 'so you can switch back to it')}
        onLock={() => withPin(() => lockAccount(), 'so you can open it again')}
      />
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
            onSignOutAll={signOutAll}
            removeRecurring={removeRecurring}
            accounts={accounts}
            onSwitchAccount={(mail) =>
              withPin(() => setPinFor(accounts.find((a) => a.email === mail)), 'so you can switch back to it')
            }
            onAddAccount={() => withPin(() => setAddingAccount({}), 'so you can switch back to it')}
            onForgetAccount={forgetAccount}
            hasPin={hasPin}
            onChangePin={() => setPinSetup(hasPin ? { change: true } : {})}
          />
        )}
      </div>

      {pinFor && (
        <PinDialog
          title={`Switch to ${pinFor.name || pinFor.email.split('@')[0]}`}
          subtitle={`Enter the 4-digit PIN for ${pinFor.email}`}
          avatar={(pinFor.name || pinFor.email).charAt(0).toUpperCase()}
          onSubmit={async (pin) => {
            try {
              await switchAccount(pinFor.email, pin);
              setPinFor(null);
            } catch (err) {
              if (err.needsPassword) {
                setPinFor(null);
                setAddingAccount({ email: pinFor.email });
              }
              throw err;
            }
          }}
          onUsePassword={() => {
            setPinFor(null);
            setAddingAccount({ email: pinFor.email });
          }}
          onCancel={() => setPinFor(null)}
        />
      )}

      {(pinSetup || (!hasPin && accounts.length > 1)) && (
        <PinDialog
          mode="create"
          askPassword={!!pinSetup?.change}
          title={pinSetup?.change ? 'Change your PIN' : 'Set a 4-digit PIN'}
          subtitle={
            pinSetup?.change
              ? 'Enter your account password, then a new PIN.'
              : `More than one account uses this device. Choose a PIN for ${email}${
                  pinSetup?.reason ? ', ' + pinSetup.reason : ''
                }. You'll type it every time you switch to this account.`
          }
          onSubmit={async (pin, password) => {
            await setPin(pin, password);
            const then = pinSetup?.then;
            setPinSetup(null);
            if (then) then();
          }}
          onCancel={pinSetup ? () => setPinSetup(null) : undefined}
        />
      )}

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
