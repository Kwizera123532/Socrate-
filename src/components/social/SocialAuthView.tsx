import React, { useState } from 'react';
import { ArrowLeft, Lock, Mail, MapPin, ShieldCheck, User } from 'lucide-react';
import { fetchJsonSafe } from '../../lib/safeFetch';
import type { SocialProfile, SocialUnreadCounts } from '../../types/social';

interface SocialAuthViewProps {
  onAuthenticated: (token: string, profile: SocialProfile, counts: SocialUnreadCounts) => void;
  onExitToWebsite: () => void;
}

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

export function SocialAuthView({ onAuthenticated, onExitToWebsite }: SocialAuthViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        const { res, data } = await fetchJsonSafe<{
          token?: string;
          profile?: SocialProfile;
          counts?: SocialUnreadCounts;
          error?: string;
        }>('/api/social/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: identifier.trim(), password }),
        });
        if (!res.ok || !data.token || !data.profile) {
          throw new Error(data.error || 'Could not sign in.');
        }
        onAuthenticated(
          data.token,
          data.profile,
          data.counts || { unreadNotifications: 0, pendingFriendRequests: 0, unreadMessages: 0 },
        );
      } else if (mode === 'register') {
        const { res, data } = await fetchJsonSafe<{
          token?: string;
          profile?: SocialProfile;
          counts?: SocialUnreadCounts;
          error?: string;
        }>('/api/social/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            displayName: displayName.trim(),
            username: username.trim().toLowerCase().replace(/^@/, ''),
            email: email.trim().toLowerCase(),
            location: location.trim(),
            password,
          }),
        });
        if (!res.ok || !data.token || !data.profile) {
          throw new Error(data.error || 'Could not create account.');
        }
        onAuthenticated(
          data.token,
          data.profile,
          data.counts || { unreadNotifications: 0, pendingFriendRequests: 0, unreadMessages: 0 },
        );
      } else if (mode === 'forgot') {
        const { res, data } = await fetchJsonSafe<{ message?: string; error?: string }>(
          '/api/social/auth/forgot-password',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email.trim().toLowerCase() }),
          },
        );
        if (!res.ok) throw new Error(data.error || 'Request failed.');
        setNotice(data.message || 'Reset request recorded.');
        setMode('reset');
      } else if (mode === 'reset') {
        const { res, data } = await fetchJsonSafe<{ message?: string; error?: string }>(
          '/api/social/auth/reset-password',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email: email.trim().toLowerCase(),
              code: resetCode.trim(),
              newPassword,
            }),
          },
        );
        if (!res.ok) throw new Error(data.error || 'Could not reset password.');
        setNotice(data.message || 'Password updated. You can sign in now.');
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] text-white flex flex-col">
      <header className="px-4 sm:px-6 h-16 border-b border-white/10 flex items-center justify-between">
        <button
          type="button"
          onClick={onExitToWebsite}
          className="inline-flex items-center gap-2 text-sm text-white/75 hover:text-white whitespace-nowrap shrink-0 min-h-[44px]"
        >
          <ArrowLeft className="w-4 h-4" />
          VYBZ Website
        </button>
        <img
          src="/assets/vybz-logo.png"
          alt="VYBZ NETWORK"
          className="h-9 w-auto object-contain select-none"
        />
        <span className="font-mono text-[11px] uppercase tracking-widest text-[#25F4EE] hidden sm:inline">
          Social
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#25F4EE]">
              WE MAKE MUSIC TRAVEL.
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              {mode === 'login' && 'Welcome back'}
              {mode === 'register' && 'Join VYBZ Social'}
              {mode === 'forgot' && 'Recover your account'}
              {mode === 'reset' && 'Set a new password'}
            </h1>
            <p className="text-sm text-white/65">
              {mode === 'login' && 'Sign in to connect with African artists, creators, groups, and live music opportunities.'}
              {mode === 'register' && 'Create your independent VYBZ NETWORK social profile in under a minute.'}
              {mode === 'forgot' && 'Enter your email address to request a 6-digit password reset code.'}
              {mode === 'reset' && 'Enter the 6-digit verification code and choose a new password.'}
            </p>
          </div>

          <div className="bg-[#0a0d0f] border border-white/12 rounded-2xl p-6 shadow-2xl">
            {(mode === 'login' || mode === 'register') && (
              <div className="grid grid-cols-2 gap-1 bg-black border border-white/10 rounded-xl p-1 mb-6">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
                    mode === 'login'
                      ? 'bg-[#25F4EE] text-black'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors ${
                    mode === 'register'
                      ? 'bg-[#25F4EE] text-black'
                      : 'text-white/70 hover:text-white'
                  }`}
                >
                  Create Account
                </button>
              </div>
            )}

            {error && (
              <div className="mb-4 rounded-xl border border-[#FE2C55]/45 bg-[#FE2C55]/10 px-4 py-3 text-sm text-[#ffb4c2]">
                {error}
              </div>
            )}
            {notice && (
              <div className="mb-4 rounded-xl border border-[#25F4EE]/45 bg-[#25F4EE]/10 px-4 py-3 text-sm text-[#aefcf9]">
                {notice}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'login' && (
                <>
                  <div>
                    <label className="block text-xs text-white/70 mb-1.5">Email or Username</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="you@example.com or @username"
                        className="w-full min-h-[44px] bg-black border border-white/15 focus:border-[#25F4EE] rounded-xl pl-10 pr-4 text-sm text-white outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-white/70 mb-1.5">Password</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        className="w-full min-h-[44px] bg-black border border-white/15 focus:border-[#25F4EE] rounded-xl pl-10 pr-4 text-sm text-white outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {mode === 'register' && (
                <>
                  <div>
                    <label className="block text-xs text-white/70 mb-1.5">Display Name</label>
                    <input
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your full or stage name"
                      className="w-full min-h-[44px] bg-black border border-white/15 focus:border-[#25F4EE] rounded-xl px-4 text-sm text-white outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-white/70 mb-1.5">Username</label>
                      <input
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="yourname"
                        className="w-full min-h-[44px] bg-black border border-white/15 focus:border-[#25F4EE] rounded-xl px-4 text-sm text-white outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-white/70 mb-1.5">City / Country</label>
                      <div className="relative">
                        <MapPin className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={location}
                          onChange={(e) => setLocation(e.target.value)}
                          placeholder="Bujumbura, BI"
                          className="w-full min-h-[44px] bg-black border border-white/15 focus:border-[#25F4EE] rounded-xl pl-9 pr-3 text-sm text-white outline-none"
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-white/70 mb-1.5">Email Address</label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full min-h-[44px] bg-black border border-white/15 focus:border-[#25F4EE] rounded-xl pl-10 pr-4 text-sm text-white outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-white/70 mb-1.5">Password (8+ characters)</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a strong password"
                        className="w-full min-h-[44px] bg-black border border-white/15 focus:border-[#25F4EE] rounded-xl pl-10 pr-4 text-sm text-white outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              {(mode === 'forgot' || mode === 'reset') && (
                <div>
                  <label className="block text-xs text-white/70 mb-1.5">Email Address</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full min-h-[44px] bg-black border border-white/15 focus:border-[#25F4EE] rounded-xl px-4 text-sm text-white outline-none"
                  />
                </div>
              )}

              {mode === 'reset' && (
                <>
                  <div>
                    <label className="block text-xs text-white/70 mb-1.5">6-Digit Code</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={resetCode}
                      onChange={(e) => setResetCode(e.target.value)}
                      placeholder="123456"
                      className="w-full min-h-[44px] bg-black border border-white/15 focus:border-[#25F4EE] rounded-xl px-4 text-sm font-mono tracking-widest text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-white/70 mb-1.5">New Password</label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="At least 8 characters"
                      className="w-full min-h-[44px] bg-black border border-white/15 focus:border-[#25F4EE] rounded-xl px-4 text-sm text-white outline-none"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[46px] rounded-xl bg-[#25F4EE] text-black font-bold text-sm hover:brightness-110 transition-all disabled:opacity-50"
              >
                {loading
                  ? 'Please wait...'
                  : mode === 'login'
                    ? 'Sign In to VYBZ'
                    : mode === 'register'
                      ? 'Create Account'
                      : mode === 'forgot'
                        ? 'Request Reset Code'
                        : 'Update Password'}
              </button>
            </form>

            <div className="mt-5 pt-4 border-t border-white/10 flex items-center justify-between text-xs text-white/60">
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="hover:text-[#25F4EE] transition-colors"
                >
                  Forgot password?
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="hover:text-[#25F4EE] transition-colors"
                >
                  Back to Sign In
                </button>
              )}
              <span className="inline-flex items-center gap-1.5 text-white/45">
                <ShieldCheck className="w-3.5 h-3.5 text-[#25F4EE]" />
                Server-secured
              </span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
