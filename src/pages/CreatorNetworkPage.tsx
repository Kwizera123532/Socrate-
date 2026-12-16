import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Landmark,
  LogOut,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Upload,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { AFRICAN_COUNTRIES, DEFAULT_SITE_CONFIG } from '../content/platformContent';
import {
  CreatorDashboardData,
  SiteContentConfig,
  WithdrawalMethod,
  WithdrawalRequestItem,
} from '../types/platform';
import { EditorialImage } from '../components/EditorialImage';

interface CreatorNetworkPageProps {
  token: string | null;
  onAuthToken: (token: string | null) => void;
  siteConfig?: SiteContentConfig;
}

const PLATFORMS = ['TikTok', 'Instagram', 'YouTube', 'Facebook', 'Snapchat', 'X (Twitter)'];
const CATEGORIES = [
  'Dance & Choreography',
  'Comedy & Skits',
  'Music Reactions & Reviews',
  'Lifestyle & Fashion',
  'Inspirational Content',
  'Visual Storytelling & Edits',
  'Entertainment & Culture',
];

const INITIAL_REGISTER = {
  email: '',
  password: '',
  fullName: '',
  stageName: '',
  country: '',
  city: '',
  whatsapp: '',
  bio: '',
  platforms: ['TikTok'] as string[],
  profileLinks: '',
  categories: ['Dance & Choreography'] as string[],
  languages: '',
  payoutMethod: 'Mobile Money (M-Pesa / Tigo Pesa / Airtel Money)',
  payoutDetails: '',
  ageStatus: 'adult' as 'adult' | 'minor',
  ageConfirmed: false,
  guardianName: '',
  guardianContact: '',
  photoDataUrl: '',
  photoFilenameLabel: '',
};

export function CreatorNetworkPage({ token, onAuthToken, siteConfig }: CreatorNetworkPageProps) {
  const pageCopy = siteConfig?.pages?.creatorNetwork ?? DEFAULT_SITE_CONFIG.pages.creatorNetwork;
  const [authTab, setAuthTab] = useState<'register' | 'login'>('register');
  const [regForm, setRegForm] = useState(INITIAL_REGISTER);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [dashboard, setDashboard] = useState<CreatorDashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [liveTickSec, setLiveTickSec] = useState(0);

  const [editingProfile, setEditingProfile] = useState(false);
  const [editForm, setEditForm] = useState({
    stageName: '',
    city: '',
    whatsapp: '',
    bio: '',
    languages: '',
    profileLinks: '',
    payoutMethod: '',
    payoutDetails: '',
  });
  const [editMessage, setEditMessage] = useState<string | null>(null);

  const [postForm, setPostForm] = useState({
    title: '',
    platform: 'TikTok',
    contentUrl: '',
    songOrCampaign: '',
    notes: '',
  });
  const [postSubmitting, setPostSubmitting] = useState(false);
  const [postStatusMsg, setPostStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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

  // Smooth per-second ticker for approved posts so creators watch live counts update continuously
  useEffect(() => {
    if (!dashboard || dashboard.stats.approvedPosts === 0) return;
    const tick = window.setInterval(() => {
      setLiveTickSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(tick);
  }, [dashboard]);

  const toggleArrayValue = (field: 'platforms' | 'categories', value: string) => {
    setRegForm((prev) => {
      const exists = prev[field].includes(value);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((v) => v !== value) : [...prev[field], value],
      };
    });
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setAuthError('Profile photo must be JPEG, PNG, or WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setAuthError('Profile photo must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setAuthError(null);
      setRegForm((prev) => ({
        ...prev,
        photoDataUrl: typeof reader.result === 'string' ? reader.result : '',
        photoFilenameLabel: file.name,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!regForm.email.trim() || regForm.password.length < 6) {
      setAuthError('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    if (!regForm.fullName.trim() || !regForm.stageName.trim() || !regForm.country || !regForm.city.trim() || !regForm.whatsapp.trim()) {
      setAuthError('Please complete your full name, stage name, country, city, and WhatsApp.');
      return;
    }
    if (!regForm.ageConfirmed) {
      setAuthError('Please confirm age eligibility or parent/guardian consent.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/creators/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: regForm.email,
          password: regForm.password,
          fullName: regForm.fullName,
          stageName: regForm.stageName,
          country: regForm.country,
          city: regForm.city,
          whatsapp: regForm.whatsapp,
          bio: regForm.bio,
          platforms: regForm.platforms,
          profileLinks: regForm.profileLinks,
          categories: regForm.categories,
          languages: regForm.languages,
          payoutMethod: regForm.payoutMethod,
          payoutDetails: regForm.payoutDetails,
          ageConfirmed: regForm.ageConfirmed,
          isMinorWithGuardianConsent: regForm.ageStatus === 'minor',
          guardianName: regForm.ageStatus === 'minor' ? regForm.guardianName : undefined,
          guardianContact: regForm.ageStatus === 'minor' ? regForm.guardianContact : undefined,
          photoDataUrl: regForm.photoDataUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not create creator account.');
      onAuthToken(data.token);
      setRegForm(INITIAL_REGISTER);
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
    setEditForm({
      stageName: dashboard.profile.stageName,
      city: dashboard.profile.city,
      whatsapp: dashboard.profile.whatsapp,
      bio: dashboard.profile.bio,
      languages: dashboard.profile.languages,
      profileLinks: dashboard.profile.profileLinks,
      payoutMethod: dashboard.profile.payoutMethod,
      payoutDetails: dashboard.profile.payoutDetails,
    });
    setEditMessage(null);
    setEditingProfile(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch('/api/creators/me', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(editForm),
    });
    if (res.ok) {
      setEditingProfile(false);
      setEditMessage('Profile updated.');
      fetchDashboard();
    }
  };

  const handlePostSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setPostStatusMsg(null);
    if (!postForm.title.trim() || !postForm.contentUrl.trim()) {
      setPostStatusMsg({ type: 'err', text: 'Enter your post title and valid http(s) content link.' });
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
    const postEarningsUsd = Number(computedPosts.reduce((acc, p) => acc + p.earningsUsd, 0).toFixed(2));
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Creator Profile Header */}
          <div className="rounded-2xl border border-white/15 bg-[#0B0C10] p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                {dashboard.profile.photoUrl ? (
                  <img
                    src={dashboard.profile.photoUrl}
                    alt={dashboard.profile.stageName}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl object-cover border border-[#25F4EE]/50 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#161922] border border-[#25F4EE]/40 flex items-center justify-center font-display text-2xl font-extrabold text-[#25F4EE] shrink-0">
                    {dashboard.profile.stageName.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#25F4EE]">
                    <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Creator Profile</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-white/60">{dashboard.profile.referenceId}</span>
                  </div>
                  <h1 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-white">
                    {dashboard.profile.stageName}
                  </h1>
                  <p className="text-xs sm:text-sm text-white/70 mt-1">
                    {dashboard.profile.fullName} · {dashboard.profile.city}, {dashboard.profile.country}
                  </p>
                  <p className="text-xs text-white/55 mt-1">
                    {dashboard.profile.platforms.join(' · ')} — {dashboard.profile.categories.join(' · ')}
                  </p>
                  {dashboard.profile.bio && (
                    <p className="mt-2.5 text-sm text-white/80 max-w-2xl leading-relaxed">
                      {dashboard.profile.bio}
                    </p>
                  )}
                </div>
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
                  onClick={startEditProfile}
                  className="rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
                >
                  Edit Profile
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

            {editMessage && (
              <p className="mt-4 text-xs text-[#25F4EE] font-semibold">{editMessage}</p>
            )}

            {editingProfile && (
              <form onSubmit={handleSaveProfile} className="mt-6 pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="block text-xs text-white/60 mb-1">Stage Name</label>
                  <input
                    type="text"
                    value={editForm.stageName}
                    onChange={(e) => setEditForm({ ...editForm, stageName: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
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
                <div className="sm:col-span-2">
                  <label className="block text-xs text-white/60 mb-1">Bio</label>
                  <textarea
                    rows={2}
                    value={editForm.bio}
                    onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div className="sm:col-span-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#25F4EE] px-4 py-2 text-xs font-extrabold text-black"
                  >
                    Save Profile
                  </button>
                </div>
              </form>
            )}
          </div>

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

          {/* Live Counts & Earnings KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6">
              <p className="text-xs text-white/55">Live Total Views (Approved)</p>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-[#25F4EE]">
                {totalLiveViews.toLocaleString()}
              </p>
              <p className="mt-1 text-xs text-white/50">
                {dashboard.stats.approvedPosts} approved · {dashboard.stats.pendingPosts} pending
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6">
              <p className="text-xs text-white/55">Available to Withdraw (USD)</p>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-white">
                ${availableToWithdrawUsd.toFixed(2)}
              </p>
              <p className="mt-1 text-xs text-white/50 tabular-nums">
                Gross: ${grossEarningsUsd.toFixed(2)}
                {manualAdjustmentUsd !== 0 && (
                  <span> ({manualAdjustmentUsd > 0 ? '+' : ''}${manualAdjustmentUsd.toFixed(2)} adj)</span>
                )}
                {pendingWithdrawalsUsd > 0 && (
                  <span> · ${pendingWithdrawalsUsd.toFixed(2)} pending</span>
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6">
              <p className="text-xs text-white/55">Total Paid Out</p>
              <p className="mt-2 font-display text-3xl font-extrabold tabular-nums text-white">
                ${dashboard.profile.paidOutUsd.toFixed(2)}
              </p>
              <p className="mt-1 text-xs text-white/50">
                {dashboard.profile.payoutMethod}
              </p>
            </div>

            <div className="rounded-2xl border border-[#FE2C55]/40 bg-[#120E14] p-6">
              <div className="flex items-center justify-between text-xs text-[#FE2C55]">
                <span>Monthly Payout Schedule</span>
                <Calendar className="w-4 h-4" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-2xl font-extrabold text-white">
                {dashboard.payoutSchedule.nextPayoutLabel}
              </p>
              <p className="mt-1 text-xs text-white/75 tabular-nums">
                Every 26th of the month ({dashboard.payoutSchedule.daysUntilPayout} days left)
              </p>
            </div>
          </div>

          {/* Submit New Post + Withdrawals + Live Posts Feed */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-6">
              <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
              <h2 className="font-display text-xl font-bold text-white">Post Content Link</h2>
              <p className="mt-1.5 text-xs text-white/65 leading-relaxed">
                Submit each video or post you publish. Admin reviews new posts within 15 minutes to
                24 hours. Live counts and earnings begin immediately upon approval.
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
                      onChange={(e) => setPostForm({ ...postForm, songOrCampaign: e.target.value })}
                      placeholder="Track or campaign title"
                      className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contentUrl" className="block text-xs font-semibold text-white/80 mb-1">
                    Published Post URL *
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
                    Notes for Admin
                  </label>
                  <textarea
                    id="postNotes"
                    rows={2}
                    value={postForm.notes}
                    onChange={(e) => setPostForm({ ...postForm, notes: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={postSubmitting || isSuspended}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-60 transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{postSubmitting ? 'Submitting...' : 'Post Link for Review'}</span>
                </button>
              </form>
              </div>

              {/* Withdraw Earnings (26th Monthly Cycle) */}
              <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-5 h-5 text-[#25F4EE]" aria-hidden="true" />
                    <h2 className="font-display text-xl font-bold text-white">Withdraw Earnings</h2>
                  </div>
                  <span className="font-mono text-xs text-[#25F4EE] tabular-nums">
                    Avail: ${availableToWithdrawUsd.toFixed(2)}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-white/65 leading-relaxed">
                  Choose M-Pesa, Wire Transfer, or PayPal. Requests enter Pending Withdrawals for
                  Admin approval and disbursement every 26th of the month ({dashboard.payoutSchedule.nextPayoutLabel}).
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
                  <div>
                    <p className="text-xs font-semibold text-white/80 mb-2">Payment Method *</p>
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
                      <p className="text-xs font-bold text-[#25F4EE]">M-Pesa / Mobile Money Details</p>
                      <div>
                        <label htmlFor="mpesaName" className="block text-xs text-white/75 mb-1">
                          Registered Full Name *
                        </label>
                        <input
                          id="mpesaName"
                          type="text"
                          required
                          value={wdDetails.mpesaFullName}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, mpesaFullName: e.target.value })
                          }
                          placeholder="Full name on M-Pesa registration"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white focus:border-[#25F4EE] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="mpesaPhone" className="block text-xs text-white/75 mb-1">
                          M-Pesa Phone Number (with country code) *
                        </label>
                        <input
                          id="mpesaPhone"
                          type="tel"
                          required
                          value={wdDetails.mpesaPhone}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, mpesaPhone: e.target.value })
                          }
                          placeholder="+254 7XX XXX XXX / +255 7XX XXX XXX"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white focus:border-[#25F4EE] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="mpesaNetwork" className="block text-xs text-white/75 mb-1">
                          Mobile Network / Country *
                        </label>
                        <input
                          id="mpesaNetwork"
                          type="text"
                          required
                          value={wdDetails.mpesaNetwork}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, mpesaNetwork: e.target.value })
                          }
                          placeholder="e.g. Safaricom M-Pesa (Kenya) or Vodacom M-Pesa (Tanzania)"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white focus:border-[#25F4EE] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {wdMethod === 'wire_transfer' && (
                    <div className="space-y-3 rounded-xl border border-white/10 bg-[#12141A] p-4">
                      <p className="text-xs font-bold text-[#25F4EE]">Bank Wire Transfer Details</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label htmlFor="bankAccountName" className="block text-xs text-white/75 mb-1">
                            Account Holder Name *
                          </label>
                          <input
                            id="bankAccountName"
                            type="text"
                            required
                            value={wdDetails.bankAccountName}
                            onChange={(e) =>
                              setWdDetails({ ...wdDetails, bankAccountName: e.target.value })
                            }
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white focus:border-[#25F4EE] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="bankName" className="block text-xs text-white/75 mb-1">
                            Bank Name *
                          </label>
                          <input
                            id="bankName"
                            type="text"
                            required
                            value={wdDetails.bankName}
                            onChange={(e) =>
                              setWdDetails({ ...wdDetails, bankName: e.target.value })
                            }
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white focus:border-[#25F4EE] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="bankAccNum" className="block text-xs text-white/75 mb-1">
                            Account Number / IBAN *
                          </label>
                          <input
                            id="bankAccNum"
                            type="text"
                            required
                            value={wdDetails.bankAccountNumber}
                            onChange={(e) =>
                              setWdDetails({ ...wdDetails, bankAccountNumber: e.target.value })
                            }
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs font-mono text-white focus:border-[#25F4EE] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label htmlFor="bankSwift" className="block text-xs text-white/75 mb-1">
                            SWIFT / BIC Code *
                          </label>
                          <input
                            id="bankSwift"
                            type="text"
                            required
                            value={wdDetails.bankSwiftCode}
                            onChange={(e) =>
                              setWdDetails({ ...wdDetails, bankSwiftCode: e.target.value })
                            }
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs font-mono text-white focus:border-[#25F4EE] focus:outline-none"
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="bankCountry" className="block text-xs text-white/75 mb-1">
                          Bank Country *
                        </label>
                        <input
                          id="bankCountry"
                          type="text"
                          required
                          value={wdDetails.bankCountry}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, bankCountry: e.target.value })
                          }
                          placeholder="e.g. Kenya, Tanzania, Nigeria, Uganda"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white focus:border-[#25F4EE] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {wdMethod === 'paypal' && (
                    <div className="space-y-3 rounded-xl border border-white/10 bg-[#12141A] p-4">
                      <p className="text-xs font-bold text-[#25F4EE]">PayPal Payout Details</p>
                      <div>
                        <label htmlFor="paypalEmail" className="block text-xs text-white/75 mb-1">
                          PayPal Email Address *
                        </label>
                        <input
                          id="paypalEmail"
                          type="email"
                          required
                          value={wdDetails.paypalEmail}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, paypalEmail: e.target.value })
                          }
                          placeholder="payments@example.com"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white focus:border-[#25F4EE] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="paypalName" className="block text-xs text-white/75 mb-1">
                          PayPal Account Holder Name *
                        </label>
                        <input
                          id="paypalName"
                          type="text"
                          required
                          value={wdDetails.paypalAccountName}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, paypalAccountName: e.target.value })
                          }
                          placeholder="Full name on PayPal account"
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-xs text-white focus:border-[#25F4EE] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label htmlFor="wdNote" className="block text-xs font-semibold text-white/80 mb-1">
                      Note for Admin (optional)
                    </label>
                    <input
                      id="wdNote"
                      type="text"
                      value={wdNote}
                      onChange={(e) => setWdNote(e.target.value)}
                      placeholder="Any delivery instruction or reference"
                      className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2 text-xs text-white focus:border-[#25F4EE] focus:outline-none"
                    />
                  </div>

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
            </div>

            {/* Creator Posts & Live Counts */}
            <div className="lg:col-span-7 space-y-6">
              <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
                <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Your Posted Content &amp; Live Counts
                    </h2>
                    <p className="text-xs text-white/55 mt-0.5">
                      Approved posts count live views and accrue earnings automatically.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-white/60 tabular-nums">
                    {computedPosts.length} posts
                  </span>
                </div>

                {computedPosts.length === 0 ? (
                  <div className="py-12 text-center text-sm text-white/60">
                    No posts submitted yet. Submit your first content link on the left to begin.
                  </div>
                ) : (
                  <div className="divide-y divide-white/10">
                    {computedPosts.map((post) => (
                      <div key={post.id} className="py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                                Rejected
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
                          {post.adminNote && (
                            <p className="text-xs text-white/60">Admin note: {post.adminNote}</p>
                          )}
                        </div>

                        <div className="flex sm:flex-col items-end justify-between sm:justify-center gap-1 shrink-0 text-right">
                          <div>
                            <p className="text-[11px] text-white/50">Live Views</p>
                            <p className="font-mono text-lg font-bold tabular-nums text-white">
                              {post.liveViews.toLocaleString()}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] text-white/50">Earned</p>
                            <p className="font-mono text-sm font-bold tabular-nums text-[#25F4EE]">
                              ${post.earningsUsd.toFixed(2)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Withdrawal Requests & Status Tracker */}
              <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-white">
                    Withdrawal Requests &amp; 26th Payout Status
                  </h2>
                  <span className="font-mono text-xs text-white/55 tabular-nums">
                    {withdrawalsList.length} requests
                  </span>
                </div>
                <p className="mt-1 text-xs text-white/60">
                  Withdrawals go to Admin Pending Withdrawals. Once approved and paid out on the
                  26th, status updates to Completed.
                </p>

                {withdrawalsList.length === 0 ? (
                  <p className="mt-4 text-xs text-white/50 py-4 border-t border-white/10">
                    No withdrawal requests yet. Submit a payout request on the left when you have an
                    available balance.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-white/10 border-t border-white/10">
                    {withdrawalsList.map((w) => (
                      <div key={w.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-white/50">{w.referenceId}</span>
                            <span aria-hidden="true">·</span>
                            <span className="text-white/75">{w.payoutCycleLabel}</span>
                            <span aria-hidden="true">·</span>
                            {w.status === 'completed' && (
                              <span className="font-bold text-emerald-400">Completed &amp; Paid</span>
                            )}
                            {w.status === 'approved' && (
                              <span className="font-bold text-[#25F4EE]">Approved for 26th Payout</span>
                            )}
                            {w.status === 'pending' && (
                              <span className="font-bold text-amber-300">Pending Admin Approval</span>
                            )}
                            {w.status === 'declined' && (
                              <span className="font-bold text-[#FE2C55]">Declined (Balance Returned)</span>
                            )}
                          </div>
                          <p className="text-white/85 font-semibold">{formatWithdrawalDest(w)}</p>
                          {w.transactionRef && (
                            <p className="text-emerald-300 font-mono">Tx Ref: {w.transactionRef}</p>
                          )}
                          {w.adminNote && (
                            <p className="text-white/60">Admin note: {w.adminNote}</p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono text-base font-bold tabular-nums text-[#25F4EE]">
                            ${w.amountUsd.toFixed(2)}
                          </p>
                          <p className="text-[11px] text-white/45">
                            {new Date(w.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Monthly Payouts (26th of the Month) */}
              <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-7">
                <h2 className="font-display text-lg font-bold text-white">
                  Monthly Payout History (26th of Every Month)
                </h2>
                <p className="mt-1 text-xs text-white/60">
                  All verified creator earnings are settled monthly on the 26th to your saved payout
                  account ({dashboard.profile.payoutDetails || dashboard.profile.whatsapp}).
                </p>

                {dashboard.payouts.length === 0 ? (
                  <p className="mt-4 text-xs text-white/50 py-4 border-t border-white/10">
                    No payouts settled yet. Next payout cycle: {dashboard.payoutSchedule.nextPayoutLabel}.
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
      </div>
    );
  }

  // ==================== UNAUTHENTICATED: CREATE ACCOUNT / SIGN IN ====================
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
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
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
              Create Creator Account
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
              Creator Sign In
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
                Sign in to Creator Dashboard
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
                <label htmlFor="loginPassword" className="block text-xs font-semibold mb-1.5">
                  Password *
                </label>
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
          ) : (
            <form
              onSubmit={handleRegister}
              className="rounded-2xl border border-black/10 bg-white p-6 sm:p-10 space-y-6"
              noValidate
            >
              <div>
                <h2 className="font-display text-2xl font-bold text-[#111215]">
                  Create Your Creator Account &amp; Profile
                </h2>
                <p className="mt-1 text-xs text-black/65">
                  Monthly payouts are settled every 26th of the month.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="regEmail" className="block text-xs font-semibold mb-1.5">
                    Email address *
                  </label>
                  <input
                    id="regEmail"
                    type="email"
                    required
                    value={regForm.email}
                    onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                    placeholder="creator@example.com"
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="regPassword" className="block text-xs font-semibold mb-1.5">
                    Account password (min 6 chars) *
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
                  <label htmlFor="regFullName" className="block text-xs font-semibold mb-1.5">
                    Full name *
                  </label>
                  <input
                    id="regFullName"
                    type="text"
                    required
                    value={regForm.fullName}
                    onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="regStageName" className="block text-xs font-semibold mb-1.5">
                    Creator / stage name *
                  </label>
                  <input
                    id="regStageName"
                    type="text"
                    required
                    value={regForm.stageName}
                    onChange={(e) => setRegForm({ ...regForm, stageName: e.target.value })}
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="regCountry" className="block text-xs font-semibold mb-1.5">
                    Country *
                  </label>
                  <select
                    id="regCountry"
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
                  <label htmlFor="regCity" className="block text-xs font-semibold mb-1.5">
                    City *
                  </label>
                  <input
                    id="regCity"
                    type="text"
                    required
                    value={regForm.city}
                    onChange={(e) => setRegForm({ ...regForm, city: e.target.value })}
                    placeholder="e.g. Dar es Salaam, Nairobi, Lagos"
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="regWhatsapp" className="block text-xs font-semibold mb-1.5">
                    WhatsApp number *
                  </label>
                  <input
                    id="regWhatsapp"
                    type="tel"
                    required
                    value={regForm.whatsapp}
                    onChange={(e) => setRegForm({ ...regForm, whatsapp: e.target.value })}
                    placeholder="+255 / +254 / +234 ..."
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="regPhoto" className="block text-xs font-semibold mb-1.5">
                    Profile photo (optional, max 2 MB)
                  </label>
                  <label
                    htmlFor="regPhoto"
                    className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-black/25 px-3.5 py-2.5 text-xs text-black/75 cursor-pointer hover:border-black/50"
                  >
                    <span className="truncate">{regForm.photoFilenameLabel || 'Upload photo...'}</span>
                    <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <input
                      id="regPhoto"
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoUpload}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label htmlFor="regBio" className="block text-xs font-semibold mb-1.5">
                  Creator bio
                </label>
                <textarea
                  id="regBio"
                  rows={2}
                  value={regForm.bio}
                  onChange={(e) => setRegForm({ ...regForm, bio: e.target.value })}
                  placeholder="Briefly describe your creative style and audience..."
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="payoutMethod" className="block text-xs font-semibold mb-1.5">
                    Monthly payout method (paid every 26th)
                  </label>
                  <select
                    id="payoutMethod"
                    value={regForm.payoutMethod}
                    onChange={(e) => setRegForm({ ...regForm, payoutMethod: e.target.value })}
                    className="w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  >
                    <option value="Mobile Money (M-Pesa / Tigo Pesa / Airtel Money)">
                      Mobile Money (M-Pesa / Tigo Pesa / Airtel Money)
                    </option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="PayPal / International">PayPal / International</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="payoutDetails" className="block text-xs font-semibold mb-1.5">
                    Payout phone or account number
                  </label>
                  <input
                    id="payoutDetails"
                    type="text"
                    value={regForm.payoutDetails}
                    onChange={(e) => setRegForm({ ...regForm, payoutDetails: e.target.value })}
                    placeholder="Number or account for 26th payouts"
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold mb-2">Social media platforms *</p>
                <div className="flex flex-wrap gap-2">
                  {PLATFORMS.map((p) => {
                    const selected = regForm.platforms.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => toggleArrayValue('platforms', p)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                          selected
                            ? 'bg-black text-[#25F4EE] border-black'
                            : 'bg-white text-black border-black/15 hover:border-black/40'
                        }`}
                      >
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold mb-2">Content categories *</p>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((c) => {
                    const selected = regForm.categories.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleArrayValue('categories', c)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                          selected
                            ? 'bg-[#D91B47] text-white border-[#D91B47]'
                            : 'bg-white text-black border-black/15 hover:border-black/40'
                        }`}
                      >
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="regProfileLinks" className="block text-xs font-semibold mb-1.5">
                    Social media links
                  </label>
                  <input
                    id="regProfileLinks"
                    type="text"
                    value={regForm.profileLinks}
                    onChange={(e) => setRegForm({ ...regForm, profileLinks: e.target.value })}
                    placeholder="https://tiktok.com/@..."
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="regLanguages" className="block text-xs font-semibold mb-1.5">
                    Languages
                  </label>
                  <input
                    id="regLanguages"
                    type="text"
                    value={regForm.languages}
                    onChange={(e) => setRegForm({ ...regForm, languages: e.target.value })}
                    placeholder="Swahili, English, French..."
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                  />
                </div>
              </div>

              {/* Age & Guardian Safeguarding */}
              <div className="rounded-xl border border-black/10 bg-[#F7F7F8] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4 text-[#D91B47]" aria-hidden="true" />
                  <span>Age Confirmation &amp; Safeguarding *</span>
                </div>
                <div className="flex flex-wrap gap-4 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="ageStatus"
                      checked={regForm.ageStatus === 'adult'}
                      onChange={() => setRegForm({ ...regForm, ageStatus: 'adult' })}
                    />
                    <span>18 years or older</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="ageStatus"
                      checked={regForm.ageStatus === 'minor'}
                      onChange={() => setRegForm({ ...regForm, ageStatus: 'minor' })}
                    />
                    <span>Under 18 (guardian consent required)</span>
                  </label>
                </div>

                {regForm.ageStatus === 'minor' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <input
                      type="text"
                      placeholder="Parent/guardian full name *"
                      value={regForm.guardianName}
                      onChange={(e) => setRegForm({ ...regForm, guardianName: e.target.value })}
                      className="rounded-lg border border-black/15 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Guardian email or WhatsApp *"
                      value={regForm.guardianContact}
                      onChange={(e) => setRegForm({ ...regForm, guardianContact: e.target.value })}
                      className="rounded-lg border border-black/15 bg-white px-3 py-2 text-xs"
                    />
                  </div>
                )}

                <label className="flex items-start gap-2 text-xs text-black/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regForm.ageConfirmed}
                    onChange={(e) => setRegForm({ ...regForm, ageConfirmed: e.target.checked })}
                    className="mt-0.5"
                  />
                  <span>
                    I confirm the age information above is accurate and consent to VYBZ NETWORK
                    terms.
                  </span>
                </label>
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-lg bg-black px-6 py-3.5 text-sm font-extrabold text-[#25F4EE] hover:bg-neutral-900 disabled:opacity-60 transition-colors"
              >
                {authLoading ? 'Creating Account...' : 'Create Account & Open Profile Dashboard'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
