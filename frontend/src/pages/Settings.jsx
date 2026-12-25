import React, { useState } from 'react';
import { categoryEmoji, formatINR } from '../utils/format';
import { ordinal } from '../utils/finance';
import { MAX_ACCOUNTS } from '../utils/api';

export default function Settings({
  profile,
  saveProfile,
  theme,
  onToggleTheme,
  email,
  onSignOut,
  onSignOutAll,
  removeRecurring,
  accounts = [],
  onSwitchAccount,
  onAddAccount,
  onForgetAccount,
  hasPin,
  onChangePin
}) {

  const [name, setName] = useState(profile?.name || '');
  const [salary, setSalary] = useState(profile?.salary || '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Name is required.');
      return;
    }
    const salaryNum = parseFloat(salary);
    if (isNaN(salaryNum) || salaryNum <= 0) {
      setError('Salary must be a number greater than 0.');
      return;
    }
    setError('');
    try {
      await saveProfile({ name: name.trim(), salary: salaryNum });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err.message || 'Could not save.');
    }
  };

  return (
    <div>
      <p className="page-title">Settings</p>
      <p className="page-subtitle">Update your details and preferences.</p>

      <div className="section-stack">
        <form className="card" onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p className="section-title">Profile</p>
          <div className="field">
            <label htmlFor="set-name">Name</label>
            <input id="set-name" type="text" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="set-salary">Monthly salary (₹) · a change applies from this month on; earlier months keep their old salary</label>
            <input
              id="set-salary"
              type="number"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
            />
          </div>
          {error && <p className="modal-error">{error}</p>}
          <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-start' }}>
            {saved ? 'Saved ✓' : 'Save changes'}
          </button>
        </form>

        <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <p className="section-title" style={{ marginBottom: 2 }}>Appearance</p>
            <p style={{ fontSize: 10.5, color: 'var(--card-muted)' }}>
              Currently: {theme === 'dark' ? 'Dark mode' : 'Light mode'}
            </p>
          </div>
          <button className="theme-toggle" onClick={onToggleTheme} type="button" aria-label="Toggle dark/light mode">
            <span className="theme-toggle-knob" />
          </button>
        </div>

        <div className="card">
          <p className="section-title">Repeating every month</p>
          {(profile?.recurring || []).length === 0 ? (
            <p style={{ fontSize: 10.5, color: 'var(--card-muted)', margin: 0 }}>
              Nothing yet. Tick "Repeats every month" when adding rent, a SIP, salary or a bill, and it will show up as due on Home each month.
            </p>
          ) : (
            profile.recurring.map((r) => (
              <div className="activity-row" key={r.id}>
                <span>{categoryEmoji(r.category)}</span>
                <span className="activity-cat">{r.category}</span>
                <span className="activity-note">
                  {r.note ? `${r.note} · ` : ''}on the {ordinal(r.day)} · {r.mode}
                </span>
                <span className="activity-amount" style={{ color: r.type === 'income' ? 'var(--success)' : undefined }}>
                  {r.type === 'income' ? '+' : ''}
                  {formatINR(r.amount)}
                </span>
                <button type="button" className="btn-danger" onClick={() => removeRecurring(r.id)} aria-label={`Stop repeating ${r.category}`}>
                  ✕
                </button>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <p className="section-title" style={{ marginBottom: 2 }}>Accounts on this device</p>
          <p style={{ fontSize: 10.5, color: 'var(--card-muted)', margin: 0 }}>
            Signed in as {email || '…'}. Keep up to {MAX_ACCOUNTS} accounts here (yours, family, business). Each has its
            own password and its own 4-digit PIN, which is asked every time someone switches to it. Data never mixes.
          </p>
          <div className="sp-acct-list">
            {accounts.map((a) => {
              const current = a.email === email;
              return (
                <div className="sp-acct-row" key={a.email}>
                  <span className="sidebar-avatar">{(a.name || a.email).charAt(0).toUpperCase()}</span>
                  <span className="sp-acct-text">
                    <b>{a.name || a.email.split('@')[0]}</b>
                    <small>{a.email}</small>
                  </span>
                  {current ? (
                    <span className="sp-acct-badge">Using now</span>
                  ) : (
                    <>
                      <button type="button" className="btn btn-secondary" onClick={() => onSwitchAccount(a.email)}>
                        🔒 Switch
                      </button>
                      <button
                        type="button"
                        className="sp-acct-remove"
                        title="Remove from this device"
                        aria-label={`Remove ${a.email} from this device`}
                        onClick={() => onForgetAccount(a.email)}
                      >
                        ✕
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary" onClick={onAddAccount} disabled={accounts.length >= MAX_ACCOUNTS}>
              + Add another account
            </button>
            <button type="button" className="btn btn-secondary" onClick={onChangePin}>
              {hasPin ? 'Change PIN' : 'Set a PIN'}
            </button>
            <button type="button" className="btn btn-secondary" onClick={onSignOut}>
              Sign out of this account
            </button>
            {accounts.length > 1 && (
              <button type="button" className="btn btn-secondary" onClick={onSignOutAll}>
                Sign out of all
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
