import React, { useEffect, useState } from 'react';

const FEATURES = [
  ['💸', 'Log in seconds', 'Type "450 swiggy dinner" or scan a receipt.'],
  ['📅', 'Fresh every month', 'Your salary, budget and balance reset each month.'],
  ['📊', 'See the pattern', 'Monthly charts, insights and where to invest.']
];

// The login page: Spendly brand on the left, sign in / create account on the right.
// When adding a second account, onCancel takes you back to the account you were using.
export default function AuthScreen({ onSubmit, onCancel, initialEmail = '' }) {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const isNew = mode === 'register';

  // Give the login page its own address
  useEffect(() => {
    if (window.location.hash !== '#/login') window.history.replaceState(null, '', '#/login');
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(email.trim(), password, isNew);
    } catch (err) {
      setError(err.message || 'Something went wrong.');
      setSubmitting(false);
    }
  };

  return (
    <div className="sp-auth">
      <section className="sp-auth-brand">
        <div className="splash-orb" />
        <h1 className="splash-title">Spendly</h1>
        <p className="splash-tagline">Every rupee, understood.</p>
        <ul className="sp-auth-features">
          {FEATURES.map(([icon, title, text]) => (
            <li key={title}>
              <span className="category-icon-box">{icon}</span>
              <span>
                <b>{title}</b>
                <br />
                {text}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="sp-auth-form">
      <form className="onboarding-card" onSubmit={handleSubmit}>
        {onCancel && (
          <button type="button" className="sp-auth-back" onClick={onCancel}>
            ← Back
          </button>
        )}
        <h1>{isNew ? 'Create your Spendly account' : onCancel ? 'Add another account' : 'Welcome back'}</h1>
        <p>
          {isNew
            ? 'Your expenses stay private to your account.'
            : onCancel
              ? "Sign in to another account. You'll be able to switch between them from the sidebar."
              : 'Sign in to see your spending.'}
        </p>

        <div className="field">
          <label htmlFor="auth-email">Email</label>
          <input
            id="auth-email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="auth-password">Password</label>
          <input
            id="auth-password"
            type="password"
            autoComplete={isNew ? 'new-password' : 'current-password'}
            placeholder={isNew ? 'At least 8 characters' : 'Your password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && <p className="modal-error">{error}</p>}

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Please wait…' : isNew ? 'Create account' : 'Sign in'}
        </button>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setMode(isNew ? 'login' : 'register');
            setError('');
          }}
        >
          {isNew ? 'I already have an account' : 'New here? Create an account'}
        </button>
      </form>
      </section>
    </div>
  );
}
