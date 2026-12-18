import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  DollarSign,
  ExternalLink,
  Landmark,
  MessageCircle,
  Plus,
  Smartphone,
  Users,
  Video,
  Wallet,
  XCircle,
} from 'lucide-react';
import { AFRICAN_COUNTRIES, DEFAULT_SITE_CONFIG } from '../content/platformContent';
import {
  CommunityUserSummary,
  CreatorDashboardData,
  SiteContentConfig,
  WithdrawalMethod,
  WithdrawalRequestItem,
} from '../types/platform';
import { EditorialImage } from '../components/EditorialImage';
import { ForgotPasswordPanel } from '../components/ForgotPasswordPanel';
import {
  AffiliationMonetizationPanel,
  CommunityDiscoveryPanel,
  CommunityMessagesPanel,
  TikTokProfileHeader,
} from '../components/CommunityNetworkSection';

interface CreatorNetworkPageProps {
  token: string | null;
  onAuthToken: (token: string | null) => void;
  siteConfig?: SiteContentConfig;
}

const PLATFORMS = ['TikTok', 'Instagram', 'YouTube', 'Facebook', 'Snapchat', 'X (Twitter)'];

function readInitialReferralCode(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('ref')?.trim();
    if (fromUrl) {
      sessionStorage.setItem('vybz_referral_code', fromUrl.toUpperCase());
      return fromUrl.toUpperCase();
    }
    return (sessionStorage.getItem('vybz_referral_code') || '').toUpperCase();
  } catch {
    return '';
  }
}

export function CreatorNetworkPage({ token, onAuthToken, siteConfig }: CreatorNetworkPageProps) {
  const pageCopy = siteConfig?.pages?.creatorNetwork ?? DEFAULT_SITE_CONFIG.pages.creatorNetwork;
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const [regForm, setRegForm] = useState(() => ({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    referralCode: readInitialReferralCode(),
  }));
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<CreatorDashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [liveTickSec, setLiveTickSec] = useState(0);
  const [socialStats, setSocialStats] = useState({ followersCount: 0, followingCount: 0 });

  const [activeTab, setActiveTab] = useState<'content' | 'monetization' | 'discover' | 'messages'>(
    'content',
  );
  const [chatPeer, setChatPeer] = useState<CommunityUserSummary | null>(null);

  const [editingProfile, setEditingProfile] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: '',
    stageName: '',
    handle: '',
    country: '',
    city: '',
    whatsapp: '',
    bio: '',
    languages: '',
    profileLinks: '',
    payoutMethod: '',
    payoutDetails: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [editMessage, setEditMessage] = useState<string | null>(null);

  const [postForm, setPostForm] = useState({
    title: '',
    platform: 'TikTok',
    contentUrl: '',
    songOrCampaign: '',
    notes: '',
  });
  const [postSubmitting, setPostSubmitting] = useState(false);
  const [postStatusMsg, setPostStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const [wdMethod, setWdMethod] = useState<WithdrawalMethod>('mpesa');
  const [wdAmount, setWdAmount] = useState('');
  const [wdNote, setWdNote] = useState('');
  const [wdDetails, setWdDetails] = useState({
    mpesaFullName: '',
    mpesaPhone: '',
    mpesaNetwork: 'Safaricom M-Pesa (Kenya)',
    bankAccountName: '',
    bankName: '',
    bankAccountNumber: '',
    bankSwiftCode: '',
    bankCountry: '',
    paypalEmail: '',
    paypalAccountName: '',
  });
  const [wdSubmitting, setWdSubmitting] = useState(false);
  const [wdStatusMsg, setWdStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchSocialStats = useCallback(
    async (userId: string) => {
      if (!token) return;
      try {
        const res = await fetch(`/api/community/users/${encodeURIComponent(userId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.user) {
          setSocialStats({
            followersCount: data.user.followersCount ?? 0,
            followingCount: data.user.followingCount ?? 0,
          });
        }
      } catch {
        // Silent retry on next sync
      }
    },
    [token],
  );

  const fetchDashboard = useCallback(async () => {
    if (!token) return;
    setDashLoading(true);
    try {
      const res = await fetch('/api/creators/me/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onAuthToken(null);
        setDashboard(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as CreatorDashboardData;
      setDashboard(data);
      setLiveTickSec(0);
      fetchSocialStats(data.profile.id);
    } finally {
      setDashLoading(false);
    }
  }, [token, onAuthToken, fetchSocialStats]);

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
    if (!dashboard || dashboard.stats.approvedPosts === 0) return;
    const tick = window.setInterval(() => {
      setLiveTickSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [dashboard]);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!regForm.fullName.trim()) {
      setAuthError('Enter your full name.');
      return;
    }
    if (!regForm.email.trim()) {
      setAuthError('Enter a valid email address.');
      return;
    }
    if (regForm.password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }
    if (regForm.password !== regForm.confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/creators/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: regForm.fullName.trim(),
          email: regForm.email.trim(),
          password: regForm.password,
          confirmPassword: regForm.confirmPassword,
          referralCode: regForm.referralCode.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create creator account.');
      onAuthToken(data.token);
      setRegForm({
        fullName: '',
        email: '',
        password: '',
        confirmPassword: '',
        referralCode: '',
      });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Network error during account creation.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!loginForm.email.trim() || !loginForm.password) {
      setAuthError('Enter both your email and password.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/creators/login', {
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

  const startEditProfile = () => {
    if (!dashboard) return;
    if (editingProfile) {
      setEditingProfile(false);
      return;
    }
    setEditForm({
      fullName: dashboard.profile.fullName || '',
      stageName: dashboard.profile.stageName || '',
      handle: dashboard.profile.handle || '',
      country: dashboard.profile.country || '',
      city: dashboard.profile.city || '',
      whatsapp: dashboard.profile.whatsapp || '',
      bio: dashboard.profile.bio || '',
      languages: dashboard.profile.languages || '',
      profileLinks: dashboard.profile.profileLinks || '',
      payoutMethod: dashboard.profile.payoutMethod || '',
      payoutDetails: dashboard.profile.payoutDetails || '',
    });
    setEditMessage(null);
    setEditingProfile(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    try {
      const res = await fetch('/api/creators/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();
      if (!res.ok) {
        setEditMessage(data.error || 'Could not update profile.');
        return;
      }
      setEditingProfile(false);
      setEditMessage('Profile details saved permanently.');
      fetchDashboard();
    } finally {
      setSavingProfile(false);
    }
  };

  const handleUploadProfilePhoto = async (photoDataUrl: string) => {
    if (!token) return;
    const res = await fetch('/api/creators/me', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ photoDataUrl }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Could not upload profile photo.');
    }
    setEditMessage('Official profile photo updated.');
    fetchDashboard();
  };

  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setPostStatusMsg(null);
    if (!postForm.title.trim() || !postForm.contentUrl.trim()) {
      setPostStatusMsg({
        type: 'err',
        text: 'Enter your post title and valid http(s) content link.',
      });
      return;
    }
    setPostSubmitting(true);
    try {
      const res = await fetch('/api/creators/me/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(postForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit post.');
      setPostStatusMsg({
        type: 'ok',
        text: data.message || 'Post submitted to Admin for review (15 min – 24 hrs).',
      });
      setPostForm({ title: '', platform: 'TikTok', contentUrl: '', songOrCampaign: '', notes: '' });
      fetchDashboard();
    } catch (err) {
      setPostStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit post.',
      });
    } finally {
      setPostSubmitting(false);
    }
  };

  const handleWithdrawalSubmit = async (e: React.FormEvent, availableBalance: number) => {
    e.preventDefault();
    if (!token) return;
    setWdStatusMsg(null);
    const amountNum = Number(wdAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setWdStatusMsg({ type: 'err', text: 'Enter a valid USD withdrawal amount greater than 0.' });
      return;
    }
    if (amountNum > availableBalance + 0.001) {
      setWdStatusMsg({
        type: 'err',
        text: `Requested amount exceeds available balance ($${availableBalance.toFixed(2)}).`,
      });
      return;
    }

    const paymentDetails =
      wdMethod === 'mpesa'
        ? {
            mpesaFullName: wdDetails.mpesaFullName.trim(),
            mpesaPhone: wdDetails.mpesaPhone.trim(),
            mpesaNetwork: wdDetails.mpesaNetwork.trim(),
          }
        : wdMethod === 'wire_transfer'
          ? {
              bankAccountName: wdDetails.bankAccountName.trim(),
              bankName: wdDetails.bankName.trim(),
              bankAccountNumber: wdDetails.bankAccountNumber.trim(),
              bankSwiftCode: wdDetails.bankSwiftCode.trim(),
              bankCountry: wdDetails.bankCountry.trim(),
            }
          : {
              paypalEmail: wdDetails.paypalEmail.trim(),
              paypalAccountName: wdDetails.paypalAccountName.trim(),
            };

    setWdSubmitting(true);
    try {
      const res = await fetch('/api/creators/me/withdrawals', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          amountUsd: Number(amountNum.toFixed(2)),
          method: wdMethod,
          paymentDetails,
          creatorNote: wdNote.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit withdrawal request.');
      setWdStatusMsg({
        type: 'ok',
        text:
          data.message ||
          'Withdrawal request sent to Pending Withdrawals for Admin approval and 26th settlement.',
      });
      setWdAmount('');
      setWdNote('');
      fetchDashboard();
    } catch (err) {
      setWdStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit withdrawal request.',
      });
    } finally {
      setWdSubmitting(false);
    }
  };

  const formatWithdrawalDest = (w: WithdrawalRequestItem) => {
    if (w.method === 'mpesa') {
      return `M-Pesa · ${w.paymentDetails.mpesaFullName || ''} (${w.paymentDetails.mpesaPhone || ''})`;
    }
    if (w.method === 'wire_transfer') {
      return `Wire · ${w.paymentDetails.bankName || ''} (${w.paymentDetails.bankAccountNumber || ''})`;
    }
    return `PayPal · ${w.paymentDetails.paypalEmail || ''}`;
  };

  // ==================== AUTHENTICATED CREATOR PROFILE & DASHBOARD ====================
  if (token && dashboard) {
    const computedPosts = dashboard.posts.map((post) => {
      if (post.status !== 'approved') return post;
      const extraViews = Math.floor(liveTickSec * post.liveRatePerSec);
      const liveViews = post.liveViews + extraViews;
      const earningsUsd = Number(
        (post.bonusEarningsUsd + (liveViews / 1000) * post.earningPer1kViewsUsd).toFixed(2),
      );
      return { ...post, liveViews, earningsUsd };
    });

    const totalLiveViews = computedPosts.reduce((acc, p) => acc + p.liveViews, 0);
    const postEarningsUsd = Number(
      computedPosts.reduce((acc, p) => acc + p.earningsUsd, 0).toFixed(2),
    );
    const manualAdjustmentUsd = Number(dashboard.profile.manualAdjustmentUsd || 0);
    const grossEarningsUsd = Number(Math.max(0, postEarningsUsd + manualAdjustmentUsd).toFixed(2));
    const pendingBalanceUsd = Number(
      Math.max(0, grossEarningsUsd - dashboard.profile.paidOutUsd).toFixed(2),
    );
    const pendingWithdrawalsUsd = Number(dashboard.stats.pendingWithdrawalsUsd || 0);
    const availableToWithdrawUsd = Number(
      Math.max(0, pendingBalanceUsd - pendingWithdrawalsUsd).toFixed(2),
    );
    const withdrawalsList = dashboard.withdrawals || [];
    const isSuspended = dashboard.profile.accountStatus === 'suspended';

    return (
      <div className="bg-[#000000] text-white min-h-screen py-10 lg:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          {/* TikTok-Style Profile Header */}
          <TikTokProfileHeader
            role="creator"
            displayName={dashboard.profile.stageName}
            fullName={dashboard.profile.fullName}
            handle={dashboard.profile.handle || dashboard.profile.stageName}
            referenceId={dashboard.profile.referenceId}
            bio={dashboard.profile.bio}
            country={
              [dashboard.profile.city, dashboard.profile.country].filter(Boolean).join(', ') ||
              'Africa'
            }
            photoUrl={dashboard.profile.photoUrl}
            referralCode={dashboard.profile.referralCode}
            followingCount={socialStats.followingCount}
            followersCount={socialStats.followersCount}
            totalViews={totalLiveViews}
            syncing={dashLoading}
            onSync={fetchDashboard}
            onSignOut={() => onAuthToken(null)}
            onToggleEdit={startEditProfile}
            editing={editingProfile}
            onUploadPhoto={handleUploadProfilePhoto}
          />

          {editMessage && (
            <div
              role="status"
              className="rounded-xl border border-[#25F4EE]/40 bg-[#25F4EE]/10 px-4 py-2.5 text-xs font-semibold text-[#25F4EE]"
            >
              {editMessage}
            </div>
          )}

          {/* Profile Editor Drawer */}
          {editingProfile && (
            <form
              onSubmit={handleSaveProfile}
              className="rounded-2xl border border-white/15 bg-[#0B0C10] p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm"
            >
              <div>
                <label className="block text-xs text-white/60 mb-1">Full Name</label>
                <input
                  type="text"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">Display / Stage Name</label>
                <input
                  type="text"
                  value={editForm.stageName}
                  onChange={(e) => setEditForm({ ...editForm, stageName: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">TikTok / VYBZ @Handle</label>
                <input
                  type="text"
                  value={editForm.handle}
                  onChange={(e) => setEditForm({ ...editForm, handle: e.target.value })}
                  placeholder="@yourhandle"
                  className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">Country</label>
                <select
                  value={editForm.country}
                  onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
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
                <label className="block text-xs text-white/60 mb-1">City</label>
                <input
                  type="text"
                  value={editForm.city}
                  onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">WhatsApp</label>
                <input
                  type="tel"
                  value={editForm.whatsapp}
                  onChange={(e) => setEditForm({ ...editForm, whatsapp: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">Social Links</label>
                <input
                  type="text"
                  value={editForm.profileLinks}
                  onChange={(e) => setEditForm({ ...editForm, profileLinks: e.target.value })}
                  placeholder="https://tiktok.com/@..."
                  className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">Payout Method</label>
                <input
                  type="text"
                  value={editForm.payoutMethod}
                  onChange={(e) => setEditForm({ ...editForm, payoutMethod: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-white/60 mb-1">Payout Number / Account</label>
                <input
                  type="text"
                  value={editForm.payoutDetails}
                  onChange={(e) => setEditForm({ ...editForm, payoutDetails: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs text-white/60 mb-1">Bio</label>
                <textarea
                  rows={2}
                  value={editForm.bio}
                  onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                  placeholder="Tell followers and artists what kind of content you create..."
                  className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-lg bg-[#25F4EE] px-5 py-2 text-xs font-extrabold text-black hover:bg-[#52F7F2]"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          )}

          {isSuspended && (
            <div
              role="alert"
              className="rounded-2xl border border-[#FE2C55]/50 bg-[#FE2C55]/10 px-6 py-4 text-sm text-[#FE2C55] flex items-start gap-3"
            >
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-bold">Account Restricted by Admin</p>
                <p className="text-xs text-white/80 mt-1">
                  {dashboard.profile.adminDashboardNote ||
                    'Your creator account is temporarily suspended from new withdrawals or posts. Contact VYBZ Team for assistance.'}
                </p>
              </div>
            </div>
          )}

          {!isSuspended && dashboard.profile.adminDashboardNote && (
            <div
              role="status"
              className="rounded-2xl border border-[#25F4EE]/40 bg-[#25F4EE]/10 px-6 py-4 text-sm text-white"
            >
              <p className="text-xs font-bold text-[#25F4EE]">Message from VYBZ Admin</p>
              <p className="mt-1 text-sm text-white/90">{dashboard.profile.adminDashboardNote}</p>
            </div>
          )}

          {/* Dashboard Sub-Navigation */}
          <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
            {(
              [
                ['content', 'Content & Links', Video],
                ['monetization', 'Monetization', DollarSign],
                ['discover', 'Discover & Follow', Users],
                ['messages', 'Messages', MessageCircle],
              ] as const
            ).map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold transition-colors ${
                  activeTab === key
                    ? 'bg-[#25F4EE] text-black'
                    : 'bg-[#0B0C10] text-white/75 border border-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {/* TAB 1: CONTENT & LINKS (No exposed dollar payouts on main profile view) */}
          {activeTab === 'content' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-5">
                  <p className="text-xs text-white/55">Live Total Views (Approved)</p>
                  <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-[#25F4EE]">
                    {totalLiveViews.toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-white/50">Tracked across active links</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-5">
                  <p className="text-xs text-white/55">Approved Posts</p>
                  <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-white">
                    {dashboard.stats.approvedPosts}
                  </p>
                  <p className="mt-1 text-xs text-white/50">Live views counting automatically</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-5">
                  <p className="text-xs text-white/55">Pending Admin Review</p>
                  <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-amber-300">
                    {dashboard.stats.pendingPosts}
                  </p>
                  <p className="mt-1 text-xs text-white/50">Review window: 15 min – 24 hrs</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
                  <h2 className="font-display text-xl font-bold text-white">
                    Submit Content Link &amp; Description
                  </h2>
                  <p className="mt-1.5 text-xs text-white/65 leading-relaxed">
                    Share your video or post link along with a clear description. Admin verifies
                    every link within 15 minutes to 24 hours.
                  </p>

                  {postStatusMsg && (
                    <div
                      role="status"
                      className={`mt-4 rounded-xl px-4 py-3 text-xs border ${
                        postStatusMsg.type === 'ok'
                          ? 'bg-[#25F4EE]/10 border-[#25F4EE]/40 text-[#25F4EE]'
                          : 'bg-[#FE2C55]/10 border-[#FE2C55]/40 text-[#FE2C55]'
                      }`}
                    >
                      {postStatusMsg.text}
                    </div>
                  )}

                  <form onSubmit={handlePostSubmit} className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="postTitle" className="block text-xs font-semibold text-white/80 mb-1">
                        Post / Video Title *
                      </label>
                      <input
                        id="postTitle"
                        type="text"
                        required
                        value={postForm.title}
                        onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
                        placeholder="e.g. Afrobeat Dance Challenge Video"
                        className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="postPlatform" className="block text-xs font-semibold text-white/80 mb-1">
                          Platform *
                        </label>
                        <select
                          id="postPlatform"
                          value={postForm.platform}
                          onChange={(e) => setPostForm({ ...postForm, platform: e.target.value })}
                          className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                        >
                          {PLATFORMS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="songOrCampaign" className="block text-xs font-semibold text-white/80 mb-1">
                          Song / Campaign Name
                        </label>
                        <input
                          id="songOrCampaign"
                          type="text"
                          value={postForm.songOrCampaign}
                          onChange={(e) =>
                            setPostForm({ ...postForm, songOrCampaign: e.target.value })
                          }
                          placeholder="Track or campaign title"
                          className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="contentUrl" className="block text-xs font-semibold text-white/80 mb-1">
                        Published Content URL *
                      </label>
                      <input
                        id="contentUrl"
                        type="url"
                        required
                        value={postForm.contentUrl}
                        onChange={(e) => setPostForm({ ...postForm, contentUrl: e.target.value })}
                        placeholder="https://www.tiktok.com/@username/video/..."
                        className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="postNotes" className="block text-xs font-semibold text-white/80 mb-1">
                        Content Description &amp; Notes
                      </label>
                      <textarea
                        id="postNotes"
                        rows={3}
                        value={postForm.notes}
                        onChange={(e) => setPostForm({ ...postForm, notes: e.target.value })}
                        placeholder="Describe your video, audience reach, or campaign details..."
                        className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={postSubmitting || isSuspended}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-60 transition-colors"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>{postSubmitting ? 'Submitting...' : 'Submit Content Link'}</span>
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
                  <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
                    <div>
                      <h2 className="font-display text-xl font-bold text-white">
                        Your Submitted Content &amp; Live Views
                      </h2>
                      <p className="text-xs text-white/55 mt-0.5">
                        Earnings &amp; withdrawal details are located safely inside the Monetization tab.
                      </p>
                    </div>
                    <span className="font-mono text-xs text-white/60 tabular-nums">
                      {computedPosts.length} posts
                    </span>
                  </div>

                  {computedPosts.length === 0 ? (
                    <div className="py-12 text-center text-sm text-white/60">
                      No links submitted yet. Submit your first post link on the left to start live view tracking.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/10">
                      {computedPosts.map((post) => (
                        <div
                          key={post.id}
                          className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono text-white/50">{post.referenceId}</span>
                              <span aria-hidden="true">·</span>
                              <span className="text-white/75">{post.platform}</span>
                              <span aria-hidden="true">·</span>
                              {post.status === 'approved' && (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#25F4EE]">
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  Approved · Counting Live
                                </span>
                              )}
                              {post.status === 'pending_review' && (
                                <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                                  Pending Review (15m–24h)
                                </span>
                              )}
                              {post.status === 'rejected' && (
                                <span className="inline-flex items-center gap-1 font-semibold text-[#FE2C55]">
                                  <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                  Declined
                                </span>
                              )}
                            </div>
                            <h3 className="font-display text-base font-bold text-white truncate">
                              {post.title}
                            </h3>
                            <a
                              href={post.contentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-[#25F4EE] hover:underline break-all"
                            >
                              <span className="truncate max-w-xs">{post.contentUrl}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                            {post.notes && (
                              <p className="text-xs text-white/65 line-clamp-2">{post.notes}</p>
                            )}
                            {post.adminNote && (
                              <p className="text-xs text-white/60">Admin note: {post.adminNote}</p>
                            )}
                          </div>

                          <div className="text-right shrink-0">
                            <p className="text-[11px] text-white/50">Live Views</p>
                            <p className="font-mono text-xl font-bold tabular-nums text-[#25F4EE]">
                              {post.liveViews.toLocaleString()}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MONETIZATION (26th Content Payouts + Affiliation Program $10 / 5 Users, $0 Min) */}
          {activeTab === 'monetization' && (
            <div className="space-y-8">
              {/* Creator 26th Payout Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6">
                  <p className="text-xs text-white/55">Available Content Balance</p>
                  <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-white">
                    ${availableToWithdrawUsd.toFixed(2)}
                  </p>
                  <p className="mt-1 text-xs text-white/50 tabular-nums">
                    Gross: ${grossEarningsUsd.toFixed(2)}
                    {pendingWithdrawalsUsd > 0 && ` · $${pendingWithdrawalsUsd.toFixed(2)} pending`}
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6">
                  <p className="text-xs text-white/55">Total Paid Out (26th)</p>
                  <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-white">
                    ${dashboard.profile.paidOutUsd.toFixed(2)}
                  </p>
                  <p className="mt-1 text-xs text-white/50">{dashboard.profile.payoutMethod}</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6">
                  <p className="text-xs text-white/55">Approved Views Monetized</p>
                  <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#25F4EE]">
                    {totalLiveViews.toLocaleString()}
                  </p>
                  <p className="mt-1 text-xs text-white/50">
                    {dashboard.stats.approvedPosts} approved posts
                  </p>
                </div>

                <div className="rounded-2xl border border-[#FE2C55]/40 bg-[#120E14] p-6">
                  <div className="flex items-center justify-between text-xs text-[#FE2C55]">
                    <span>Next 26th Payout Cycle</span>
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <p className="mt-2 font-display text-2xl font-extrabold text-white">
                    {dashboard.payoutSchedule.nextPayoutLabel}
                  </p>
                  <p className="mt-1 text-xs text-white/75 tabular-nums">
                    {dashboard.payoutSchedule.daysUntilPayout} days remaining
                  </p>
                </div>
              </div>

              {/* Affiliation Program Section */}
              <AffiliationMonetizationPanel token={token} />

              {/* Content Withdrawals (26th Monthly Cycle) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wallet className="w-5 h-5 text-[#25F4EE]" aria-hidden="true" />
                      <h2 className="font-display text-xl font-bold text-white">
                        Withdraw Content Earnings (26th)
                      </h2>
                    </div>
                    <span className="font-mono text-xs text-[#25F4EE] tabular-nums">
                      ${availableToWithdrawUsd.toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-white/65 leading-relaxed">
                    Choose M-Pesa, Wire Transfer, or PayPal for your 26th monthly settlement (
                    {dashboard.payoutSchedule.nextPayoutLabel}).
                  </p>

                  {wdStatusMsg && (
                    <div
                      role="status"
                      className={`mt-4 rounded-xl px-4 py-3 text-xs border ${
                        wdStatusMsg.type === 'ok'
                          ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-300'
                          : 'bg-[#FE2C55]/10 border-[#FE2C55]/40 text-[#FE2C55]'
                      }`}
                    >
                      {wdStatusMsg.text}
                    </div>
                  )}

                  <form
                    onSubmit={(e) => handleWithdrawalSubmit(e, availableToWithdrawUsd)}
                    className="mt-5 space-y-4"
                  >
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ['mpesa', 'M-Pesa', Smartphone],
                          ['wire_transfer', 'Wire Transfer', Landmark],
                          ['paypal', 'PayPal', Wallet],
                        ] as const
                      ).map(([key, label, Icon]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setWdMethod(key)}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2.5 text-xs font-bold transition-colors ${
                            wdMethod === key
                              ? 'bg-[#25F4EE] text-black border-[#25F4EE]'
                              : 'bg-[#12141A] text-white/80 border-white/15 hover:border-white/35'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label htmlFor="wdAmount" className="text-xs font-semibold text-white/80">
                          Amount (USD) *
                        </label>
                        <button
                          type="button"
                          onClick={() => setWdAmount(availableToWithdrawUsd.toFixed(2))}
                          disabled={availableToWithdrawUsd <= 0}
                          className="text-[11px] font-bold text-[#25F4EE] hover:underline disabled:opacity-40"
                        >
                          Use Max (${availableToWithdrawUsd.toFixed(2)})
                        </button>
                      </div>
                      <input
                        id="wdAmount"
                        type="number"
                        step="0.01"
                        min="1"
                        max={availableToWithdrawUsd > 0 ? availableToWithdrawUsd : undefined}
                        required
                        value={wdAmount}
                        onChange={(e) => setWdAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm font-mono tabular-nums text-white focus:border-[#25F4EE] focus:outline-none"
                      />
                    </div>

                    {wdMethod === 'mpesa' && (
                      <div className="space-y-3 rounded-xl border border-white/10 bg-[#12141A] p-4">
                        <input
                          type="text"
                          required
                          value={wdDetails.mpesaFullName}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, mpesaFullName: e.target.value })
                          }
                          placeholder="Registered M-Pesa Full Name *"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="tel"
                          required
                          value={wdDetails.mpesaPhone}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, mpesaPhone: e.target.value })
                          }
                          placeholder="M-Pesa Phone (+254 / +255...) *"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          required
                          value={wdDetails.mpesaNetwork}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, mpesaNetwork: e.target.value })
                          }
                          placeholder="Mobile Network / Country *"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white"
                        />
                      </div>
                    )}

                    {wdMethod === 'wire_transfer' && (
                      <div className="space-y-3 rounded-xl border border-white/10 bg-[#12141A] p-4">
                        <input
                          type="text"
                          required
                          value={wdDetails.bankAccountName}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, bankAccountName: e.target.value })
                          }
                          placeholder="Account Holder Name *"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          required
                          value={wdDetails.bankName}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, bankName: e.target.value })
                          }
                          placeholder="Bank Name *"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            required
                            value={wdDetails.bankAccountNumber}
                            onChange={(e) =>
                              setWdDetails({ ...wdDetails, bankAccountNumber: e.target.value })
                            }
                            placeholder="Account / IBAN *"
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs font-mono text-white"
                          />
                          <input
                            type="text"
                            required
                            value={wdDetails.bankSwiftCode}
                            onChange={(e) =>
                              setWdDetails({ ...wdDetails, bankSwiftCode: e.target.value })
                            }
                            placeholder="SWIFT / BIC *"
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs font-mono text-white"
                          />
                        </div>
                        <input
                          type="text"
                          required
                          value={wdDetails.bankCountry}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, bankCountry: e.target.value })
                          }
                          placeholder="Bank Country *"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white"
                        />
                      </div>
                    )}

                    {wdMethod === 'paypal' && (
                      <div className="space-y-3 rounded-xl border border-white/10 bg-[#12141A] p-4">
                        <input
                          type="email"
                          required
                          value={wdDetails.paypalEmail}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, paypalEmail: e.target.value })
                          }
                          placeholder="PayPal Email Address *"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white"
                        />
                        <input
                          type="text"
                          required
                          value={wdDetails.paypalAccountName}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, paypalAccountName: e.target.value })
                          }
                          placeholder="PayPal Account Holder Name *"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      value={wdNote}
                      onChange={(e) => setWdNote(e.target.value)}
                      placeholder="Note for Admin (optional)"
                      className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2 text-xs text-white"
                    />

                    <button
                      type="submit"
                      disabled={wdSubmitting || isSuspended || availableToWithdrawUsd <= 0}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#D91B47] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#FE2C55] disabled:opacity-50 transition-colors"
                    >
                      <Wallet className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {wdSubmitting ? 'Sending Request...' : 'Request Withdrawal (26th Cycle)'}
                      </span>
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 space-y-6">
                  <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-lg font-bold text-white">
                        Content Withdrawal Requests (26th Cycle)
                      </h2>
                      <span className="font-mono text-xs text-white/55 tabular-nums">
                        {withdrawalsList.length} requests
                      </span>
                    </div>
                    {withdrawalsList.length === 0 ? (
                      <p className="mt-4 text-xs text-white/50 py-4 border-t border-white/10">
                        No withdrawal requests yet.
                      </p>
                    ) : (
                      <div className="mt-4 divide-y divide-white/10 border-t border-white/10">
                        {withdrawalsList.map((w) => (
                          <div
                            key={w.id}
                            className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-white/50">{w.referenceId}</span>
                                <span aria-hidden="true">·</span>
                                <span className="text-white/75">{w.payoutCycleLabel}</span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-bold ${
                                    w.status === 'completed'
                                      ? 'text-emerald-400'
                                      : w.status === 'approved'
                                        ? 'text-[#25F4EE]'
                                        : w.status === 'declined'
                                          ? 'text-[#FE2C55]'
                                          : 'text-amber-300'
                                  }`}
                                >
                                  {w.status}
                                </span>
                              </div>
                              <p className="text-white/85 font-semibold">{formatWithdrawalDest(w)}</p>
                              {w.transactionRef && (
                                <p className="text-emerald-300 font-mono">Tx: {w.transactionRef}</p>
                              )}
                            </div>
                            <p className="font-mono text-base font-bold tabular-nums text-[#25F4EE]">
                              ${w.amountUsd.toFixed(2)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
                    <h2 className="font-display text-lg font-bold text-white">
                      Recorded 26th Payouts History
                    </h2>
                    {dashboard.payouts.length === 0 ? (
                      <p className="mt-4 text-xs text-white/50 py-4 border-t border-white/10">
                        No payouts settled yet. Next cycle: {dashboard.payoutSchedule.nextPayoutLabel}.
                      </p>
                    ) : (
                      <div className="mt-4 divide-y divide-white/10 border-t border-white/10">
                        {dashboard.payouts.map((pay) => (
                          <div key={pay.id} className="py-3 flex items-center justify-between text-xs">
                            <div>
                              <p className="font-semibold text-white">{pay.payoutDateLabel}</p>
                              <p className="text-white/55">{pay.method}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-mono font-bold tabular-nums text-[#25F4EE]">
                                ${pay.amountUsd.toFixed(2)}
                              </p>
                              <p className="font-mono text-white/50">{pay.referenceId}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DISCOVER & FOLLOW */}
          {activeTab === 'discover' && (
            <CommunityDiscoveryPanel
              token={token}
              currentUserId={dashboard.profile.id}
              onFollowStatsChanged={() => fetchSocialStats(dashboard.profile.id)}
              onStartChatWithPeer={(peer) => {
                setChatPeer(peer);
                setActiveTab('messages');
              }}
            />
          )}

          {/* TAB 4: MESSAGES (1-on-1 User Chat) */}
          {activeTab === 'messages' && (
            <CommunityMessagesPanel
              token={token}
              currentUserId={dashboard.profile.id}
              initialPeer={chatPeer}
            />
          )}
        </div>
      </div>
    );
  }

  // ==================== UNAUTHENTICATED: STREAMLINED CREATE ACCOUNT / SIGN IN ====================
  return (
    <div>
      <section className="bg-[#000000] text-white py-14 lg:py-16 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className={pageCopy.imageUrl ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-center' : ''}>
            <div className={pageCopy.imageUrl ? 'lg:col-span-7' : 'max-w-3xl'}>
              <p className="text-xs font-bold text-[#25F4EE]">{pageCopy.eyebrow}</p>
              <h1 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
                {pageCopy.title}
              </h1>
              <p className="mt-4 text-base text-white/75 leading-relaxed">{pageCopy.subtitle}</p>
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
        <div className="max-w-xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="inline-flex items-center gap-1 p-1 bg-black/10 rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setShowForgotPassword(false);
                setAuthError(null);
              }}
              className={`px-5 py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-colors ${
                authTab === 'register' ? 'bg-black text-white' : 'text-black/70 hover:text-black'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setShowForgotPassword(false);
                setAuthError(null);
              }}
              className={`px-5 py-2.5 text-xs sm:text-sm font-bold rounded-lg transition-colors ${
                authTab === 'login' ? 'bg-black text-white' : 'text-black/70 hover:text-black'
              }`}
            >
              Sign In
            </button>
          </div>

          {authError && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-[#FE2C55]/40 bg-red-50 px-5 py-4 text-sm text-red-900"
            >
              {authError}
            </div>
          )}

          {authTab === 'login' ? (
            showForgotPassword ? (
              <ForgotPasswordPanel
                role="creator"
                defaultEmail={loginForm.email}
                onSuccessLoginHint={(email) => setLoginForm((prev) => ({ ...prev, email }))}
                onClose={() => setShowForgotPassword(false)}
              />
            ) : (
              <form
                onSubmit={handleLogin}
                className="rounded-2xl border border-black/10 bg-white p-6 sm:p-10 space-y-5"
                noValidate
              >
                <h2 className="font-display text-2xl font-bold text-[#111215]">
                  Sign in to Creator Account
                </h2>
                <div>
                  <label htmlFor="loginEmail" className="block text-xs font-semibold mb-1.5">
                    Email address *
                  </label>
                  <input
                    id="loginEmail"
                    type="email"
                    required
                    value={loginForm.email}
                    onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })}
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="loginPassword" className="block text-xs font-semibold">
                      Password *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError(null);
                        setShowForgotPassword(true);
                      }}
                      className="text-xs font-bold text-[#D91B47] hover:underline"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <input
                    id="loginPassword"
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
                  className="w-full rounded-lg bg-black px-6 py-3 text-sm font-bold text-[#25F4EE] hover:bg-neutral-900 disabled:opacity-60 transition-colors"
                >
                  {authLoading ? 'Signing in...' : 'Open Creator Dashboard'}
                </button>
              </form>
            )
          ) : (
            <form
              onSubmit={handleRegister}
              className="rounded-2xl border border-black/10 bg-white p-6 sm:p-10 space-y-5"
              noValidate
            >
              <div>
                <h2 className="font-display text-2xl font-bold text-[#111215]">
                  Create Your VYBZ Creator Account
                </h2>
                <p className="mt-1 text-xs text-black/65">
                  Fast setup — submit your content links, customize your profile photo, follow
                  creators, and track monetization inside your dashboard.
                </p>
              </div>

              <div>
                <label htmlFor="regFullName" className="block text-xs font-semibold mb-1.5">
                  Full Name *
                </label>
                <input
                  id="regFullName"
                  type="text"
                  required
                  value={regForm.fullName}
                  onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                  placeholder="Your full name"
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="regEmail" className="block text-xs font-semibold mb-1.5">
                  Email Address *
                </label>
                <input
                  id="regEmail"
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="regPassword" className="block text-xs font-semibold mb-1.5">
                  Password (min 6 characters) *
                </label>
                <input
                  id="regPassword"
                  type="password"
                  required
                  value={regForm.password}
                  onChange={(e) => setRegForm({ ...regForm, password: e.target.value })}
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="regConfirmPassword" className="block text-xs font-semibold mb-1.5">
                  Confirm Password *
                </label>
                <input
                  id="regConfirmPassword"
                  type="password"
                  required
                  value={regForm.confirmPassword}
                  onChange={(e) => setRegForm({ ...regForm, confirmPassword: e.target.value })}
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>

              {regForm.referralCode && (
                <div>
                  <label htmlFor="regReferralCode" className="block text-xs font-semibold mb-1.5">
                    Referral Invite Code
                  </label>
                  <input
                    id="regReferralCode"
                    type="text"
                    value={regForm.referralCode}
                    onChange={(e) =>
                      setRegForm({ ...regForm, referralCode: e.target.value.toUpperCase() })
                    }
                    className="w-full rounded-lg border border-black/15 bg-black/5 px-3.5 py-2 text-xs font-mono"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-lg bg-black px-6 py-3.5 text-sm font-extrabold text-[#25F4EE] hover:bg-neutral-900 disabled:opacity-60 transition-colors"
              >
                {authLoading ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
