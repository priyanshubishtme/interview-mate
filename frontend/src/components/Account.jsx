import React, { useState } from 'react';
import { unlock, currentAccount } from '../lib/account';
export default function Account({ onChange }) {
  const [create, setCreate] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const email = currentAccount();
  return (
    <section className="space-y-5">
      <h2 className="qt-h2 break-all">{email || (create ? 'Create your account' : 'Sign in')}</h2>
      {email ? (
        <button className="qt-btn-secondary" onClick={() => window.location.reload()}>
          Sign out
        </button>
      ) : (
        <>
          <p className="qt-caption">
            Reports and recordings stay in this browser. Refreshing signs you out. Guest sessions
            stay separate. Use a trusted device. Local files are unencrypted and passwords cannot be
            reset.
          </p>
          <form
            className="grid gap-5"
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
            {create ? 'Back to sign in' : 'Create a local account'}
          </button>
          <p role="alert">{error}</p>
        </>
      )}
    </section>
  );
}
