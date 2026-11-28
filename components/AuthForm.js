'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';

export default function AuthForm({ mode }) {
  const isLogin = mode === 'login';
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);

    const values = new FormData(event.currentTarget);

    try {
      if (!isLogin) {
        const response = await fetch('/api/signup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            displayName: values.get('displayName'),
            email: values.get('email'),
            password: values.get('password'),
            confirmPassword: values.get('confirmPassword'),
          }),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Could not create your account.');
      }

      const result = await signIn('credentials', {
        redirect: false,
        email: values.get('email'),
        password: values.get('password'),
      });
      if (result?.error) throw new Error('Invalid email or password.');

      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <section className="brand-panel">
          <Link className="brand" href="/">
            <span className="brand-mark">TC</span>
            <span className="brand-name">Techskool <span>Chat</span></span>
          </Link>
          <div>
            <h2>
              {isLogin ? (
                <>Where good conversations <em>begin.</em></>
              ) : (
                <>Join the conversation <em>today.</em></>
              )}
            </h2>
            <p>
              {isLogin
                ? 'Sign in to connect with your team, share ideas and keep everything in one place.'
                : 'Create your account to chat with everyone in the general room and message teammates privately.'}
            </p>
            <ul className="feature-list">
              <li><span>✦</span> One shared room for the whole team</li>
              <li><span>✦</span> Private direct messages</li>
              <li><span>✦</span> Admin oversight built in</li>
            </ul>
          </div>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--gold-light)' }}>
            Built for the Techskool community.
          </p>
        </section>

        <main className="auth-card">
          <h1>{isLogin ? 'Welcome back' : 'Create your account'}</h1>
          <p>{isLogin ? 'Sign in to continue to Techskool Chat.' : 'It only takes a moment.'}</p>
          <form onSubmit={handleSubmit} noValidate>
            {!isLogin && (
              <div className="field">
                <label htmlFor="displayName">Display name</label>
                <input id="displayName" name="displayName" type="text" placeholder="How should we call you?" autoComplete="name" required />
              </div>
            )}
            <div className="field">
              <label htmlFor="email">Email address</label>
              <input id="email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder={isLogin ? 'Your password' : 'At least 8 characters'}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                required
              />
            </div>
            {!isLogin && (
              <div className="field">
                <label htmlFor="confirmPassword">Confirm password</label>
                <input id="confirmPassword" name="confirmPassword" type="password" placeholder="Repeat your password" autoComplete="new-password" required />
              </div>
            )}
            <p className="form-error" role="alert">{error}</p>
            <button type="submit" className="btn btn-gold" disabled={busy}>
              {busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}
            </button>
          </form>
          <p className="auth-switch">
            {isLogin ? (
              <>Don't have an account? <Link href="/signup">Create one</Link></>
            ) : (
              <>Already have an account? <Link href="/login">Sign in</Link></>
            )}
          </p>
        </main>
      </div>
    </div>
  );
}
