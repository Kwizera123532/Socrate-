import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { fetchJsonSafe } from '../lib/safeFetch';

interface ForgotPasswordPanelProps {
  role: 'creator' | 'artist';
  defaultEmail?: string;
  onSuccessLoginHint?: (email: string) => void;
  onClose: () => void;
}

export function ForgotPasswordPanel({
  role,
  defaultEmail = '',
  onSuccessLoginHint,
  onClose,
}: ForgotPasswordPanelProps) {
  const [step, setStep] = useState<'request' | 'verify' | 'done'>('request');
  const [email, setEmail] = useState(defaultEmail);
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    if (!email.trim()) {
      setError('Enter your registered email address.');
      return;
    }
    setLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<{ message?: string; error?: string }>(
        '/api/auth/forgot-password',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), role }),
        },
      );
      if (!res.ok) {
        throw new Error(data.error || 'Could not send reset code.');
      }
      setInfoMessage(
        data.message ||
          `If a matching ${role === 'creator' ? 'Creator' : 'Artist'} account exists for this email, your 6-digit code was sent. Check Inbox and Spam/Junk from no-reply@vybznetwork.com.`,
      );
      setStep('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reset code right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!code.trim() || code.trim().length !== 6) {
      setError('Enter the 6-digit code sent to your email.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<{ message?: string; error?: string }>(
        '/api/auth/reset-password',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: email.trim(),
            role,
            code: code.trim(),
            newPassword,
            confirmPassword,
          }),
        },
      );
      if (!res.ok) {
        throw new Error(data.error || 'Could not verify code or update password.');
      }
      setStep('done');
      onSuccessLoginHint?.(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-black/15 bg-white p-6 sm:p-10 space-y-5 max-w-xl">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#D91B47]">
          <KeyRound className="w-4 h-4" aria-hidden="true" />
          <span>Official Password Recovery</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 text-xs font-semibold text-black/65 hover:text-black"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Back to Sign In</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-[#FE2C55]/40 bg-red-50 px-4 py-3 text-xs text-red-900"
        >
          {error}
        </div>
      )}

      {infoMessage && step !== 'done' && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"
        >
          {infoMessage}
        </div>
      )}

      {step === 'request' && (
        <form onSubmit={handleRequestCode} className="space-y-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#111215]">
              Reset Your {role === 'creator' ? 'Creator' : 'Artist'} Password
            </h2>
            <p className="mt-1 text-xs text-black/65 leading-relaxed">
              Enter your account email. We will send an official 6-digit verification code directly to
              your inbox so you can choose a new password.
            </p>
          </div>
          <div>
            <label htmlFor="resetEmailReq" className="block text-xs font-semibold mb-1.5">
              Registered Email Address *
            </label>
            <div className="relative">
              <Mail
                className="w-4 h-4 text-black/40 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                id="resetEmailReq"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-black/15 pl-10 pr-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-black px-6 py-3 text-sm font-bold text-[#25F4EE] hover:bg-neutral-900 disabled:opacity-60 transition-colors"
          >
            {loading ? 'Sending Official Code...' : 'Send 6-Digit Reset Code'}
          </button>
        </form>
      )}

      {step === 'verify' && (
        <form onSubmit={handleCompleteReset} className="space-y-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#111215]">
              Enter Email Code &amp; New Password
            </h2>
            <p className="mt-1 text-xs text-black/65">
              Resetting password for <strong>{email}</strong>
            </p>
          </div>

          <div>
            <label htmlFor="resetOtp" className="block text-xs font-semibold mb-1.5">
              6-Digit Code from Email *
            </label>
            <input
              id="resetOtp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm font-mono tracking-widest focus:border-black focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="resetNewPw" className="block text-xs font-semibold mb-1.5">
                New Password (min 6 chars) *
              </label>
              <input
                id="resetNewPw"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="resetConfirmPw" className="block text-xs font-semibold mb-1.5">
                Confirm New Password *
              </label>
              <input
                id="resetConfirmPw"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-lg bg-[#D91B47] px-5 py-3 text-sm font-bold text-white hover:bg-[#FE2C55] disabled:opacity-60 transition-colors"
            >
              {loading ? 'Updating Password...' : 'Save New Password'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStep('request');
                setError(null);
              }}
              className="rounded-lg border border-black/15 px-4 py-3 text-xs font-semibold text-black/75 hover:text-black"
            >
              Resend
            </button>
          </div>
        </form>
      )}

      {step === 'done' && (
        <div className="space-y-4 py-2">
          <div className="flex items-center gap-2 text-emerald-700">
            <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-[#111215]">Password Updated</h2>
          </div>
          <p className="text-sm text-black/75">
            Your new password is saved permanently. Sign in now using your email and new password.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-lg bg-black px-6 py-3 text-sm font-bold text-[#25F4EE] hover:bg-neutral-900 transition-colors"
          >
            Continue to Sign In
          </button>
        </div>
      )}
    </div>
  );
}
