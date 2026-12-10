import React, { useEffect, useRef, useState } from 'react';
import { MAX_ACCOUNTS } from '../utils/api';

const NAV_ITEMS = [
  { key: 'home', label: 'Home', icon: '🏠' },
  { key: 'charts', label: 'Charts', icon: '📊' },
  { key: 'insights', label: 'Insights', icon: '💡' },
  { key: 'plan', label: 'Plan & Invest', icon: '🎯' },
  { key: 'overview', label: 'Overall View', icon: '🗂️' },
  { key: 'categories', label: 'Categories', icon: '🏷️' },
  { key: 'settings', label: 'Settings', icon: '⚙️' }
];

const initialOf = (s) => (s || '?').charAt(0).toUpperCase();

export default function Sidebar({ view, setView, profileName, email, accounts = [], onSwitchAccount, onAddAccount, onLock }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef(null);

  // Close the account menu on an outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const canAdd = accounts.length < MAX_ACCOUNTS;

  return (
    <aside className="sidebar">
      <p className="sidebar-brand">Spendly</p>
      <p className="sidebar-tagline">Spend smart. Live more.</p>

      <nav className="sidebar-nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            className={`sidebar-btn ${view === item.key ? 'active' : ''}`}
            onClick={() => setView(item.key)}
            type="button"
          >
            <span className="icon">{item.icon}</span>
            <span>{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar-spacer" />

      <div className="sp-acct-wrap" ref={wrapRef}>
        {menuOpen && (
          <div className="sp-acct-menu" role="menu">
            <p className="sp-acct-menu-title">Accounts on this device</p>
            {accounts.map((a) => {
              const current = a.email === email;
              return (
                <button
                  key={a.email}
                  type="button"
                  role="menuitem"
                  className={`sp-acct-item ${current ? 'current' : ''}`}
                  onClick={() => {
                    setMenuOpen(false);
                    if (!current) onSwitchAccount(a.email);
                  }}
                >
                  <span className="sidebar-avatar">{initialOf(a.name || a.email)}</span>
                  <span className="sp-acct-text">
                    <b>{a.name || a.email.split('@')[0]}</b>
                    <small>{a.email}</small>
                  </span>
                  {current ? <span className="sp-acct-tick">✓</span> : <span aria-hidden="true">🔒</span>}
                </button>
              );
            })}
            <div className="sp-acct-divider" />
            <button
              type="button"
              role="menuitem"
              className="sp-acct-item sp-acct-add"
              disabled={!canAdd}
              title={canAdd ? '' : `Up to ${MAX_ACCOUNTS} accounts per device`}
              onClick={() => {
                setMenuOpen(false);
                onAddAccount();
              }}
            >
              <span className="sidebar-avatar">+</span>
              <span className="sp-acct-text">
                <b>Add account</b>
                {!canAdd && <small>Max {MAX_ACCOUNTS} on one device</small>}
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="sp-acct-item"
              onClick={() => {
                setMenuOpen(false);
                onLock();
              }}
            >
              <span className="sidebar-avatar" style={{ background: 'transparent' }}>🔒</span>
              <span className="sp-acct-text">
                <b>Lock Spendly</b>
                <small>Hand the device to someone else</small>
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="sp-acct-item"
              onClick={() => {
                setMenuOpen(false);
                setView('settings');
              }}
            >
              <span className="sidebar-avatar" style={{ background: 'transparent' }}>⚙️</span>
              <span className="sp-acct-text">
                <b>Manage accounts</b>
              </span>
            </button>
          </div>
        )}

        <div
          className="sidebar-user"
          role="button"
          tabIndex={0}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((o) => !o)}
          onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setMenuOpen((o) => !o))}
        >
          <span className="sidebar-avatar">{initialOf(profileName)}</span>
          <span>{profileName || 'Account'}</span>
          {accounts.length > 1 && <span style={{ marginLeft: 'auto', fontSize: 8, opacity: 0.6 }}>⇅</span>}
        </div>
      </div>
    </aside>
  );
}
