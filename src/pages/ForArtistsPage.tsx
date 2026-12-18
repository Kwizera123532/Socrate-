import React, { useCallback, useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  Grid3X3,
  Heart,
  Lock,
  Play,
  Plus,
  PlusCircle,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { AFRICAN_COUNTRIES, DEFAULT_SITE_CONFIG } from '../content/platformContent';
import { fetchJsonSafe } from '../lib/safeFetch';
import { useVybzTheme } from '../lib/theme';
import {
  ArtistDashboardData,
  ArtistSubmissionItem,
  CommunityUserSummary,
  DirectMessageThreadSummary,
  SiteContentConfig,
} from '../types/platform';
import { EditorialImage } from '../components/EditorialImage';
import { ForgotPasswordPanel } from '../components/ForgotPasswordPanel';
import {
  AffiliationMonetizationPanel,
  CommunityDiscoveryPanel,
  CommunityMessagesPanel,
  TikTokBottomNav,
  TikTokProfileHeader,
} from '../components/CommunityNetworkSection';

interface ForArtistsPageProps {
  token: string | null;
  onAuthToken: (token: string | null) => void;
  siteConfig?: SiteContentConfig;
}

const LINK_PLATFORMS = [
  'TikTok',
  'YouTube',
  'Instagram',
  'Spotify',
  'Audiomack',
  'Boomplay',
  'Apple Music',
  'Other Link',
];

function formatGridViews(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(val);
}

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

export function ForArtistsPage({ token, onAuthToken, siteConfig }: ForArtistsPageProps) {
  const pageCopy = siteConfig?.pages?.artists ?? DEFAULT_SITE_CONFIG.pages.artists;
  const { theme } = useVybzTheme();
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

  const [dashboard, setDashboard] = useState<ArtistDashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [liveTickSec, setLiveTickSec] = useState(0);
  const [socialStats, setSocialStats] = useState({ followersCount: 0, followingCount: 0 });
  const [unreadInboxCount, setUnreadInboxCount] = useState(0);

  const [activeTab, setActiveTab] = useState<
    'links' | 'discover' | 'monetization' | 'settings' | 'messages'
  >('links');
  const [chatPeer, setChatPeer] = useState<CommunityUserSummary | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [selectedSubmissionModal, setSelectedSubmissionModal] =
    useState<ArtistSubmissionItem | null>(null);

  const [editingProfile, setEditingProfile] = useState(false);
  const [editForm, setEditForm] = useState({
    artistName: '',
    stageName: '',
    handle: '',
    country: '',
    phoneOrWhatsapp: '',
    socialLinks: '',
    bio: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [editMessage, setEditMessage] = useState<string | null>(null);

  const [chatSettingsMsg, setChatSettingsMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [chatSettingsForm, setChatSettingsForm] = useState({
    chatAccessMode: 'free' as 'free' | 'paid',
    chatFeeUsd: '10',
    chatPayoutMethod: 'M-Pesa',
    chatPayoutDetails: '',
  });
  const [savingChatSettings, setSavingChatSettings] = useState(false);

  const [linkForm, setLinkForm] = useState({
    songTitle: '',
    contentLink: '',
    platform: 'TikTok',
    objective: 'Dance challenge & creator push',
    notes: '',
  });
  const [submittingLink, setSubmittingLink] = useState(false);
  const [linkMsg, setLinkMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchSocialStats = useCallback(
    async (userId: string) => {
      if (!token) return;
      try {
        const [{ res, data }, { res: msgRes, data: msgData }] = await Promise.all([
          fetchJsonSafe<{ user?: { followersCount?: number; followingCount?: number } }>(
            `/api/community/users/${encodeURIComponent(userId)}`,
            { headers: { Authorization: `Bearer ${token}` } },
          ),
          fetchJsonSafe<{ threads?: DirectMessageThreadSummary[] }>('/api/community/messages', {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        if (res.ok && data?.user) {
          setSocialStats({
            followersCount: data.user.followersCount ?? 0,
            followingCount: data.user.followingCount ?? 0,
          });
        }
        if (msgRes.ok && Array.isArray(msgData?.threads)) {
          setUnreadInboxCount(
            msgData.threads.reduce((sum, t) => sum + (t.unreadCount || 0), 0),
          );
        }
      } catch {
        // Silent retry
      }
    },
    [token],
  );

  const fetchDashboard = useCallback(async () => {
    if (!token) return;
    setDashLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<ArtistDashboardData>('/api/artists/me/dashboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onAuthToken(null);
        setDashboard(null);
        return;
      }
      if (!res.ok) return;
      setDashboard(data);
      setLiveTickSec(0);
      setChatSettingsForm({
        chatAccessMode: data.profile.chatAccessMode === 'paid' ? 'paid' : 'free',
        chatFeeUsd: String(
          data.profile.chatFeeUsd && data.profile.chatFeeUsd > 0 ? data.profile.chatFeeUsd : 10,
        ),
        chatPayoutMethod: data.profile.chatPayoutMethod || 'M-Pesa',
        chatPayoutDetails: data.profile.chatPayoutDetails || '',
      });
      fetchSocialStats(data.profile.id);
    } catch {
      // Silent retry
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
    const syncTimer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchDashboard();
    }, 12000);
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
      const { res, data } = await fetchJsonSafe<{ token: string; error?: string }>(
        '/api/artists/register',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fullName: regForm.fullName.trim(),
            email: regForm.email.trim(),
            password: regForm.password,
            confirmPassword: regForm.confirmPassword,
            referralCode: regForm.referralCode.trim() || undefined,
          }),
        },
      );
      if (!res.ok) throw new Error(data.error || 'Could not create artist account.');
      onAuthToken(data.token);
      setRegForm({
        fullName: '',
        email: '',
        password: '',
        confirmPassword: '',
        referralCode: '',
      });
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
      const { res, data } = await fetchJsonSafe<{ token: string; error?: string }>(
        '/api/artists/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(loginForm),
        },
      );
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
      artistName: dashboard.profile.artistName || '',
      stageName: dashboard.profile.stageName || '',
      handle: dashboard.profile.handle || '',
      country: dashboard.profile.country || '',
      phoneOrWhatsapp: dashboard.profile.phoneOrWhatsapp || '',
      socialLinks: dashboard.profile.socialLinks || '',
      bio: dashboard.profile.bio || '',
    });
    setEditMessage(null);
    setEditingProfile(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    try {
      const { res, data } = await fetchJsonSafe<{ error?: string }>('/api/artists/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editForm),
      });
      if (!res.ok) {
        setEditMessage(data.error || 'Could not update profile.');
        return;
      }
      setEditingProfile(false);
      setEditMessage('Artist profile updated permanently.');
      fetchDashboard();
    } catch (err) {
      setEditMessage(err instanceof Error ? err.message : 'Unable to update profile right now.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveChatSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setChatSettingsMsg(null);
    const fee = chatSettingsForm.chatAccessMode === 'paid' ? Number(chatSettingsForm.chatFeeUsd) : 0;
    if (chatSettingsForm.chatAccessMode === 'paid' && (!Number.isFinite(fee) || fee <= 0)) {
      setChatSettingsMsg({
        type: 'err',
        text: 'Enter a valid USD fee greater than $0.00 for Paid Chat.',
      });
      return;
    }
    setSavingChatSettings(true);
    try {
      const { res, data } = await fetchJsonSafe<{ error?: string }>('/api/artists/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          chatAccessMode: chatSettingsForm.chatAccessMode,
          chatFeeUsd: Number(fee.toFixed(2)),
          chatPayoutMethod: chatSettingsForm.chatPayoutMethod.trim(),
          chatPayoutDetails: chatSettingsForm.chatPayoutDetails.trim(),
        }),
      });
      if (!res.ok) {
        throw new Error(data.error || 'Could not save chat membership settings.');
      }
      setChatSettingsMsg({
        type: 'ok',
        text:
          chatSettingsForm.chatAccessMode === 'paid'
            ? `Paid Chat Membership enabled ($${fee.toFixed(2)} USD via VYBZ Admin Escrow). Your payout details stay strictly private to Admin.`
            : 'Free Chat enabled. All VYBZ members can message you without paying a chat fee.',
      });
      fetchDashboard();
    } catch (err) {
      setChatSettingsMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save chat settings.',
      });
    } finally {
      setSavingChatSettings(false);
    }
  };

  const handleUploadProfilePhoto = async (photoDataUrl: string) => {
    if (!token) return;
    const { res, data } = await fetchJsonSafe<{ error?: string }>('/api/artists/me', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ photoDataUrl }),
    });
    if (!res.ok) {
      throw new Error(data.error || 'Could not upload profile photo.');
    }
    setEditMessage('Official profile photo updated.');
    fetchDashboard();
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setLinkMsg(null);
    if (!linkForm.songTitle.trim() || !linkForm.contentLink.trim()) {
      setLinkMsg({
        type: 'err',
        text: 'Please enter a song/content title and valid http(s) link.',
      });
      return;
    }
    setSubmittingLink(true);
    try {
      const { res, data } = await fetchJsonSafe<{ error?: string; message?: string }>(
        '/api/artists/me/submissions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(linkForm),
        },
      );
      if (!res.ok) throw new Error(data.error || 'Could not submit content link.');
      setLinkMsg({
        type: 'ok',
        text:
          data.message || 'Link sent directly to Admin. Review takes 15 minutes up to 24 hours.',
      });
      setLinkForm({
        songTitle: '',
        contentLink: '',
        platform: 'TikTok',
        objective: 'Dance challenge & creator push',
        notes: '',
      });
      setShowSubmitModal(false);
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

  // ==================== AUTHENTICATED TIKTOK-STYLE ARTIST DASHBOARD ====================
  if (token && dashboard) {
    const liveSubmissions = dashboard.submissions.map((item) => {
      if (item.status !== 'approved') return item;
      return {
        ...item,
        liveViews: item.liveViews + Math.floor(liveTickSec * item.liveRatePerSec),
      };
    });
    const totalLiveViews = liveSubmissions.reduce((acc, s) => acc + s.liveViews, 0);

    const bottomActiveSection =
      activeTab === 'discover'
        ? 'discover'
        : activeTab === 'messages'
          ? 'inbox'
          : activeTab === 'links'
            ? 'me'
            : 'home';

    return (
      <div
        className={`${
          theme === 'dark' ? 'dark bg-[#000000] text-white' : 'bg-[#FFFFFF] text-[#0F1115]'
        } min-h-screen pt-4 sm:pt-6 pb-24 transition-colors`}
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-6 space-y-5">
          {/* Centered TikTok-Style Artist Header */}
          <TikTokProfileHeader
            role="artist"
            displayName={dashboard.profile.stageName}
            fullName={dashboard.profile.artistName}
            handle={dashboard.profile.handle || dashboard.profile.stageName}
            referenceId={dashboard.profile.referenceId}
            bio={dashboard.profile.bio || ''}
            country={dashboard.profile.country || 'Pan-Africa'}
            photoUrl={dashboard.profile.photoUrl}
            referralCode={dashboard.profile.referralCode}
            followingCount={socialStats.followingCount}
            followersCount={socialStats.followersCount}
            totalViews={totalLiveViews}
            chatAccessMode={dashboard.profile.chatAccessMode === 'paid' ? 'paid' : 'free'}
            chatFeeUsd={dashboard.profile.chatFeeUsd || 0}
            syncing={dashLoading}
            onSync={fetchDashboard}
            onSignOut={() => onAuthToken(null)}
            onToggleEdit={startEditProfile}
            editing={editingProfile}
            onUploadPhoto={handleUploadProfilePhoto}
            onOpenDiscover={() => setActiveTab('discover')}
            onOpenMonetization={() => setActiveTab('monetization')}
            onOpenSubmit={() => setShowSubmitModal(true)}
            onOpenChatSettings={() => setActiveTab('settings')}
          />

          {editMessage && (
            <div
              role="status"
              className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-[#25F4EE]"
            >
              {editMessage}
            </div>
          )}

          {editingProfile && (
            <form
              onSubmit={handleSaveProfile}
              className="rounded-3xl border border-black/10 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#0B0C10] p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-sm"
            >
              <div>
                <label className="block text-xs text-black/60 dark:text-white/60 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={editForm.artistName}
                  onChange={(e) => setEditForm({ ...editForm, artistName: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs text-black/60 dark:text-white/60 mb-1">
                  Artist Stage Name
                </label>
                <input
                  type="text"
                  value={editForm.stageName}
                  onChange={(e) => setEditForm({ ...editForm, stageName: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs text-black/60 dark:text-white/60 mb-1">
                  @Handle
                </label>
                <input
                  type="text"
                  value={editForm.handle}
                  onChange={(e) => setEditForm({ ...editForm, handle: e.target.value })}
                  placeholder="@yourhandle"
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-black/60 dark:text-white/60 mb-1">
                  Country
                </label>
                <select
                  value={editForm.country}
                  onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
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
                <label className="block text-xs text-black/60 dark:text-white/60 mb-1">
                  Private Phone / WhatsApp (Hidden from users)
                </label>
                <input
                  type="tel"
                  value={editForm.phoneOrWhatsapp}
                  onChange={(e) =>
                    setEditForm({ ...editForm, phoneOrWhatsapp: e.target.value })
                  }
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs text-black/60 dark:text-white/60 mb-1">
                  Streaming Links
                </label>
                <input
                  type="text"
                  value={editForm.socialLinks}
                  onChange={(e) => setEditForm({ ...editForm, socialLinks: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs text-black/60 dark:text-white/60 mb-1">
                  Artist Bio
                </label>
                <textarea
                  rows={2}
                  value={editForm.bio}
                  onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                  placeholder="Share your sound, latest release, and collaborations..."
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="rounded-lg border border-black/15 dark:border-white/20 px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="rounded-lg bg-[#0F1115] text-white dark:bg-[#25F4EE] dark:text-black px-5 py-2 text-xs font-extrabold hover:opacity-90"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          )}

          {dashboard.profile.accountStatus === 'suspended' && (
            <div
              role="alert"
              className="rounded-2xl border border-[#FE2C55]/50 bg-[#FE2C55]/10 px-6 py-4 text-sm text-[#FE2C55]"
            >
              <p className="font-bold">Account Notice: Temporarily Restricted by Admin</p>
              <p className="text-xs text-black/75 dark:text-white/80 mt-1">
                {dashboard.profile.adminDashboardNote ||
                  'Please reach out via the Contact page or Chat with Team for account review.'}
              </p>
            </div>
          )}

          {dashboard.profile.accountStatus !== 'suspended' && dashboard.profile.adminDashboardNote && (
            <div
              role="status"
              className="rounded-2xl border border-[#25F4EE]/50 bg-[#25F4EE]/10 px-5 py-3.5 text-sm"
            >
              <p className="text-xs font-bold text-[#0F1115] dark:text-[#25F4EE]">
                Message from VYBZ Admin
              </p>
              <p className="mt-1 text-xs sm:text-sm text-black/80 dark:text-white/90">
                {dashboard.profile.adminDashboardNote}
              </p>
            </div>
          )}

          {/* 4-Icon TikTok Profile Tab Bar */}
          <div className="border-b border-black/10 dark:border-white/15 grid grid-cols-4">
            {(
              [
                ['links', 'Music Grid', Grid3X3],
                ['discover', 'Discover', Bookmark],
                ['monetization', 'Monetization', Heart],
                ['settings', 'Chat & Privacy', Lock],
              ] as const
            ).map(([key, label, Icon]) => {
              const active = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={label}
                  title={label}
                  onClick={() => setActiveTab(key)}
                  className={`relative flex items-center justify-center gap-1.5 py-3 text-xs font-bold transition-colors ${
                    active
                      ? 'text-[#0F1115] dark:text-white'
                      : 'text-black/45 dark:text-white/45 hover:text-black dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  <span className="hidden sm:inline">{label}</span>
                  {active && (
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-0.5 bg-[#0F1115] dark:bg-white rounded-full" />
                  )}
                </button>
              );
            })}
          </div>

          {/* TAB 1: TIKTOK 3-COLUMN MUSIC & LINK GRID */}
          {activeTab === 'links' && (
            <div className="space-y-4">
              {/* Upload Prompt Row matching TikTok screenshot */}
              <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#0B0C10] px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlusCircle
                    className="w-5 h-5 text-black/70 dark:text-[#25F4EE] shrink-0"
                    aria-hidden="true"
                  />
                  <p className="text-xs sm:text-sm font-medium text-black/75 dark:text-white/80 truncate">
                    Submit your music or release link to track live counts
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(true)}
                  className="rounded-full bg-[#0F1115] text-white dark:bg-[#25F4EE] dark:text-black px-4 py-1.5 text-xs font-extrabold hover:opacity-90 shrink-0"
                >
                  Upload
                </button>
              </div>

              {linkMsg && (
                <div
                  role="status"
                  className={`rounded-2xl px-4 py-3 text-xs border ${
                    linkMsg.type === 'ok'
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-[#25F4EE]'
                      : 'bg-[#FE2C55]/10 border-[#FE2C55]/40 text-[#FE2C55]'
                  }`}
                >
                  {linkMsg.text}
                </div>
              )}

              {liveSubmissions.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-black/15 dark:border-white/15 py-16 px-6 text-center space-y-3">
                  <p className="font-display text-base font-bold">No music links submitted yet</p>
                  <p className="text-xs text-black/55 dark:text-white/55 max-w-sm mx-auto">
                    Tap <strong>Upload</strong> above or the <strong>+</strong> button below to
                    send your first music link to Admin for review (15 min – 24 hrs).
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                  {liveSubmissions.map((item, idx) => {
                    const bgTones = [
                      'from-[#1E1420] via-[#13111C] to-[#09090E]',
                      'from-[#111E24] via-[#0F161D] to-[#090B0E]',
                      'from-[#1B1914] via-[#141310] to-[#09090B]',
                    ];
                    const tone = bgTones[idx % bgTones.length];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedSubmissionModal(item)}
                        className={`group relative aspect-[3/4] rounded-xl overflow-hidden bg-gradient-to-br ${tone} text-white text-left p-2.5 sm:p-3 flex flex-col justify-between border border-black/10 dark:border-white/10 hover:border-[#25F4EE] transition-all`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="rounded bg-black/55 backdrop-blur-xs px-1.5 py-0.5 text-[10px] font-bold">
                            {item.platform}
                          </span>
                          {item.status === 'approved' ? (
                            <span
                              title="Approved & Counting Live"
                              className="w-2 h-2 rounded-full bg-[#25F4EE] shadow-[0_0_8px_#25F4EE]"
                            />
                          ) : item.status === 'pending_review' ? (
                            <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300">
                              Pending
                            </span>
                          ) : (
                            <span className="rounded bg-[#FE2C55]/25 px-1.5 py-0.5 text-[9px] font-bold text-[#FE2C55]">
                              Rejected
                            </span>
                          )}
                        </div>

                        <div className="my-auto">
                          <p className="font-display text-xs sm:text-sm font-bold leading-snug line-clamp-3 group-hover:text-[#25F4EE] transition-colors">
                            {item.songTitle}
                          </p>
                          <p className="mt-1 text-[10px] text-white/60 truncate">
                            {item.objective}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-1 text-[11px] font-bold tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Play className="w-3 h-3 fill-white" aria-hidden="true" />
                            <span>
                              {item.status === 'approved' ? formatGridViews(item.liveViews) : '—'}
                            </span>
                          </span>
                          <span className="text-[10px] text-white/50 font-mono">
                            {item.referenceId.slice(-6)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DISCOVER & FOLLOW */}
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

          {/* TAB 3: MONETIZATION (Affiliation $10 / 5 Users, $0 Min) */}
          {activeTab === 'monetization' && <AffiliationMonetizationPanel token={token} />}

          {/* TAB 4: CHAT MEMBERSHIP & PRIVACY SETTINGS (Lock Tab) */}
          {activeTab === 'settings' && (
            <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-6 sm:p-8 space-y-6 shadow-sm dark:shadow-none">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-bold text-[#FE2C55]">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>Paid Chat Membership &amp; Contact Privacy</span>
                </div>
                <h2 className="font-display text-2xl font-extrabold">
                  Control Who Can Message You &amp; Set Chat Access Fee
                </h2>
                <p className="text-xs text-black/65 dark:text-white/65 max-w-2xl leading-relaxed">
                  Your phone number, email, and payout accounts remain strictly hidden from all
                  users. Choose whether messaging you is free or requires a Paid Chat Membership
                  verified through VYBZ Admin Escrow.
                </p>
              </div>

              {chatSettingsMsg && (
                <div
                  role="status"
                  className={`rounded-xl px-4 py-3 text-xs border ${
                    chatSettingsMsg.type === 'ok'
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                      : 'bg-[#FE2C55]/10 border-[#FE2C55]/40 text-[#FE2C55]'
                  }`}
                >
                  {chatSettingsMsg.text}
                </div>
              )}

              <form onSubmit={handleSaveChatSettings} className="space-y-5 text-sm">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setChatSettingsForm({ ...chatSettingsForm, chatAccessMode: 'free' })
                    }
                    className={`rounded-2xl border p-4 text-left transition-colors ${
                      chatSettingsForm.chatAccessMode === 'free'
                        ? 'border-[#25F4EE] bg-[#25F4EE]/15'
                        : 'border-black/10 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A]'
                    }`}
                  >
                    <p className="font-display font-bold">Free Chat</p>
                    <p className="text-xs text-black/60 dark:text-white/60 mt-1">
                      Creators and artists can message you freely. Your personal contacts remain hidden.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setChatSettingsForm({ ...chatSettingsForm, chatAccessMode: 'paid' })
                    }
                    className={`rounded-2xl border p-4 text-left transition-colors ${
                      chatSettingsForm.chatAccessMode === 'paid'
                        ? 'border-[#FE2C55] bg-[#FE2C55]/15'
                        : 'border-black/10 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A]'
                    }`}
                  >
                    <p className="font-display font-bold flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-[#FE2C55]" aria-hidden="true" />
                      <span>Paid Chat Membership</span>
                    </p>
                    <p className="text-xs text-black/60 dark:text-white/60 mt-1">
                      Senders pay your chat fee to VYBZ Admin Escrow first; Admin confirms and opens chat.
                    </p>
                  </button>
                </div>

                {chatSettingsForm.chatAccessMode === 'paid' && (
                  <div className="rounded-2xl border border-black/10 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Chat Membership Fee (USD) *
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="0.5"
                        required
                        value={chatSettingsForm.chatFeeUsd}
                        onChange={(e) =>
                          setChatSettingsForm({ ...chatSettingsForm, chatFeeUsd: e.target.value })
                        }
                        className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Your Private Payout Method (Admin Only)
                      </label>
                      <select
                        value={chatSettingsForm.chatPayoutMethod}
                        onChange={(e) =>
                          setChatSettingsForm({
                            ...chatSettingsForm,
                            chatPayoutMethod: e.target.value,
                          })
                        }
                        className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                      >
                        <option value="M-Pesa">M-Pesa</option>
                        <option value="Wire Transfer">Wire Transfer</option>
                        <option value="PayPal">PayPal</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">
                        Your Payout Phone / Account (Hidden from users)
                      </label>
                      <input
                        type="text"
                        value={chatSettingsForm.chatPayoutDetails}
                        onChange={(e) =>
                          setChatSettingsForm({
                            ...chatSettingsForm,
                            chatPayoutDetails: e.target.value,
                          })
                        }
                        placeholder="e.g. +2547... or PayPal email"
                        className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('messages')}
                    className="rounded-xl border border-black/15 dark:border-white/15 px-4 py-2.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/10"
                  >
                    Open Direct Messages Inbox ({unreadInboxCount} new)
                  </button>
                  <button
                    type="submit"
                    disabled={savingChatSettings}
                    className="rounded-xl bg-[#0F1115] text-white dark:bg-[#25F4EE] dark:text-black px-6 py-2.5 text-xs font-extrabold hover:opacity-90 disabled:opacity-50"
                  >
                    {savingChatSettings ? 'Saving...' : 'Save Chat & Privacy Settings'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* INBOX VIEW: DIRECT MESSAGES */}
          {activeTab === 'messages' && (
            <CommunityMessagesPanel
              token={token}
              currentUserId={dashboard.profile.id}
              initialPeer={chatPeer}
              onThreadsUpdated={(count) => setUnreadInboxCount(count)}
            />
          )}
        </div>

        {/* SUBMIT MUSIC / CONTENT LINK MODAL */}
        {showSubmitModal && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#0B0C10] text-[#0F1115] dark:text-white p-6 space-y-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-extrabold">
                    Submit Content / Music Link
                  </h2>
                  <p className="mt-1 text-xs text-black/60 dark:text-white/65">
                    Send your music or video link directly to Admin. Review takes 15 minutes to 24
                    hours.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSubmitModal(false)}
                  aria-label="Close modal"
                  className="rounded-lg border border-black/10 dark:border-white/15 p-1.5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleLinkSubmit} className="space-y-4">
                <div>
                  <label htmlFor="songTitle" className="block text-xs font-semibold mb-1">
                    Song / Content Title *
                  </label>
                  <input
                    id="songTitle"
                    type="text"
                    required
                    value={linkForm.songTitle}
                    onChange={(e) => setLinkForm({ ...linkForm, songTitle: e.target.value })}
                    placeholder="Track or video title"
                    className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="contentLink" className="block text-xs font-semibold mb-1">
                    Content / Music Link (https://...) *
                  </label>
                  <input
                    id="contentLink"
                    type="url"
                    required
                    value={linkForm.contentLink}
                    onChange={(e) => setLinkForm({ ...linkForm, contentLink: e.target.value })}
                    placeholder="https://www.tiktok.com/... or https://open.spotify.com/..."
                    className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="linkPlatform" className="block text-xs font-semibold mb-1">
                      Platform *
                    </label>
                    <select
                      id="linkPlatform"
                      value={linkForm.platform}
                      onChange={(e) => setLinkForm({ ...linkForm, platform: e.target.value })}
                      className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2.5 text-sm"
                    >
                      {LINK_PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="linkObjective" className="block text-xs font-semibold mb-1">
                      Campaign Objective *
                    </label>
                    <select
                      id="linkObjective"
                      value={linkForm.objective}
                      onChange={(e) => setLinkForm({ ...linkForm, objective: e.target.value })}
                      className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2.5 text-sm"
                    >
                      <option value="Dance challenge & creator push">
                        Dance challenge &amp; creator push
                      </option>
                      <option value="New single release promotion">
                        New single release promotion
                      </option>
                      <option value="Cross-border sound discovery">
                        Cross-border sound discovery
                      </option>
                      <option value="Music video rollout">Music video rollout</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="linkNotes" className="block text-xs font-semibold mb-1">
                    Description &amp; Notes for Admin
                  </label>
                  <textarea
                    id="linkNotes"
                    rows={3}
                    value={linkForm.notes}
                    onChange={(e) => setLinkForm({ ...linkForm, notes: e.target.value })}
                    placeholder="Timestamp cue, target country, or creator style preference..."
                    className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingLink}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#D91B47] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#FE2C55] disabled:opacity-60 transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{submittingLink ? 'Sending to Admin...' : 'Submit Link for Review'}</span>
                </button>
              </form>
            </div>
          </div>
        )}

        {/* SUBMISSION DETAIL MODAL */}
        {selectedSubmissionModal && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="w-full max-w-md rounded-3xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#0B0C10] text-[#0F1115] dark:text-white p-6 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-black/55 dark:text-white/55">
                    {selectedSubmissionModal.referenceId} · {selectedSubmissionModal.platform}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-extrabold">
                    {selectedSubmissionModal.songTitle}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSubmissionModal(null)}
                  aria-label="Close submission details"
                  className="rounded-lg border border-black/10 dark:border-white/15 p-1.5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#F7F7F8] dark:bg-[#12141A] p-3.5 text-xs">
                <div>
                  {selectedSubmissionModal.status === 'approved' && (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-[#25F4EE]">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Approved · Counting Live
                    </span>
                  )}
                  {selectedSubmissionModal.status === 'pending_review' && (
                    <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      Pending Review (15m–24h)
                    </span>
                  )}
                  {selectedSubmissionModal.status === 'rejected' && (
                    <span className="inline-flex items-center gap-1 font-bold text-[#FE2C55]">
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      Rejected
                    </span>
                  )}
                </div>
                <span className="font-mono font-extrabold tabular-nums">
                  {selectedSubmissionModal.status === 'approved'
                    ? `${selectedSubmissionModal.liveViews.toLocaleString()} counts`
                    : '—'}
                </span>
              </div>

              <a
                href={selectedSubmissionModal.contentLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FE2C55] dark:text-[#25F4EE] hover:underline break-all"
              >
                <span>{selectedSubmissionModal.contentLink}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>

              {selectedSubmissionModal.notes && (
                <p className="text-xs text-black/75 dark:text-white/75 leading-relaxed">
                  {selectedSubmissionModal.notes}
                </p>
              )}
              {selectedSubmissionModal.adminNote && (
                <p className="text-xs text-black/60 dark:text-white/60 border-t border-black/10 dark:border-white/10 pt-2">
                  Admin note: {selectedSubmissionModal.adminNote}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Sticky TikTok Bottom Navigation Bar */}
        <TikTokBottomNav
          activeSection={bottomActiveSection}
          unreadMessagesCount={unreadInboxCount}
          onSelectHome={() => {
            setActiveTab('links');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectDiscover={() => setActiveTab('discover')}
          onSelectSubmit={() => setShowSubmitModal(true)}
          onSelectInbox={() => setActiveTab('messages')}
          onSelectMe={() => setActiveTab('links')}
        />
      </div>
    );
  }

  // ==================== UNAUTHENTICATED: STREAMLINED 4-FIELD ARTIST SIGN UP / SIGN IN ====================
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
                role="artist"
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
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="artistLoginPassword" className="block text-xs font-semibold">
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
            )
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
                  Sign up in seconds, upload your official profile photo, submit music links, and
                  connect directly with African creators.
                </p>
              </div>

              <div>
                <label htmlFor="artFullName" className="block text-xs font-semibold mb-1.5">
                  Full Name *
                </label>
                <input
                  id="artFullName"
                  type="text"
                  required
                  value={regForm.fullName}
                  onChange={(e) => setRegForm({ ...regForm, fullName: e.target.value })}
                  placeholder="Your full name"
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="artEmail" className="block text-xs font-semibold mb-1.5">
                  Email Address *
                </label>
                <input
                  id="artEmail"
                  type="email"
                  required
                  value={regForm.email}
                  onChange={(e) => setRegForm({ ...regForm, email: e.target.value })}
                  placeholder="artist@example.com"
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="artPassword" className="block text-xs font-semibold mb-1.5">
                  Password (min 6 characters) *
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
                <label htmlFor="artConfirmPassword" className="block text-xs font-semibold mb-1.5">
                  Confirm Password *
                </label>
                <input
                  id="artConfirmPassword"
                  type="password"
                  required
                  value={regForm.confirmPassword}
                  onChange={(e) => setRegForm({ ...regForm, confirmPassword: e.target.value })}
                  className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-black focus:outline-none"
                />
              </div>

              {regForm.referralCode && (
                <div>
                  <label htmlFor="artReferralCode" className="block text-xs font-semibold mb-1.5">
                    Referral Invite Code
                  </label>
                  <input
                    id="artReferralCode"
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
                className="w-full rounded-lg bg-[#D91B47] px-6 py-3.5 text-sm font-extrabold text-white hover:bg-[#FE2C55] disabled:opacity-60 transition-colors"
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
