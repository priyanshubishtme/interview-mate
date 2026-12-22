import React, { useState } from 'react';
import { unlock, currentAccount } from '../lib/account';
export default function Account({ onChange }) {
  const [create, setCreate] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const email = currentAccount();
  return (
    <section className="qt-panel p-5 space-y-4">
      <h2 className="qt-h2 break-all">{email || 'Local sign in'}</h2>
      {email ? (
        <button className="qt-btn-secondary" onClick={() => window.location.reload()}>
          Sign out
        </button>
      ) : (
        <>
          <p className="qt-caption">
            Use one browser on a trusted device. Each account has separate reports, recordings and
            drafts. Guest history stays in Guest. Local files are unencrypted. Refresh signs you
            out. No password reset.
          </p>
          <form
            className="grid gap-4 items-end sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              setBusy(true);
              try {
                await unlock(data.get('email'), data.get('password'), create);
                onChange();
              } catch (err) {
                setError(err.message);
                setBusy(false);
              }
            }}
          >
            <label>
              Email
              <input
                className="qt-input mt-2"
                type="email"
                autoComplete="username"
                name="email"
                required
              />
            </label>
            <label>
              Password
              <input
                className="qt-input mt-2"
                type="password"
                name="password"
                placeholder="12 or more characters"
                minLength={12}
                autoComplete={create ? 'new-password' : 'current-password'}
                required
              />
            </label>
            <button className="qt-btn-primary" disabled={busy}>
              {busy ? 'Opening…' : create ? 'Create account' : 'Sign in'}
            </button>
          </form>
          <button
            className="text-[#CBA6E8]"
            disabled={busy}
            onClick={() => {
              setCreate(!create);
              setError('');
            }}
          >
            {create ? 'Back to sign in' : 'Sign up on this browser'}
          </button>
          <p role="alert">{error}</p>
        </>
      )}
    </section>
  );
}
