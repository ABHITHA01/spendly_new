import React, { useState } from 'react';
import PinDialog from './PinDialog';
import { MAX_ACCOUNTS } from '../utils/api';

const initialOf = (a) => (a.name || a.email || '?').charAt(0).toUpperCase();
const nameOf = (a) => a.name || a.email.split('@')[0];

// Shown when no account is open but some are saved on this device: pick one, then type its PIN.
export default function AccountPicker({ accounts, onUnlock, onUsePassword, onAddAccount, onForget }) {
  const [picked, setPicked] = useState(null);

  return (
    <div className="sp-auth">
      <section className="sp-auth-brand">
        <div className="splash-orb" />
        <h1 className="splash-title">Spendly</h1>
        <p className="splash-tagline">Every rupee, understood.</p>
      </section>

      <section className="sp-auth-form">
        <div className="onboarding-card">
          {picked ? (
            <PinDialog
              asScreen
              title={`Hi ${nameOf(picked)}`}
              subtitle="Enter your 4-digit PIN"
              avatar={initialOf(picked)}
              onSubmit={async (pin) => {
                try {
                  await onUnlock(picked.email, pin);
                } catch (err) {
                  if (err.needsPassword) onUsePassword(picked.email);
                  throw err;
                }
              }}
              onUsePassword={() => onUsePassword(picked.email)}
              onCancel={() => setPicked(null)}
            />
          ) : (
            <>
              <h1>Who's using Spendly?</h1>
              <p>Pick your account. You'll need its PIN.</p>
              <div className="sp-acct-list">
                {accounts.map((a) => (
                  <div className="sp-acct-row sp-acct-pick" key={a.email}>
                    <button
                      type="button"
                      className="sp-acct-item"
                      onClick={() => (a.hasPin && a.switchKey ? setPicked(a) : onUsePassword(a.email))}
                    >
                      <span className="sidebar-avatar">{initialOf(a)}</span>
                      <span className="sp-acct-text">
                        <b>{nameOf(a)}</b>
                        <small>{a.hasPin && a.switchKey ? a.email : `${a.email} · password needed`}</small>
                      </span>
                      <span aria-hidden="true">🔒</span>
                    </button>
                    <button
                      type="button"
                      className="sp-acct-remove"
                      title="Remove from this device"
                      aria-label={`Remove ${a.email} from this device`}
                      onClick={() => onForget(a.email)}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onAddAccount}
                disabled={accounts.length >= MAX_ACCOUNTS}
              >
                + Use another account
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
