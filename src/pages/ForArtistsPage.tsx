import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  LogOut,
  Plus,
  RefreshCw,
  XCircle,
} from 'lucide-react';
import { AFRICAN_COUNTRIES, DEFAULT_SITE_CONFIG } from '../content/platformContent';
import { ArtistDashboardData, SiteContentConfig } from '../types/platform';
import { EditorialImage } from '../components/EditorialImage';

interface ForArtistsPageProps {
  token: string | null;
  onAuthToken: (token: string | null) => void;
  siteConfig?: SiteContentConfig;
}

const LINK_PLATFORMS = ['TikTok', 'YouTube', 'Instagram', 'Spotify', 'Audiomack', 'Boomplay', 'Apple Music', 'Other Link'];

const INITIAL_REG = {
  email: '',
  password: '',
  artistName: '',
  stageName: '',
  country: '',
  phoneOrWhatsapp: '',
  socialLinks: '',
};

export function ForArtistsPage({ token, onAuthToken, siteConfig }: ForArtistsPageProps) {
  const pageCopy = siteConfig?.pages?.artists ?? DEFAULT_SITE_CONFIG.pages.artists;
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [regForm, setRegForm] = useState(INITIAL_REG);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<ArtistDashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [liveTickSec, setLiveTickSec] = useState(0);

  const [linkForm, setLinkForm] = useState({
    songTitle: '',
    contentLink: '',
    platform: 'TikTok',
    objective: 'Dance challenge & creator push',
    notes: '',
  });
  const [submittingLink, setSubmittingLink] = useState(false);
  const [linkMsg, setLinkMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchDashboard = useCallback(async () => {
    if (!token) return;
    setDashLoading(true);
    try {
      const res = await fetch('/api/artists/me/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onAuthToken(null);
        setDashboard(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as ArtistDashboardData;
      setDashboard(data);
      setLiveTickSec(0);
    } finally {
      setDashLoading(false);
    }
  }, [token, onAuthToken]);

  useEffect(() => {
    if (!token) {
      setDashboard(null);
      return;
    }
    fetchDashboard();
    const syncTimer = window.setInterval(fetchDashboard, 6000);
    return () => window.clearInterval(syncTimer);
  }, [token, fetchDashboard]);

  useEffect(() => {
    if (!dashboard || dashboard.stats.approvedSubmissions === 0) return;
    const tick = window.setInterval(() => {
      setLiveTickSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [dashboard]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!regForm.email.trim() || regForm.password.length < 6) {
      setAuthError('Enter a valid email and password (at least 6 characters).');
      return;
    }
    if (!regForm.artistName.trim() || !regForm.stageName.trim() || !regForm.country || !regForm.phoneOrWhatsapp.trim()) {
      setAuthError('Please complete all required artist name, stage name, country, and phone/WhatsApp fields.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/artists/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(regForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create artist account.');
      onAuthToken(data.token);
      setRegForm(INITIAL_REG);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Network error creating account.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!loginForm.email.trim() || !loginForm.password) {
      setAuthError('Enter your email and password.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/artists/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loginForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid credentials.');
      onAuthToken(data.token);
      setLoginForm({ email: '', password: '' });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setLinkMsg(null);
    if (!linkForm.songTitle.trim() || !linkForm.contentLink.trim()) {
      setLinkMsg({ type: 'err', text: 'Please enter a song/content title and valid http(s) link.' });
      return;
    }
    setSubmittingLink(true);
    try {
      const res = await fetch('/api/artists/me/submissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(linkForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit content link.');
      setLinkMsg({
        type: 'ok',
        text:
          data.message ||
          'Link sent directly to Admin. Review takes 15 minutes up to 24 hours.',
      });
      setLinkForm({
        songTitle: '',
        contentLink: '',
        platform: 'TikTok',
        objective: 'Dance challenge & creator push',
        notes: '',
      });
      fetchDashboard();
    } catch (err) {
      setLinkMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit content link.',
      });
    } finally {
      setSubmittingLink(false);
    }
  };

  // ==================== AUTHENTICATED ARTIST DASHBOARD ====================
  if (token && dashboard) {
    const liveSubmissions = dashboard.submissions.map((item) => {
      if (item.status !== 'approved') return item;
      return {
        ...item,
        liveViews: item.liveViews + Math.floor(liveTickSec * item.liveRatePerSec),
      };
    });
    const totalLiveViews = liveSubmissions.reduce((acc, s) => acc + s.liveViews, 0);

    return (
      <div className="bg-[#000000] text-white min-h-screen py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Artist Header */}
          <div className="rounded-2xl border border-white/15 bg-[#0B0C10] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#FE2C55]">
                <span>Artist Account</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-white/60">{dashboard.profile.referenceId}</span>
              </div>
              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                {dashboard.profile.stageName}
              </h1>
              <p className="text-xs sm:text-sm text-white/70 mt-1">
                {dashboard.profile.artistName} · {dashboard.profile.country} · {dashboard.profile.phoneOrWhatsapp}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={fetchDashboard}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${dashLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Sync</span>
              </button>
              <button
                type="button"
                onClick={() => onAuthToken(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FE2C55]/45 px-3.5 py-2 text-xs font-semibold text-[#FE2C55] hover:bg-[#FE2C55]/10 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>

          {dashboard.profile.accountStatus === 'suspended' && (
            <div
              role="alert"
              className="rounded-2xl border border-[#FE2C55]/50 bg-[#FE2C55]/10 px-6 py-4 text-sm text-[#FE2C55]"
            >
              <p className="font-bold">Account Notice: Temporarily Restricted by Admin</p>
              <p className="text-xs text-white/80 mt-1">
                {dashboard.profile.adminDashboardNote ||
                  'Please reach out via the Contact page or Chat with Team for account review.'}
              </p>
            </div>
          )}

          {dashboard.profile.accountStatus !== 'suspended' && dashboard.profile.adminDashboardNote && (
            <div
              role="status"
              className="rounded-2xl border border-[#25F4EE]/40 bg-[#25F4EE]/10 px-6 py-4 text-sm text-white"
            >
              <p className="text-xs font-bold text-[#25F4EE]">Message from VYBZ Admin</p>
              <p className="mt-1 text-sm text-white/90">{dashboard.profile.adminDashboardNote}</p>
            </div>
          )}

          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6">
              <p className="text-xs text-white/55">Live Counts (Approved Links)</p>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#25F4EE]">
                {totalLiveViews.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-white/50">Starts counting once approved by Admin</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6">
              <p className="text-xs text-white/55">Approved Links</p>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-white">
                {dashboard.stats.approvedSubmissions}
              </p>
              <p className="mt-1 text-xs text-white/50">Active live tracking</p>
            </div>

            <div className="rounded-2xl border border-amber-400/30 bg-[#12110C] p-6">
              <p className="text-xs text-amber-300">Pending Review Queue</p>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-white">
                {dashboard.stats.pendingSubmissions}
              </p>
              <p className="mt-1 text-xs text-white/65">Review window: 15 minutes up to 24 hours</p>
            </div>
          </div>

          {/* Submit Link Form + Live Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
              <h2 className="font-display text-xl font-bold text-white">
                Submit Content / Music Link
              </h2>
              <p className="mt-1.5 text-xs text-white/65 leading-relaxed">
                Every link goes directly to Admin and shows as <strong>Pending</strong> while under
                review (15 minutes up to 24 hours). Once approved by Admin, live counts begin
                automatically.
              </p>

              {linkMsg && (
                <div
                  role="status"
                  className={`mt-4 rounded-xl px-4 py-3 text-xs border ${
                    linkMsg.type === 'ok'
                      ? 'bg-[#25F4EE]/10 border-[#25F4EE]/40 text-[#25F4EE]'
                      : 'bg-[#FE2C55]/10 border-[#FE2C55]/40 text-[#FE2C55]'
                  }`}
                >
                  {linkMsg.text}
                </div>
              )}

              <form onSubmit={handleLinkSubmit} className="mt-5 space-y-4">
                <div>
                  <label htmlFor="songTitle" className="block text-xs font-semibold text-white/80 mb-1">
                    Song / Content Title *
                  </label>
                  <input
                    id="songTitle"
                    type="text"
                    required
                    value={linkForm.songTitle}
                    onChange={(e) => setLinkForm({ ...linkForm, songTitle: e.target.value })}
                    placeholder="Track or video title"
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="contentLink" className="block text-xs font-semibold text-white/80 mb-1">
                    Content / Music Link (https://...) *
                  </label>
                  <input
                    id="contentLink"
                    type="url"
                    required
                    value={linkForm.contentLink}
                    onChange={(e) => setLinkForm({ ...linkForm, contentLink: e.target.value })}
                    placeholder="https://www.tiktok.com/... or https://open.spotify.com/..."
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="linkPlatform" className="block text-xs font-semibold text-white/80 mb-1">
                      Platform *
                    </label>
                    <select
                      id="linkPlatform"
                      value={linkForm.platform}
                      onChange={(e) => setLinkForm({ ...linkForm, platform: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                    >
                      {LINK_PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="linkObjective" className="block text-xs font-semibold text-white/80 mb-1">
                      Campaign Objective *
                    </label>
                    <select
                      id="linkObjective"
                      value={linkForm.objective}
                      onChange={(e) => setLinkForm({ ...linkForm, objective: e.target.value })}
                      className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                    >
                      <option value="Dance challenge & creator push">Dance challenge &amp; creator push</option>
                      <option value="New single release promotion">New single release promotion</option>
                      <option value="Cross-border sound discovery">Cross-border sound discovery</option>
                      <option value="Music video rollout">Music video rollout</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="linkNotes" className="block text-xs font-semibold text-white/80 mb-1">
                    Notes for Admin Review
                  </label>
                  <textarea
                    id="linkNotes"
                    rows={3}
                    value={linkForm.notes}
                    onChange={(e) => setLinkForm({ ...linkForm, notes: e.target.value })}
                    placeholder="Timestamp cue, target country, or creator style preference..."
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingLink}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#D91B47] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#FE2C55] disabled:opacity-60 transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{submittingLink ? 'Sending to Admin...' : 'Submit Link for Review'}</span>
                </button>
              </form>
            </div>

            {/* Submissions & Live Counts */}
            <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    Submitted Links &amp; Live Counts
                  </h2>
                  <p className="text-xs text-white/55 mt-0.5">
                    Pending links await Admin review (15 min – 24 hrs). Approved links count live.
                  </p>
                </div>
                <span className="font-mono text-xs text-white/60 tabular-nums">
                  {liveSubmissions.length} links
                </span>
              </div>

              {liveSubmissions.length === 0 ? (
                <div className="py-12 text-center text-sm text-white/60">
                  No links submitted yet. Send your first music or video link on the left.
                </div>
              ) : (
                <div className="divide-y divide-white/10">
                  {liveSubmissions.map((item) => (
                    <div
                      key={item.id}
                      className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono text-white/50">{item.referenceId}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-white/75">{item.platform}</span>
                          <span aria-hidden="true">·</span>
                          {item.status === 'approved' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#25F4EE]">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              Approved · Counting Live
                            </span>
                          )}
                          {item.status === 'pending_review' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              Pending Review (15 min – 24 hrs)
                            </span>
                          )}
                          {item.status === 'rejected' && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#FE2C55]">
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              Rejected
                            </span>
                          )}
                        </div>
                        <h3 className="font-display text-base font-bold text-white truncate">
                          {item.songTitle}
                        </h3>
                        <a
                          href={item.contentLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-[#25F4EE] hover:underline break-all"
                        >
                          <span className="truncate max-w-xs">{item.contentLink}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </a>
                        {item.adminNote && (
                          <p className="text-xs text-white/60">Admin note: {item.adminNote}</p>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <p className="text-[11px] text-white/50">Live Count</p>
                        <p
                          className={`font-mono text-xl font-bold tabular-nums ${
                            item.status === 'approved' ? 'text-[#25F4EE]' : 'text-white/40'
                          }`}
                        >
                          {item.status === 'approved' ? item.liveViews.toLocaleString() : '—'}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== UNAUTHENTICATED: ARTIST ACCOUNT SIGN UP / SIGN IN ====================
  return (
    <div>
      <section className="bg-[#000000] text-white py-14 lg:py-16 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className={pageCopy.imageUrl ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-center' : ''}>
            <div className={pageCopy.imageUrl ? 'lg:col-span-7' : 'max-w-3xl'}>
              <p className="text-xs font-bold text-[#FE2C55]">{pageCopy.eyebrow}</p>
              <h1 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
                {pageCopy.title}
              </h1>
              <p className="mt-4 text-base text-white/75 leading-relaxed">
                {pageCopy.subtitle}
              </p>
            </div>
            {pageCopy.imageUrl && (
              <div className="lg:col-span-5">
                <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-white/15">
                  <EditorialImage
                    src={pageCopy.imageUrl}
                    alt={pageCopy.title}
                    className="w-full h-full object-cover"
                    fallbackTitle={pageCopy.title}
                    fallbackSubtitle={pageCopy.eyebrow}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="bg-[#F7F7F8] text-[#111215] py-12 lg:py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-1 p-1 bg-black/10 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setAuthError(null);
              }}
              className={`px-5 py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-colors ${
                authTab === 'register' ? 'bg-black text-white' : 'text-black/70 hover:text-black'
              }`}
            >
              Create Artist Account
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setAuthError(null);
              }}
              className={`px-5 py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-colors ${
                authTab === 'login' ? 'bg-black text-white' : 'text-black/70 hover:text-black'
              }`}
            >
              Artist Sign In
            </button>
          </div>

          {authError && (
            <div role="alert" className="mb-6 rounded-xl border border-[#FE2C55]/40 bg-red-50 px-5 py-4 text-sm text-red-900">
              {authError}
            </div>
          )}

          {authTab === 'login' ? (
            <form
              onSubmit={handleLogin}
              className="rounded-2xl border border-black/10 bg-white p-6 sm:p-10 space-y-5 max-w-xl"
              noValidate
            >
              <h2 className="font-display text-2xl font-bold text-[#111215]">
                Sign in to Artist Portal
              </h2>
              <div>
                <label htmlFor="artistLoginEmail" className="block text-xs font-semibold mb-1.5">
                  Email address *
                </label>
                <input
                  id="artistLoginEmail"
                  type="email"
                  required
                  value={loginForm.email}
                  onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="artistLoginPassword" className="block text-xs font-semibold mb-1.5">
                  Password *
                </label>
                <input
                  id="artistLoginPassword"
                  type="password"
                  required
                  value={loginForm.password}
                  onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-lg bg-[#D91B47] px-6 py-3 text-sm font-bold text-white hover:bg-[#FE2C55] disabled:opacity-60 transition-colors"
              >
                {authLoading ? 'Signing in...' : 'Open Artist Dashboard'}
              </button>
            </form>
          ) : (
            <form
              onSubmit={handleRegister}
              className="rounded-2xl border border-black/10 bg-white p-6 sm:p-10 space-y-5"
              noValidate
            >
              <div>
                <h2 className="font-display text-2xl font-bold text-[#111215]">
                  Create Artist Account
                </h2>
                <p className="mt-1 text-xs text-black/65">
                  Once registered, you can immediately submit music or content links directly to
                  Admin for 15-minute to 24-hour verification.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="artEmail" className="block text-xs font-semibold mb-1.5">
                    Email address *
                  </label>
                  <input
                    id="artEmail"
                    type="email"
                    required
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="artPassword" className="block text-xs font-semibold mb-1.5">
                    Password (min 6 chars) *
                  </label>
                  <input
                    id="artPassword"
                    type="password"
                    required
                    value={regForm.password}
                    onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="artName" className="block text-xs font-semibold mb-1.5">
                    Full name *
                  </label>
                  <input
                    id="artName"
                    type="text"
                    required
                    value={regForm.artistName}
                    onChange={(e) => setRegForm({ ...regForm, artistName: e.target.value })}
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="artStage" className="block text-xs font-semibold mb-1.5">
                    Stage name *
                  </label>
                  <input
                    id="artStage"
                    type="text"
                    required
                    value={regForm.stageName}
                    onChange={(e) => setRegForm({ ...regForm, stageName: e.target.value })}
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="artCountry" className="block text-xs font-semibold mb-1.5">
                    Country *
                  </label>
                  <select
                    id="artCountry"
                    required
                    value={regForm.country}
                    onChange={(e) => setRegForm({ ...regForm, country: e.target.value })}
                    className="w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  >
                    <option value="">Select country</option>
                    {AFRICAN_COUNTRIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="artPhone" className="block text-xs font-semibold mb-1.5">
                    Phone or WhatsApp *
                  </label>
                  <input
                    id="artPhone"
                    type="tel"
                    required
                    value={regForm.phoneOrWhatsapp}
                    onChange={(e) => setRegForm({ ...regForm, phoneOrWhatsapp: e.target.value })}
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="artSocials" className="block text-xs font-semibold mb-1.5">
                  Social media / streaming profile links
                </label>
                <input
                  id="artSocials"
                  type="text"
                  value={regForm.socialLinks}
                  onChange={(e) => setRegForm({ ...regForm, socialLinks: e.target.value })}
                  placeholder="https://tiktok.com/@..., https://open.spotify.com/artist/..."
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-lg bg-[#D91B47] px-6 py-3.5 text-sm font-extrabold text-white hover:bg-[#FE2C55] disabled:opacity-60 transition-colors"
              >
                {authLoading ? 'Creating Account...' : 'Create Artist Account & Submit Links'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
