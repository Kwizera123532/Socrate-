import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Calendar,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  Grid3X3,
  Heart,
  Landmark,
  Lock,
  MessageCircle,
  Play,
  Plus,
  PlusCircle,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { AFRICAN_COUNTRIES, DEFAULT_SITE_CONFIG } from '../content/platformContent';
import { fetchJsonSafe } from '../lib/safeFetch';
import { useVybzTheme } from '../lib/theme';
import {
  CommunityUserSummary,
  CreatorDashboardData,
  CreatorPostItem,
  DirectMessageThreadSummary,
  RoutePath,
  SiteContentConfig,
  WithdrawalMethod,
  WithdrawalRequestItem,
} from '../types/platform';
import { EditorialImage } from '../components/EditorialImage';
import { ForgotPasswordPanel } from '../components/ForgotPasswordPanel';
import { VerifiedBadge } from '../components/VerifiedBadge';
import { Packages3DModal, Packages3DShowcase } from '../components/Packages3DSection';
import {
  AffiliationMonetizationPanel,
  CommunityDiscoveryPanel,
  CommunityMessagesPanel,
  TikTokBottomNav,
  TikTokProfileHeader,
} from '../components/CommunityNetworkSection';

interface CreatorNetworkPageProps {
  token: string | null;
  onAuthToken: (token: string | null) => void;
  siteConfig?: SiteContentConfig;
  onProfileUpdated?: () => void;
  onNavigate?: (path: RoutePath) => void;
}

const PLATFORMS = ['TikTok', 'Instagram', 'YouTube', 'Facebook', 'Snapchat', 'X (Twitter)'];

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

export function CreatorNetworkPage({
  token,
  onAuthToken,
  siteConfig,
  onProfileUpdated,
  onNavigate,
}: CreatorNetworkPageProps) {
  const pageCopy = siteConfig?.pages?.creatorNetwork ?? DEFAULT_SITE_CONFIG.pages.creatorNetwork;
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

  const [dashboard, setDashboard] = useState<CreatorDashboardData | null>(null);
  const [dashLoading, setDashLoading] = useState(false);
  const [liveTickSec, setLiveTickSec] = useState(0);
  const [socialStats, setSocialStats] = useState({ followersCount: 0, followingCount: 0 });
  const [unreadInboxCount, setUnreadInboxCount] = useState(0);

  const [activeTab, setActiveTab] = useState<
    'content' | 'discover' | 'monetization' | 'settings' | 'messages'
  >('content');
  const [chatPeer, setChatPeer] = useState<CommunityUserSummary | null>(null);
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showPackageGateModal, setShowPackageGateModal] = useState(false);
  const [selectedPostModal, setSelectedPostModal] = useState<CreatorPostItem | null>(null);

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
    chatAccessMode: 'free' as 'free' | 'paid',
    chatFeeUsd: '0',
    chatPayoutMethod: 'M-Pesa',
    chatPayoutDetails: '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [editMessage, setEditMessage] = useState<string | null>(null);

  const [chatSettingsMsg, setChatSettingsMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [chatSettingsForm, setChatSettingsForm] = useState({
    chatAccessMode: 'free' as 'free' | 'paid',
    chatFeeUsd: '5',
    chatPayoutMethod: 'M-Pesa',
    chatPayoutDetails: '',
  });
  const [savingChatSettings, setSavingChatSettings] = useState(false);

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
        // Silent retry on next sync
      }
    },
    [token],
  );

  const fetchDashboard = useCallback(async () => {
    if (!token) return;
    setDashLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<CreatorDashboardData>('/api/creators/me/dashboard', {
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
        chatFeeUsd: String(data.profile.chatFeeUsd && data.profile.chatFeeUsd > 0 ? data.profile.chatFeeUsd : 5),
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
      const { res, data } = await fetchJsonSafe<{ token: string; error?: string }>(
        '/api/creators/register',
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
      const { res, data } = await fetchJsonSafe<{ token: string; error?: string }>(
        '/api/creators/login',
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
      chatAccessMode: dashboard.profile.chatAccessMode === 'paid' ? 'paid' : 'free',
      chatFeeUsd: String(dashboard.profile.chatFeeUsd || 0),
      chatPayoutMethod: dashboard.profile.chatPayoutMethod || 'M-Pesa',
      chatPayoutDetails: dashboard.profile.chatPayoutDetails || '',
    });
    setEditMessage(null);
    setEditingProfile(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    try {
      const { res, data } = await fetchJsonSafe<{ error?: string }>('/api/creators/me', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...editForm,
          chatFeeUsd: Number(editForm.chatFeeUsd || 0),
        }),
      });
      if (!res.ok) {
        setEditMessage(data.error || 'Could not update profile.');
        return;
      }
      setEditingProfile(false);
      setEditMessage('Profile details saved permanently.');
      fetchDashboard();
      onProfileUpdated?.();
    } catch (err) {
      setEditMessage(err instanceof Error ? err.message : 'Unable to save profile right now.');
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
      setChatSettingsMsg({ type: 'err', text: 'Enter a valid USD fee greater than $0.00 for Paid Chat.' });
      return;
    }
    setSavingChatSettings(true);
    try {
      const { res, data } = await fetchJsonSafe<{ error?: string }>('/api/creators/me', {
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
    const { res, data } = await fetchJsonSafe<{ error?: string }>('/api/creators/me', {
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
    onProfileUpdated?.();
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
      const { res, data } = await fetchJsonSafe<{
        error?: string;
        message?: string;
        requiresPackage?: boolean;
      }>('/api/creators/me/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(postForm),
      });
      if (res.status === 402 || data.requiresPackage) {
        setShowSubmitModal(false);
        setShowPackageGateModal(true);
        setPostStatusMsg({
          type: 'err',
          text:
            data.error ||
            'Choose an Access Package first (Free 35% Fee or Paid 100% Earnings + Open Chat) before submitting links.',
        });
        return;
      }
      if (!res.ok) throw new Error(data.error || 'Could not submit post.');
      setPostStatusMsg({
        type: 'ok',
        text: data.message || 'Post submitted to Admin for review (15 min – 24 hrs).',
      });
      setPostForm({ title: '', platform: 'TikTok', contentUrl: '', songOrCampaign: '', notes: '' });
      setShowSubmitModal(false);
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
      const { res, data } = await fetchJsonSafe<{ error?: string; message?: string }>(
        '/api/creators/me/withdrawals',
        {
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
        },
      );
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

  // ==================== AUTHENTICATED TIKTOK-STYLE CREATOR DASHBOARD ====================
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
    const grossBeforeFeeUsd = Number(
      Math.max(0, postEarningsUsd + manualAdjustmentUsd).toFixed(2),
    );
    const pkgSummary = dashboard.profile.packageSummary;
    const platformFeePercent = Number(
      dashboard.stats.platformFeePercent ?? pkgSummary?.platformFeePercent ?? 35,
    );
    const platformFeeUsd = Number(((grossBeforeFeeUsd * platformFeePercent) / 100).toFixed(2));
    const grossEarningsUsd = Number(Math.max(0, grossBeforeFeeUsd - platformFeeUsd).toFixed(2));
    const pendingBalanceUsd = Number(
      Math.max(0, grossEarningsUsd - dashboard.profile.paidOutUsd).toFixed(2),
    );
    const pendingWithdrawalsUsd = Number(dashboard.stats.pendingWithdrawalsUsd || 0);
    const availableToWithdrawUsd = Number(
      Math.max(0, pendingBalanceUsd - pendingWithdrawalsUsd).toFixed(2),
    );
    const withdrawalsList = dashboard.withdrawals || [];
    const isSuspended = dashboard.profile.accountStatus === 'suspended';

    const openSubmitOrPackageGate = () => {
      if (!pkgSummary?.hasSelectedPackage) {
        setShowPackageGateModal(true);
        return;
      }
      setShowSubmitModal(true);
    };

    const bottomActiveSection =
      activeTab === 'discover'
        ? 'discover'
        : activeTab === 'messages'
          ? 'inbox'
          : activeTab === 'content'
            ? 'me'
            : 'home';

    return (
      <div
        className={`${
          theme === 'dark' ? 'dark bg-[#000000] text-white' : 'bg-[#FFFFFF] text-[#0F1115]'
        } min-h-screen pt-4 sm:pt-6 pb-24 transition-colors`}
      >
        <div className="max-w-4xl mx-auto px-3 sm:px-6 space-y-5">
          {/* Centered TikTok-Style Profile Header */}
          <TikTokProfileHeader
            role="creator"
            displayName={dashboard.profile.stageName}
            fullName={dashboard.profile.fullName}
            handle={dashboard.profile.handle || dashboard.profile.stageName}
            referenceId={dashboard.profile.referenceId}
            bio={dashboard.profile.bio}
            country={
              [dashboard.profile.city, dashboard.profile.country].filter(Boolean).join(', ') ||
              'Pan-Africa'
            }
            photoUrl={dashboard.profile.photoUrl}
            referralCode={dashboard.profile.referralCode}
            followingCount={socialStats.followingCount}
            followersCount={socialStats.followersCount}
            totalViews={totalLiveViews}
            isVerified={Boolean(dashboard.profile.isVerified)}
            packageSummary={pkgSummary}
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
            onOpenSubmit={openSubmitOrPackageGate}
            onOpenChatSettings={() => setActiveTab('settings')}
          />

          {/* Official Admin Verification & Homepage Slide Status */}
          {!isSuspended && (
            <div
              className={`rounded-2xl border px-4 sm:px-5 py-3.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                dashboard.profile.isVerified
                  ? 'border-[#1D9BF0]/40 bg-[#1D9BF0]/10 text-[#0F1115] dark:text-white'
                  : dashboard.profile.slideVerificationStatus === 'rejected'
                    ? 'border-[#FE2C55]/40 bg-[#FE2C55]/10 text-[#0F1115] dark:text-white'
                    : 'border-amber-500/35 bg-amber-500/10 text-[#0F1115] dark:text-white'
              }`}
            >
              <div className="flex items-start sm:items-center gap-2.5">
                {dashboard.profile.isVerified ? (
                  <VerifiedBadge size="lg" />
                ) : dashboard.profile.slideVerificationStatus === 'rejected' ? (
                  <XCircle className="w-4 h-4 text-[#FE2C55] shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                ) : (
                  <Clock className="w-4 h-4 text-amber-500 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
                )}
                <div>
                  {dashboard.profile.isVerified ? (
                    <>
                      <p className="font-bold text-[#1D9BF0] inline-flex items-center gap-1.5">
                        <span>Blue Tick Verified · Live on Homepage Slide</span>
                      </p>
                      <p className="text-[11px] text-black/65 dark:text-white/70 mt-0.5">
                        Your creator profile, photo, and bio appear automatically on the VYBZ Homepage Slide &amp; Featured Creators showcase.
                      </p>
                    </>
                  ) : dashboard.profile.slideVerificationStatus === 'rejected' ? (
                    <>
                      <p className="font-bold text-[#FE2C55]">
                        Slide Verification Hidden — Action Needed
                      </p>
                      <p className="text-[11px] text-black/70 dark:text-white/75 mt-0.5">
                        {dashboard.profile.verificationNote ||
                          'Your profile is currently hidden from the public slide. Upload a clear photo and complete your bio, then contact VYBZ Admin for review.'}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-bold text-amber-700 dark:text-amber-300">
                        Pending Admin Verification · Hidden from Public Slide
                      </p>
                      <p className="text-[11px] text-black/70 dark:text-white/75 mt-0.5">
                        Once Admin approves your account, you receive a Blue Tick verification badge and go live immediately on the Homepage Slide.
                        {!dashboard.profile.photoUrl || !dashboard.profile.bio
                          ? ' Upload a profile photo and add your bio so your card is ready!'
                          : ''}
                      </p>
                    </>
                  )}
                </div>
              </div>

              {dashboard.profile.isVerified && onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('/featured-creators')}
                  className="rounded-lg bg-[#1D9BF0] px-3.5 py-1.5 text-[11px] font-extrabold text-white hover:opacity-90 shrink-0 self-start sm:self-center"
                >
                  View Featured Showcase
                </button>
              )}
            </div>
          )}

          {editMessage && (
            <div
              role="status"
              className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-[#25F4EE]"
            >
              {editMessage}
            </div>
          )}

          {/* Profile Editor Drawer */}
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
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs text-black/60 dark:text-white/60 mb-1">
                  Display / Stage Name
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
                  TikTok / VYBZ @Handle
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
                <label className="block text-xs text-black/60 dark:text-white/60 mb-1">City</label>
                <input
                  type="text"
                  value={editForm.city}
                  onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs text-black/60 dark:text-white/60 mb-1">
                  Private Phone / WhatsApp (Hidden from users)
                </label>
                <input
                  type="tel"
                  value={editForm.whatsapp}
                  onChange={(e) => setEditForm({ ...editForm, whatsapp: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs text-black/60 dark:text-white/60 mb-1">Bio</label>
                <textarea
                  rows={2}
                  value={editForm.bio}
                  onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                  placeholder="Tell followers and artists what kind of content you create..."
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

          {isSuspended && (
            <div
              role="alert"
              className="rounded-2xl border border-[#FE2C55]/50 bg-[#FE2C55]/10 px-6 py-4 text-sm text-[#FE2C55] flex items-start gap-3"
            >
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-bold">Account Restricted by Admin</p>
                <p className="text-xs text-black/75 dark:text-white/80 mt-1">
                  {dashboard.profile.adminDashboardNote ||
                    'Your creator account is temporarily suspended from new withdrawals or posts. Contact VYBZ Team for assistance.'}
                </p>
              </div>
            </div>
          )}

          {!isSuspended && dashboard.profile.adminDashboardNote && (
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
                ['content', 'Posts Grid', Grid3X3],
                ['discover', 'Discover', Bookmark],
                ['monetization', 'Monetization', Heart],
                ['settings', 'Packages & Chat', Crown],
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

          {/* TAB 1: TIKTOK 3-COLUMN CONTENT GRID (No dollar figures shown openly here) */}
          {activeTab === 'content' && (
            <div className="space-y-4">
              {/* Upload Prompt Row matching TikTok screenshot ("+ Upload moments... [Upload]") */}
              <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#0B0C10] px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlusCircle
                    className="w-5 h-5 text-black/70 dark:text-[#25F4EE] shrink-0"
                    aria-hidden="true"
                  />
                  <p className="text-xs sm:text-sm font-medium text-black/75 dark:text-white/80 truncate">
                    {!pkgSummary?.hasSelectedPackage
                      ? 'Choose a 3D Package first (Free 35% Fee or Paid 100% + Open Chat) to upload links'
                      : 'Submit content links to track live views & qualify for 26th payouts'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSuspended}
                  onClick={openSubmitOrPackageGate}
                  className="rounded-full bg-[#0F1115] text-white dark:bg-[#25F4EE] dark:text-black px-4 py-1.5 text-xs font-extrabold hover:opacity-90 disabled:opacity-50 shrink-0"
                >
                  Upload
                </button>
              </div>

              {postStatusMsg && (
                <div
                  role="status"
                  className={`rounded-2xl px-4 py-3 text-xs border ${
                    postStatusMsg.type === 'ok'
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-[#25F4EE]'
                      : 'bg-[#FE2C55]/10 border-[#FE2C55]/40 text-[#FE2C55]'
                  }`}
                >
                  {postStatusMsg.text}
                </div>
              )}

              {/* 3-Column 3:4 TikTok Video/Post Thumbnail Grid */}
              {computedPosts.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-black/15 dark:border-white/15 py-16 px-6 text-center space-y-3">
                  <p className="font-display text-base font-bold">No content links posted yet</p>
                  <p className="text-xs text-black/55 dark:text-white/55 max-w-sm mx-auto">
                    Tap <strong>Upload</strong> above or the <strong>+</strong> button below to
                    submit your first TikTok, Instagram, or YouTube content link.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                  {computedPosts.map((post, idx) => {
                    const bgTones = [
                      'from-[#171B26] via-[#121622] to-[#0A0C12]',
                      'from-[#24131E] via-[#171019] to-[#0B090E]',
                      'from-[#0D2124] via-[#0D161A] to-[#080B0F]',
                    ];
                    const tone = bgTones[idx % bgTones.length];
                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => setSelectedPostModal(post)}
                        className={`group relative aspect-[3/4] rounded-xl overflow-hidden bg-gradient-to-br ${tone} text-white text-left p-2.5 sm:p-3 flex flex-col justify-between border border-black/10 dark:border-white/10 hover:border-[#25F4EE] transition-all`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="rounded bg-black/55 backdrop-blur-xs px-1.5 py-0.5 text-[10px] font-bold">
                            {post.platform}
                          </span>
                          {post.status === 'approved' ? (
                            <span
                              title="Approved & Counting Live"
                              className="w-2 h-2 rounded-full bg-[#25F4EE] shadow-[0_0_8px_#25F4EE]"
                            />
                          ) : post.status === 'pending_review' ? (
                            <span
                              title="Pending Review (15m-24h)"
                              className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-bold text-amber-300"
                            >
                              Pending
                            </span>
                          ) : (
                            <span
                              title="Declined"
                              className="rounded bg-[#FE2C55]/25 px-1.5 py-0.5 text-[9px] font-bold text-[#FE2C55]"
                            >
                              Declined
                            </span>
                          )}
                        </div>

                        <div className="my-auto">
                          <p className="font-display text-xs sm:text-sm font-bold leading-snug line-clamp-3 group-hover:text-[#25F4EE] transition-colors">
                            {post.title}
                          </p>
                          {post.songOrCampaign && (
                            <p className="mt-1 text-[10px] text-white/60 truncate">
                              {post.songOrCampaign}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between gap-1 text-[11px] font-bold tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Play className="w-3 h-3 fill-white" aria-hidden="true" />
                            <span>{formatGridViews(post.liveViews)}</span>
                          </span>
                          <span className="text-[10px] text-white/50 font-mono">
                            {post.referenceId.slice(-6)}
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
              packageSummary={pkgSummary}
              onPackageUpdated={fetchDashboard}
              onFollowStatsChanged={() => fetchSocialStats(dashboard.profile.id)}
              onStartChatWithPeer={(peer) => {
                setChatPeer(peer);
                setActiveTab('messages');
              }}
            />
          )}

          {/* TAB 3: MONETIZATION (26th Content Payouts + Affiliation $10 / 5 Users, $0 Min) */}
          {activeTab === 'monetization' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-5 shadow-sm dark:shadow-none">
                  <p className="text-xs text-black/55 dark:text-white/55">
                    Available Content Balance
                  </p>
                  <p className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tabular-nums">
                    ${availableToWithdrawUsd.toFixed(2)}
                  </p>
                  <p className="mt-1 text-[11px] text-black/55 dark:text-white/55 tabular-nums">
                    Net: ${grossEarningsUsd.toFixed(2)}{' '}
                    {platformFeePercent > 0 ? (
                      <span className="text-[#FE2C55] font-semibold">
                        (-{platformFeePercent}% Free fee · ${grossBeforeFeeUsd.toFixed(2)} gross)
                      </span>
                    ) : (
                      <span className="text-emerald-600 dark:text-[#25F4EE] font-semibold">
                        (100% Payout · 0% Fee)
                      </span>
                    )}
                  </p>
                  {platformFeePercent > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('settings')}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#FE2C55] dark:text-[#25F4EE] hover:underline"
                    >
                      <Crown className="w-3 h-3" aria-hidden="true" />
                      <span>Upgrade to keep 100% + Open Chat</span>
                    </button>
                  )}
                </div>

                <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-5 shadow-sm dark:shadow-none">
                  <p className="text-xs text-black/55 dark:text-white/55">Total Paid Out (26th)</p>
                  <p className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tabular-nums">
                    ${dashboard.profile.paidOutUsd.toFixed(2)}
                  </p>
                  <p className="mt-1 text-[11px] text-black/50 dark:text-white/50">
                    {dashboard.profile.payoutMethod}
                  </p>
                </div>

                <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-5 shadow-sm dark:shadow-none">
                  <p className="text-xs text-black/55 dark:text-white/55">
                    Approved Views Monetized
                  </p>
                  <p className="mt-1.5 font-display text-2xl sm:text-3xl font-extrabold tabular-nums text-[#FE2C55] dark:text-[#25F4EE]">
                    {totalLiveViews.toLocaleString()}
                  </p>
                  <p className="mt-1 text-[11px] text-black/50 dark:text-white/50">
                    {dashboard.stats.approvedPosts} approved posts
                  </p>
                </div>

                <div className="rounded-3xl border border-[#FE2C55]/40 bg-[#FE2C55]/10 dark:bg-[#120E14] p-5">
                  <div className="flex items-center justify-between text-xs text-[#FE2C55] font-bold">
                    <span>Next 26th Cycle</span>
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <p className="mt-1.5 font-display text-xl sm:text-2xl font-extrabold">
                    {dashboard.payoutSchedule.nextPayoutLabel}
                  </p>
                  <p className="mt-1 text-[11px] text-black/65 dark:text-white/75 tabular-nums">
                    {dashboard.payoutSchedule.daysUntilPayout} days remaining
                  </p>
                </div>
              </div>

              {/* Affiliation Program ($10 / 5 qualified, $0 minimum withdrawal) */}
              <AffiliationMonetizationPanel token={token} />

              {/* Content Withdrawals (26th Monthly Cycle) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-6 shadow-sm dark:shadow-none">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wallet className="w-5 h-5 text-[#FE2C55] dark:text-[#25F4EE]" aria-hidden="true" />
                      <h2 className="font-display text-lg font-bold">
                        Withdraw Earnings (26th)
                      </h2>
                    </div>
                    <span className="font-mono text-xs font-bold text-[#FE2C55] dark:text-[#25F4EE] tabular-nums">
                      ${availableToWithdrawUsd.toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-black/60 dark:text-white/65 leading-relaxed">
                    Choose M-Pesa, Wire Transfer, or PayPal for your 26th monthly settlement (
                    {dashboard.payoutSchedule.nextPayoutLabel}).
                  </p>

                  {wdStatusMsg && (
                    <div
                      role="status"
                      className={`mt-4 rounded-xl px-4 py-3 text-xs border ${
                        wdStatusMsg.type === 'ok'
                          ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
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
                          ['wire_transfer', 'Wire', Landmark],
                          ['paypal', 'PayPal', Wallet],
                        ] as const
                      ).map(([key, label, Icon]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setWdMethod(key)}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2.5 text-xs font-bold transition-colors ${
                            wdMethod === key
                              ? 'bg-[#0F1115] text-white border-[#0F1115] dark:bg-[#25F4EE] dark:text-black dark:border-[#25F4EE]'
                              : 'bg-[#F7F7F8] text-black/75 border-black/15 dark:bg-[#12141A] dark:text-white/80 dark:border-white/15'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label htmlFor="wdAmount" className="text-xs font-semibold">
                          Amount (USD) *
                        </label>
                        <button
                          type="button"
                          onClick={() => setWdAmount(availableToWithdrawUsd.toFixed(2))}
                          disabled={availableToWithdrawUsd <= 0}
                          className="text-[11px] font-bold text-[#FE2C55] dark:text-[#25F4EE] hover:underline disabled:opacity-40"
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
                        className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2.5 text-sm font-mono tabular-nums focus:outline-none"
                      />
                    </div>

                    {wdMethod === 'mpesa' && (
                      <div className="space-y-3 rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#12141A] p-4">
                        <input
                          type="text"
                          required
                          value={wdDetails.mpesaFullName}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, mpesaFullName: e.target.value })
                          }
                          placeholder="Registered M-Pesa Full Name *"
                          className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2 text-xs"
                        />
                        <input
                          type="tel"
                          required
                          value={wdDetails.mpesaPhone}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, mpesaPhone: e.target.value })
                          }
                          placeholder="M-Pesa Phone (+254 / +255...) *"
                          className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          value={wdDetails.mpesaNetwork}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, mpesaNetwork: e.target.value })
                          }
                          placeholder="Mobile Network / Country *"
                          className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2 text-xs"
                        />
                      </div>
                    )}

                    {wdMethod === 'wire_transfer' && (
                      <div className="space-y-3 rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#12141A] p-4">
                        <input
                          type="text"
                          required
                          value={wdDetails.bankAccountName}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, bankAccountName: e.target.value })
                          }
                          placeholder="Account Holder Name *"
                          className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          value={wdDetails.bankName}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, bankName: e.target.value })
                          }
                          placeholder="Bank Name *"
                          className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2 text-xs"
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
                            className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2 text-xs font-mono"
                          />
                          <input
                            type="text"
                            required
                            value={wdDetails.bankSwiftCode}
                            onChange={(e) =>
                              setWdDetails({ ...wdDetails, bankSwiftCode: e.target.value })
                            }
                            placeholder="SWIFT / BIC *"
                            className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2 text-xs font-mono"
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
                          className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2 text-xs"
                        />
                      </div>
                    )}

                    {wdMethod === 'paypal' && (
                      <div className="space-y-3 rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#12141A] p-4">
                        <input
                          type="email"
                          required
                          value={wdDetails.paypalEmail}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, paypalEmail: e.target.value })
                          }
                          placeholder="PayPal Email Address *"
                          className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          value={wdDetails.paypalAccountName}
                          onChange={(e) =>
                            setWdDetails({ ...wdDetails, paypalAccountName: e.target.value })
                          }
                          placeholder="PayPal Account Holder Name *"
                          className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2 text-xs"
                        />
                      </div>
                    )}

                    <input
                      type="text"
                      value={wdNote}
                      onChange={(e) => setWdNote(e.target.value)}
                      placeholder="Note for Admin (optional)"
                      className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2 text-xs"
                    />

                    <button
                      type="submit"
                      disabled={wdSubmitting || isSuspended || availableToWithdrawUsd <= 0}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#D91B47] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#FE2C55] disabled:opacity-50 transition-colors"
                    >
                      <Wallet className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {wdSubmitting ? 'Sending Request...' : 'Request Withdrawal (26th Cycle)'}
                      </span>
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 space-y-6">
                  <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-6 shadow-sm dark:shadow-none">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-lg font-bold">
                        Content Withdrawal Requests (26th Cycle)
                      </h2>
                      <span className="font-mono text-xs text-black/55 dark:text-white/55 tabular-nums">
                        {withdrawalsList.length} requests
                      </span>
                    </div>
                    {withdrawalsList.length === 0 ? (
                      <p className="mt-4 text-xs text-black/55 dark:text-white/50 py-4 border-t border-black/10 dark:border-white/10">
                        No withdrawal requests yet.
                      </p>
                    ) : (
                      <div className="mt-4 divide-y divide-black/10 dark:divide-white/10 border-t border-black/10 dark:border-white/10">
                        {withdrawalsList.map((w) => (
                          <div
                            key={w.id}
                            className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                          >
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-mono text-black/55 dark:text-white/50">
                                  {w.referenceId}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="text-black/75 dark:text-white/75">
                                  {w.payoutCycleLabel}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-bold ${
                                    w.status === 'completed'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : w.status === 'approved'
                                        ? 'text-cyan-700 dark:text-[#25F4EE]'
                                        : w.status === 'declined'
                                          ? 'text-[#FE2C55]'
                                          : 'text-amber-700 dark:text-amber-300'
                                  }`}
                                >
                                  {w.status}
                                </span>
                              </div>
                              <p className="font-semibold">{formatWithdrawalDest(w)}</p>
                              {w.transactionRef && (
                                <p className="text-emerald-700 dark:text-emerald-300 font-mono">
                                  Tx: {w.transactionRef}
                                </p>
                              )}
                            </div>
                            <p className="font-mono text-base font-bold tabular-nums text-[#0F1115] dark:text-[#25F4EE]">
                              ${w.amountUsd.toFixed(2)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-6 shadow-sm dark:shadow-none">
                    <h2 className="font-display text-lg font-bold">
                      Recorded 26th Payouts History
                    </h2>
                    {dashboard.payouts.length === 0 ? (
                      <p className="mt-4 text-xs text-black/55 dark:text-white/50 py-4 border-t border-black/10 dark:border-white/10">
                        No payouts settled yet. Next cycle: {dashboard.payoutSchedule.nextPayoutLabel}.
                      </p>
                    ) : (
                      <div className="mt-4 divide-y divide-black/10 dark:divide-white/10 border-t border-black/10 dark:border-white/10">
                        {dashboard.payouts.map((pay) => (
                          <div key={pay.id} className="py-3 flex items-center justify-between text-xs">
                            <div>
                              <p className="font-semibold">{pay.payoutDateLabel}</p>
                              <p className="text-black/55 dark:text-white/55">{pay.method}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-mono font-bold tabular-nums text-[#0F1115] dark:text-[#25F4EE]">
                                ${pay.amountUsd.toFixed(2)}
                              </p>
                              <p className="font-mono text-black/50 dark:text-white/50">
                                {pay.referenceId}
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
          )}

          {/* TAB 4: 3D ACCESS PACKAGES & OPEN CHAT */}
          {activeTab === 'settings' && (
            <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-5 sm:p-8 space-y-6 shadow-sm dark:shadow-none">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-black/10 dark:border-white/10 pb-5">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#FE2C55] dark:text-[#25F4EE]">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>3D Membership Packages · 100% Payout &amp; Open Chat</span>
                  </div>
                  <h2 className="font-display text-2xl font-extrabold">
                    {pkgSummary?.hasSelectedPackage
                      ? `Active Package: ${pkgSummary.packageName}`
                      : 'Choose Your 3D VYBZ Package'}
                  </h2>
                  <p className="text-xs text-black/65 dark:text-white/65 max-w-2xl leading-relaxed">
                    Free accounts deduct <strong>35% per payout</strong> and keep 1-on-1 Direct Chat
                    locked. Upgrade to any Paid Package to keep <strong>100% earnings</strong> and
                    unlock <strong>Open Chat across all Creators &amp; Artists</strong>.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('messages')}
                  className="inline-flex items-center gap-2 rounded-xl border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-4 py-2.5 text-xs font-bold hover:border-[#25F4EE] shrink-0"
                >
                  <MessageCircle className="w-4 h-4 text-[#25F4EE]" aria-hidden="true" />
                  <span>Direct Messages Inbox ({unreadInboxCount} new)</span>
                </button>
              </div>

              <Packages3DShowcase
                token={token}
                currentSummary={pkgSummary}
                onUpdated={() => {
                  fetchDashboard();
                  onProfileUpdated?.();
                }}
              />
            </div>
          )}

          {/* INBOX VIEW: DIRECT MESSAGES */}
          {activeTab === 'messages' && (
            <CommunityMessagesPanel
              token={token}
              currentUserId={dashboard.profile.id}
              packageSummary={pkgSummary}
              onPackageUpdated={fetchDashboard}
              initialPeer={chatPeer}
              onThreadsUpdated={(count) => setUnreadInboxCount(count)}
            />
          )}
        </div>

        {/* SUBMIT CONTENT LINK MODAL (Triggered from + Bottom Button or Upload Strip) */}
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
                    Submit Content Link &amp; Description
                  </h2>
                  <p className="mt-1 text-xs text-black/60 dark:text-white/65">
                    Share your video or post link. Admin verifies links within 15 minutes to 24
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

              <form onSubmit={handlePostSubmit} className="space-y-4">
                <div>
                  <label htmlFor="postTitle" className="block text-xs font-semibold mb-1">
                    Post / Video Title *
                  </label>
                  <input
                    id="postTitle"
                    type="text"
                    required
                    value={postForm.title}
                    onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
                    placeholder="e.g. Afrobeat Dance Challenge Video"
                    className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="postPlatform" className="block text-xs font-semibold mb-1">
                      Platform *
                    </label>
                    <select
                      id="postPlatform"
                      value={postForm.platform}
                      onChange={(e) => setPostForm({ ...postForm, platform: e.target.value })}
                      className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2.5 text-sm"
                    >
                      {PLATFORMS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="songOrCampaign" className="block text-xs font-semibold mb-1">
                      Song / Campaign Name
                    </label>
                    <input
                      id="songOrCampaign"
                      type="text"
                      value={postForm.songOrCampaign}
                      onChange={(e) => setPostForm({ ...postForm, songOrCampaign: e.target.value })}
                      placeholder="Track or campaign title"
                      className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contentUrl" className="block text-xs font-semibold mb-1">
                    Published Content URL *
                  </label>
                  <input
                    id="contentUrl"
                    type="url"
                    required
                    value={postForm.contentUrl}
                    onChange={(e) => setPostForm({ ...postForm, contentUrl: e.target.value })}
                    placeholder="https://www.tiktok.com/@username/video/..."
                    className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="postNotes" className="block text-xs font-semibold mb-1">
                    Content Description &amp; Notes
                  </label>
                  <textarea
                    id="postNotes"
                    rows={3}
                    value={postForm.notes}
                    onChange={(e) => setPostForm({ ...postForm, notes: e.target.value })}
                    placeholder="Describe your video, audience reach, or campaign details..."
                    className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2.5 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={postSubmitting || isSuspended}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F1115] text-white dark:bg-[#25F4EE] dark:text-black px-5 py-3 text-sm font-extrabold hover:opacity-90 disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{postSubmitting ? 'Submitting...' : 'Submit Content Link'}</span>
                </button>
              </form>
            </div>
          </div>
        )}

        {/* POST DETAIL MODAL (Triggered when clicking any 3-column grid tile) */}
        {selectedPostModal && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="w-full max-w-md rounded-3xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#0B0C10] text-[#0F1115] dark:text-white p-6 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-mono text-xs text-black/55 dark:text-white/55">
                    {selectedPostModal.referenceId} · {selectedPostModal.platform}
                  </p>
                  <h3 className="mt-1 font-display text-lg font-extrabold">
                    {selectedPostModal.title}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedPostModal(null)}
                  aria-label="Close post details"
                  className="rounded-lg border border-black/10 dark:border-white/15 p-1.5"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-[#F7F7F8] dark:bg-[#12141A] p-3.5 text-xs">
                <div>
                  {selectedPostModal.status === 'approved' && (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-[#25F4EE]">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Approved · Counting Live
                    </span>
                  )}
                  {selectedPostModal.status === 'pending_review' && (
                    <span className="inline-flex items-center gap-1 font-bold text-amber-700 dark:text-amber-300">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      Pending Review (15m–24h)
                    </span>
                  )}
                  {selectedPostModal.status === 'rejected' && (
                    <span className="inline-flex items-center gap-1 font-bold text-[#FE2C55]">
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      Declined
                    </span>
                  )}
                </div>
                <span className="font-mono font-extrabold tabular-nums">
                  {selectedPostModal.liveViews.toLocaleString()} views
                </span>
              </div>

              <a
                href={selectedPostModal.contentUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FE2C55] dark:text-[#25F4EE] hover:underline break-all"
              >
                <span>{selectedPostModal.contentUrl}</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>

              {selectedPostModal.notes && (
                <p className="text-xs text-black/75 dark:text-white/75 leading-relaxed">
                  {selectedPostModal.notes}
                </p>
              )}
              {selectedPostModal.adminNote && (
                <p className="text-xs text-black/60 dark:text-white/60 border-t border-black/10 dark:border-white/10 pt-2">
                  Admin note: {selectedPostModal.adminNote}
                </p>
              )}
            </div>
          </div>
        )}

        {showPackageGateModal && (
          <Packages3DModal
            token={token}
            currentSummary={pkgSummary}
            requireForActionLabel="submit content links and unlock creator payouts"
            onClose={() => setShowPackageGateModal(false)}
            onSelectCompleted={(pickedTier) => {
              fetchDashboard();
              onProfileUpdated?.();
              if (pickedTier === 'free') {
                setShowSubmitModal(true);
              }
            }}
          />
        )}

        {/* Sticky TikTok Bottom Navigation Bar */}
        <TikTokBottomNav
          activeSection={bottomActiveSection}
          unreadMessagesCount={unreadInboxCount}
          onSelectHome={() => {
            setActiveTab('content');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectDiscover={() => setActiveTab('discover')}
          onSelectSubmit={openSubmitOrPackageGate}
          onSelectInbox={() => setActiveTab('messages')}
          onSelectMe={() => setActiveTab('content')}
        />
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
