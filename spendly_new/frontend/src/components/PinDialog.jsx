import React, { useEffect, useRef, useState } from 'react';

// A 4-digit PIN box with dots. Typing the 4th digit submits.
function PinInput({ value, onChange, onComplete, autoFocus, label }) {
  const ref = useRef(null);
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  return (
    <div className="sp-pin" onClick={() => ref.current?.focus()}>
      <input
        ref={ref}
        className="sp-pin-input"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={4}
        aria-label={label}
        value={value}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, '').slice(0, 4);
          onChange(v);
          if (v.length === 4) onComplete?.(v);
        }}
      />
      {[0, 1, 2, 3].map((i) => (
        <span key={i} className={`sp-pin-dot ${i < value.length ? 'filled' : ''} ${i === value.length ? 'next' : ''}`} />
      ))}
    </div>
  );
}

/*
  mode "enter":  ask for an existing PIN (switching accounts)
  mode "create": choose a new PIN and type it again
  askPassword:   also ask for the account password (changing a PIN)
*/
export default function PinDialog({
  mode = 'enter',
  title,
  subtitle,
  avatar,
  askPassword = false,
  onSubmit,
  onCancel,
  onUsePassword,
  asScreen = false
}) {
  const [pin, setPin] = useState('');
  const [first, setFirst] = useState(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const confirming = mode === 'create' && first !== null;

  const submit = async (value) => {
    if (busy) return;
    if (mode === 'create' && !confirming) {
      setFirst(value);
      setPin('');
      setError('');
      return;
    }
    if (confirming && value !== first) {
      setError("PINs didn't match. Choose your PIN again.");
      setFirst(null);
      setPin('');
      return;
    }
    if (askPassword && !password) {
      setError('Enter your account password too.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onSubmit(value, password);
    } catch (err) {
      setError(err.message || 'Something went wrong.');
      setPin('');
      if (mode === 'create') setFirst(null);
      setBusy(false);
    }
  };

  const body = (
    <div className={asScreen ? 'sp-pin-panel' : 'modal-card sp-pin-card'} onClick={(e) => e.stopPropagation()}>
      {avatar && <span className="sidebar-avatar sp-pin-avatar">{avatar}</span>}
      <h2 className="sp-pin-title">{confirming ? 'Type the PIN again' : title}</h2>
      {subtitle && !confirming && <p className="sp-pin-sub">{subtitle}</p>}

      {askPassword && (
        <div className="field" style={{ width: '100%' }}>
          <label htmlFor="pin-password">Account password</label>
          <input
            id="pin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
      )}

      <PinInput
        key={confirming ? 'confirm' : 'first'}
        value={pin}
        onChange={(v) => {
          setPin(v);
          setError('');
        }}
        onComplete={submit}
        autoFocus={!askPassword || confirming}
        label={confirming ? 'Confirm PIN' : mode === 'create' ? 'New 4-digit PIN' : '4-digit PIN'}
      />

      <p className="sp-pin-msg" aria-live="polite">
        {busy ? 'Checking…' : error}
      </p>

      <div className="sp-pin-actions">
        {onUsePassword && (
          <button type="button" className="sp-auth-back" onClick={onUsePassword}>
            Forgot PIN? Use password
          </button>
        )}
        {onCancel && (
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );

  if (asScreen) return body;
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      {body}
    </div>
  );
}
