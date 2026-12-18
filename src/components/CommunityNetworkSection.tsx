import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  Compass,
  Copy,
  Crown,
  Edit3,
  ExternalLink,
  Gift,
  Heart,
  Home,
  Inbox,
  Landmark,
  Lock,
  LogOut,
  MessageCircle,
  Moon,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Wallet,
  X,
} from 'lucide-react';
import { fetchJsonSafe } from '../lib/safeFetch';
import { useVybzTheme } from '../lib/theme';
import {
  AffiliationDashboardData,
  CommunityUserDetail,
  CommunityUserSummary,
  DirectMessageRecord,
  DirectMessageThreadSummary,
  UserPackageSummary,
  WithdrawalMethod,
} from '../types/platform';
import { VerifiedBadge } from './VerifiedBadge';
import { Packages3DModal } from './Packages3DSection';

function formatCompactCount(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(val);
}

interface TikTokProfileHeaderProps {
  role: 'creator' | 'artist';
  displayName: string;
  fullName: string;
  handle: string;
  referenceId: string;
  bio: string;
  country: string;
  photoUrl?: string;
  referralCode?: string;
  followingCount: number;
  followersCount: number;
  totalViews: number;
  isVerified?: boolean;
  packageSummary?: UserPackageSummary | null;
  chatAccessMode?: 'free' | 'paid';
  chatFeeUsd?: number;
  syncing?: boolean;
  onSync: () => void;
  onSignOut: () => void;
  onToggleEdit: () => void;
  editing: boolean;
  onUploadPhoto: (dataUrl: string) => Promise<void>;
  onOpenDiscover?: () => void;
  onOpenMonetization?: () => void;
  onOpenSubmit?: () => void;
  onOpenChatSettings?: () => void;
}

export function TikTokProfileHeader({
  role,
  displayName,
  fullName,
  handle,
  referenceId,
  bio,
  country,
  photoUrl,
  referralCode,
  followingCount,
  followersCount,
  totalViews,
  isVerified = false,
  packageSummary,
  chatAccessMode = 'free',
  chatFeeUsd = 0,
  syncing,
  onSync,
  onSignOut,
  onToggleEdit,
  editing,
  onUploadPhoto,
  onOpenDiscover,
  onOpenMonetization,
  onOpenSubmit,
  onOpenChatSettings,
}: TikTokProfileHeaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const { theme, toggleTheme } = useVybzTheme();

  const normalizedHandle = handle.startsWith('@') ? handle : `@${handle}`;
  const inviteUrl =
    typeof window !== 'undefined' && referralCode
      ? `${window.location.origin}/?ref=${encodeURIComponent(referralCode)}`
      : '';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Photo must be JPEG, PNG, or WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError('Profile photo must be 2 MB or smaller.');
      return;
    }
    setPhotoError(null);
    setUploadingPhoto(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        if (typeof reader.result === 'string') {
          await onUploadPhoto(reader.result);
        }
      } catch (err) {
        setPhotoError(err instanceof Error ? err.message : 'Unable to save photo.');
      } finally {
        setUploadingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="rounded-3xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#0B0C10] px-4 sm:px-8 pt-4 pb-6 shadow-sm dark:shadow-none">
      {/* Top TikTok Utility Row (Add Friends left, Theme Toggle / Views Counter / Sync / Sign Out right) */}
      <div className="flex items-center justify-between gap-2 pb-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenDiscover}
            title="Find & follow creators/artists"
            aria-label="Find creators and artists"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#0F1115] dark:text-white transition-colors"
          >
            <UserPlus className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-black/55 dark:text-white/55">
            <UserCheck className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
            {role === 'creator' ? 'Creator' : 'Artist'} · {referenceId}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Compact Avatar + Live Views Counter Pill matching TikTok top-right */}
          <div
            title="Live approved views"
            className="hidden xs:inline-flex items-center gap-1.5 rounded-full bg-[#F1F1F2] dark:bg-[#1A1C23] pl-1 pr-2.5 py-0.5 border border-black/5 dark:border-white/10"
          >
            {photoUrl ? (
              <img src={photoUrl} alt="" className="w-5 h-5 rounded-full object-cover" />
            ) : (
              <span className="w-5 h-5 rounded-full bg-[#25F4EE] text-black text-[9px] font-extrabold flex items-center justify-center">
                {(displayName || 'VY').slice(0, 2).toUpperCase()}
              </span>
            )}
            <span className="text-xs font-bold tabular-nums text-[#0F1115] dark:text-white">
              {formatCompactCount(totalViews)}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            className="inline-flex items-center gap-1 rounded-full bg-[#F1F1F2] dark:bg-[#1A1C23] px-2.5 py-1.5 text-xs font-semibold text-[#0F1115] dark:text-white hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-[#0F1115]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>

          <button
            type="button"
            onClick={onSync}
            aria-label="Sync live stats"
            title="Refresh live counts"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-black/5 dark:hover:bg-white/10 text-[#0F1115] dark:text-white transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign Out"
            className="inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-semibold text-[#FE2C55] hover:bg-[#FE2C55]/10 transition-colors"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>

      {/* Centered TikTok Profile Identity */}
      <div className="flex flex-col items-center text-center pt-1">
        {/* Circular Avatar + Cyan + Button */}
        <div className="relative w-24 h-24 sm:w-28 sm:h-28">
          {photoUrl ? (
            <img
              src={photoUrl}
              alt={displayName}
              className="w-full h-full rounded-full object-cover border border-black/10 dark:border-white/20 shadow-md"
            />
          ) : (
            <div className="w-full h-full rounded-full bg-[#F1F1F2] dark:bg-[#161922] border border-black/10 dark:border-white/15 flex items-center justify-center font-display text-3xl font-extrabold text-[#0F1115] dark:text-[#25F4EE]">
              {(displayName || 'VY').slice(0, 2).toUpperCase()}
            </div>
          )}
          <button
            type="button"
            disabled={uploadingPhoto}
            onClick={() => fileInputRef.current?.click()}
            aria-label="Upload official profile photo"
            title="Upload profile photo"
            className="absolute bottom-0 right-0 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[#25F4EE] text-black flex items-center justify-center border-2 border-white dark:border-[#0B0C10] hover:bg-[#52F7F2] disabled:opacity-60 shadow-sm transition-colors"
          >
            {uploadingPhoto ? (
              <Camera className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
            ) : (
              <Plus className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />
        </div>

        {/* Name + Chevron + Edit Pill + QR / Invite Copy */}
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <h1 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F1115] dark:text-white inline-flex items-center gap-1.5">
            <span>{displayName}</span>
            {isVerified && <VerifiedBadge size="md" />}
            <ChevronDown className="w-4 h-4 text-black/50 dark:text-white/50" aria-hidden="true" />
          </h1>
          <button
            type="button"
            onClick={onToggleEdit}
            className={`rounded-md px-3 py-1 text-xs font-bold transition-colors ${
              editing
                ? 'bg-[#0F1115] text-white dark:bg-[#25F4EE] dark:text-black'
                : 'bg-[#F1F1F2] text-[#0F1115] hover:bg-black/10 dark:bg-[#1E2028] dark:text-white dark:hover:bg-white/15'
            }`}
          >
            {editing ? 'Close' : 'Edit'}
          </button>
          {inviteUrl && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title={copiedInvite ? 'Invite link copied!' : 'Copy referral invite link'}
              aria-label="Copy referral invite link"
              className="rounded-md bg-[#F1F1F2] dark:bg-[#1E2028] p-1.5 text-[#0F1115] dark:text-white hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
            >
              {copiedInvite ? (
                <Check className="w-4 h-4 text-emerald-600 dark:text-[#25F4EE]" aria-hidden="true" />
              ) : (
                <QrCode className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {/* @handle + country + Chat Access Pill */}
        <p className="mt-1 text-xs font-mono text-black/55 dark:text-white/60">
          {normalizedHandle}
          {fullName && fullName !== displayName ? ` · ${fullName}` : ''}
          {country ? ` · ${country}` : ''}
        </p>

        {/* TikTok 3-Column Metrics */}
        <div className="mt-4 grid grid-cols-3 gap-6 sm:gap-10 w-full max-w-xs">
          <div>
            <p className="font-display text-lg sm:text-xl font-extrabold tabular-nums text-[#0F1115] dark:text-white">
              {formatCompactCount(followingCount)}
            </p>
            <p className="text-[11px] text-black/55 dark:text-white/55">Following</p>
          </div>
          <div>
            <p className="font-display text-lg sm:text-xl font-extrabold tabular-nums text-[#0F1115] dark:text-white">
              {formatCompactCount(followersCount)}
            </p>
            <p className="text-[11px] text-black/55 dark:text-white/55">Followers</p>
          </div>
          <div>
            <p className="font-display text-lg sm:text-xl font-extrabold tabular-nums text-[#0F1115] dark:text-white">
              {formatCompactCount(totalViews)}
            </p>
            <p className="text-[11px] text-black/55 dark:text-white/55">Views</p>
          </div>
        </div>

        {/* Bio / + Add bio pill */}
        <div className="mt-3">
          {bio ? (
            <p className="text-xs sm:text-sm text-black/75 dark:text-white/80 max-w-md mx-auto leading-relaxed">
              {bio}
            </p>
          ) : (
            <button
              type="button"
              onClick={onToggleEdit}
              className="rounded-md bg-[#F1F1F2] dark:bg-[#1E2028] px-3.5 py-1.5 text-xs font-semibold text-[#0F1115] dark:text-white hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
            >
              + Add bio
            </button>
          )}
        </div>

        {/* 2 TikTok Quick Action Buttons (matching Offline videos & Media player pills) */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMonetization}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F1F1F2] dark:bg-[#1A1C23] px-4 py-2 text-xs font-bold text-[#0F1115] dark:text-white hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
          >
            <Wallet className="w-3.5 h-3.5 text-[#FE2C55]" aria-hidden="true" />
            <span>Monetization</span>
          </button>
          <button
            type="button"
            onClick={onOpenChatSettings || onOpenSubmit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F1F1F2] dark:bg-[#1A1C23] px-4 py-2 text-xs font-bold text-[#0F1115] dark:text-white hover:bg-black/10 dark:hover:bg-white/15 transition-colors"
          >
            {packageSummary ? (
              packageSummary.chatEnabled ? (
                <>
                  <Crown className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                  <span>
                    {packageSummary.packageName} · Open Chat ·{' '}
                    {100 - packageSummary.platformFeePercent}%
                  </span>
                </>
              ) : packageSummary.hasSelectedPackage ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-[#FE2C55]" aria-hidden="true" />
                  <span>
                    {packageSummary.packageName} · Chat Locked ({packageSummary.platformFeePercent}%
                    Fee)
                  </span>
                </>
              ) : (
                <>
                  <Crown className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" />
                  <span>Choose 3D Package</span>
                </>
              )
            ) : chatAccessMode === 'paid' && chatFeeUsd > 0 ? (
              <>
                <Lock className="w-3.5 h-3.5 text-[#FE2C55]" aria-hidden="true" />
                <span>Upgrade Package</span>
              </>
            ) : (
              <>
                <MessageCircle className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                <span>Packages &amp; Chat</span>
              </>
            )}
          </button>
        </div>
      </div>

      {uploadingPhoto && (
        <p className="mt-3 text-center text-xs text-emerald-600 dark:text-[#25F4EE]">
          Saving official profile photo permanently...
        </p>
      )}
      {photoError && (
        <p className="mt-3 text-center text-xs text-[#FE2C55]">{photoError}</p>
      )}
      {copiedInvite && (
        <p className="mt-2 text-center text-[11px] font-semibold text-emerald-600 dark:text-[#25F4EE]">
          Invite link copied! Share to earn $10 per 5 qualified signups.
        </p>
      )}
    </div>
  );
}

interface TikTokBottomNavProps {
  activeSection: 'home' | 'discover' | 'submit' | 'inbox' | 'me';
  unreadMessagesCount: number;
  onSelectHome: () => void;
  onSelectDiscover: () => void;
  onSelectSubmit: () => void;
  onSelectInbox: () => void;
  onSelectMe: () => void;
}

export function TikTokBottomNav({
  activeSection,
  unreadMessagesCount,
  onSelectHome,
  onSelectDiscover,
  onSelectSubmit,
  onSelectInbox,
  onSelectMe,
}: TikTokBottomNavProps) {
  return (
    <nav
      aria-label="Dashboard quick navigation"
      className="fixed bottom-0 inset-x-0 z-40 h-16 bg-white/95 dark:bg-[#0B0C10]/95 backdrop-blur-md border-t border-black/10 dark:border-white/15"
    >
      <div className="max-w-3xl mx-auto h-full px-3 grid grid-cols-5 items-center text-[11px] font-semibold">
        <button
          type="button"
          onClick={onSelectHome}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
            activeSection === 'home'
              ? 'text-[#0F1115] dark:text-white font-extrabold'
              : 'text-black/55 dark:text-white/55 hover:text-black dark:hover:text-white'
          }`}
        >
          <Home className="w-5 h-5" aria-hidden="true" />
          <span>Home</span>
        </button>

        <button
          type="button"
          onClick={onSelectDiscover}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
            activeSection === 'discover'
              ? 'text-[#0F1115] dark:text-white font-extrabold'
              : 'text-black/55 dark:text-white/55 hover:text-black dark:hover:text-white'
          }`}
        >
          <Compass className="w-5 h-5" aria-hidden="true" />
          <span>Discover</span>
        </button>

        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onSelectSubmit}
            aria-label="Submit new link"
            title="Submit Content Link"
            className="relative inline-flex items-center justify-center w-12 h-8 rounded-lg bg-[#0F1115] text-white dark:bg-white dark:text-black shadow-[ -3px_0_0_#25F4EE,3px_0_0_#FE2C55 ] hover:scale-105 transition-transform"
          >
            <Plus className="w-5 h-5 stroke-[2.75]" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={onSelectInbox}
          className={`relative flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
            activeSection === 'inbox'
              ? 'text-[#0F1115] dark:text-white font-extrabold'
              : 'text-black/55 dark:text-white/55 hover:text-black dark:hover:text-white'
          }`}
        >
          <div className="relative">
            <Inbox className="w-5 h-5" aria-hidden="true" />
            {unreadMessagesCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[18px] h-[16px] px-1 rounded-full bg-[#FE2C55] text-white text-[10px] font-extrabold leading-[16px] text-center tabular-nums">
                {unreadMessagesCount > 99 ? '99+' : unreadMessagesCount}
              </span>
            )}
          </div>
          <span>Inbox</span>
        </button>

        <button
          type="button"
          onClick={onSelectMe}
          className={`flex flex-col items-center justify-center gap-0.5 py-1 transition-colors ${
            activeSection === 'me'
              ? 'text-[#0F1115] dark:text-white font-extrabold'
              : 'text-black/55 dark:text-white/55 hover:text-black dark:hover:text-white'
          }`}
        >
          <User className="w-5 h-5" aria-hidden="true" />
          <span>Me</span>
        </button>
      </div>
    </nav>
  );
}

interface PaidChatUnlockModalProps {
  token: string;
  peer: CommunityUserSummary;
  onClose: () => void;
  onSubmitted: () => void;
}

export function PaidChatUnlockModal({
  token,
  peer,
  onClose,
  onSubmitted,
}: PaidChatUnlockModalProps) {
  const [loading, setLoading] = useState(true);
  const [instructions, setInstructions] = useState('');
  const [feeUsd, setFeeUsd] = useState(peer.chatFeeUsd || 0);
  const [accessStatus, setAccessStatus] = useState<'unlocked' | 'payment_required' | 'pending_admin'>(
    peer.chatUnlockStatus || 'payment_required',
  );
  const [method, setMethod] = useState<WithdrawalMethod>('mpesa');
  const [transactionRef, setTransactionRef] = useState('');
  const [payerNote, setPayerNote] = useState('');
  const [details, setDetails] = useState({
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
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchJsonSafe<{
      instructions?: string;
      pairAccess?: { allowed: boolean; feeUsd: number; status: 'unlocked' | 'payment_required' | 'pending_admin' };
    }>(`/api/community/chat-payment-info?targetUserId=${encodeURIComponent(peer.id)}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(({ res, data }) => {
        if (!active || !res.ok) return;
        if (data.instructions) setInstructions(data.instructions);
        if (data.pairAccess) {
          setFeeUsd(data.pairAccess.feeUsd || peer.chatFeeUsd || 0);
          setAccessStatus(data.pairAccess.status);
        }
      })
      .catch(() => {
        // Use fallback fee from peer card
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token, peer.id, peer.chatFeeUsd]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const paymentDetails =
      method === 'mpesa'
        ? {
            mpesaFullName: details.mpesaFullName.trim(),
            mpesaPhone: details.mpesaPhone.trim(),
            mpesaNetwork: details.mpesaNetwork.trim(),
          }
        : method === 'wire_transfer'
          ? {
              bankAccountName: details.bankAccountName.trim(),
              bankName: details.bankName.trim(),
              bankAccountNumber: details.bankAccountNumber.trim(),
              bankSwiftCode: details.bankSwiftCode.trim(),
              bankCountry: details.bankCountry.trim(),
            }
          : {
              paypalEmail: details.paypalEmail.trim(),
              paypalAccountName: details.paypalAccountName.trim(),
            };

    setSubmitting(true);
    try {
      const { res, data } = await fetchJsonSafe<{ error?: string; message?: string }>(
        '/api/community/chat-unlock',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            targetUserId: peer.id,
            method,
            paymentDetails,
            transactionRef: transactionRef.trim(),
            payerNote: payerNote.trim(),
          }),
        },
      );
      if (!res.ok) {
        throw new Error(data.error || 'Could not submit chat membership payment.');
      }
      setAccessStatus('pending_admin');
      setMsg({
        type: 'ok',
        text:
          data.message ||
          'Payment receipt sent to VYBZ Admin Escrow. Messaging opens immediately after Admin confirmation.',
      });
      onSubmitted();
    } catch (err) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to send payment proof right now.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#0B0C10] text-[#0F1115] dark:text-white p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FE2C55]">
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              Paid Chat Membership · Admin Escrow
            </span>
            <h3 className="mt-1 font-display text-xl font-extrabold">
              Unlock Chat with {peer.displayName}
            </h3>
            <p className="text-xs text-black/60 dark:text-white/60 mt-0.5">
              Direct phone numbers &amp; personal contacts stay hidden. Pay securely to VYBZ Admin
              Escrow and Admin opens your 1-on-1 chat.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg border border-black/10 dark:border-white/15 p-1.5 text-black/60 dark:text-white/70 hover:text-black dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-2xl border border-[#25F4EE]/40 bg-[#25F4EE]/10 p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-black/70 dark:text-white/70">
              Chat Membership Fee
            </p>
            <p className="font-display text-2xl font-extrabold tabular-nums">
              ${Number(feeUsd || 0).toFixed(2)} USD
            </p>
          </div>
          <span
            className={`rounded-lg px-3 py-1 text-xs font-bold ${
              accessStatus === 'unlocked'
                ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                : accessStatus === 'pending_admin'
                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                  : 'bg-[#FE2C55]/15 text-[#FE2C55]'
            }`}
          >
            {accessStatus === 'unlocked'
              ? 'Unlocked'
              : accessStatus === 'pending_admin'
                ? 'Pending Admin Approval'
                : 'Escrow Required'}
          </span>
        </div>

        <div className="rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#12141A] p-4 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F1115] dark:text-[#25F4EE]">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>Official VYBZ Admin Escrow Instructions</span>
          </div>
          <p className="text-xs text-black/75 dark:text-white/75 leading-relaxed whitespace-pre-line">
            {loading
              ? 'Loading official Admin payment instructions...'
              : instructions ||
                'Pay the chat membership fee to official VYBZ Admin Escrow (M-Pesa / PayPal / Bank), enter your transaction code below, and Admin will unlock chat immediately after verification.'}
          </p>
        </div>

        {msg && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 text-xs border ${
              msg.type === 'ok'
                ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                : 'bg-[#FE2C55]/10 border-[#FE2C55]/40 text-[#FE2C55]'
            }`}
          >
            {msg.text}
          </div>
        )}

        {accessStatus === 'pending_admin' ? (
          <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200 space-y-1.5">
            <p className="font-bold">Payment Submitted · Awaiting VYBZ Admin Confirmation</p>
            <p>
              As soon as Admin confirms your payment, your private direct message thread with{' '}
              <strong>{peer.displayName}</strong> unlocks automatically.
            </p>
          </div>
        ) : accessStatus === 'unlocked' ? (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs text-emerald-800 dark:text-emerald-300">
            This chat is already unlocked. Close this window and send your message!
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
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
                  onClick={() => setMethod(key)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 font-bold transition-colors ${
                    method === key
                      ? 'bg-[#0F1115] text-white border-[#0F1115] dark:bg-[#25F4EE] dark:text-black dark:border-[#25F4EE]'
                      : 'bg-[#F7F7F8] text-black/75 border-black/15 dark:bg-[#12141A] dark:text-white/80 dark:border-white/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {method === 'mpesa' && (
              <div className="space-y-2.5">
                <input
                  type="text"
                  required
                  placeholder="Your M-Pesa Registered Full Name *"
                  value={details.mpesaFullName}
                  onChange={(e) => setDetails({ ...details, mpesaFullName: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
                <input
                  type="tel"
                  required
                  placeholder="Sender M-Pesa Number (Private to Admin) *"
                  value={details.mpesaPhone}
                  onChange={(e) => setDetails({ ...details, mpesaPhone: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Network (e.g. Safaricom M-Pesa)"
                  value={details.mpesaNetwork}
                  onChange={(e) => setDetails({ ...details, mpesaNetwork: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
              </div>
            )}

            {method === 'wire_transfer' && (
              <div className="space-y-2.5">
                <input
                  type="text"
                  required
                  placeholder="Sender Account Name *"
                  value={details.bankAccountName}
                  onChange={(e) => setDetails({ ...details, bankAccountName: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Bank Name *"
                  value={details.bankName}
                  onChange={(e) => setDetails({ ...details, bankName: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Account / IBAN *"
                    value={details.bankAccountNumber}
                    onChange={(e) =>
                      setDetails({ ...details, bankAccountNumber: e.target.value })
                    }
                    className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                  />
                  <input
                    type="text"
                    required
                    placeholder="SWIFT / BIC *"
                    value={details.bankSwiftCode}
                    onChange={(e) => setDetails({ ...details, bankSwiftCode: e.target.value })}
                    className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Bank Country *"
                  value={details.bankCountry}
                  onChange={(e) => setDetails({ ...details, bankCountry: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
              </div>
            )}

            {method === 'paypal' && (
              <div className="space-y-2.5">
                <input
                  type="email"
                  required
                  placeholder="Sender PayPal Email *"
                  value={details.paypalEmail}
                  onChange={(e) => setDetails({ ...details, paypalEmail: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="PayPal Account Name *"
                  value={details.paypalAccountName}
                  onChange={(e) => setDetails({ ...details, paypalAccountName: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
                />
              </div>
            )}

            <input
              type="text"
              required
              placeholder="Transaction Code / Reference ID (e.g. M-Pesa QK92...) *"
              value={transactionRef}
              onChange={(e) => setTransactionRef(e.target.value)}
              className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2 font-mono"
            />
            <input
              type="text"
              placeholder="Short note for Admin (optional)"
              value={payerNote}
              onChange={(e) => setPayerNote(e.target.value)}
              className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-[#12141A] px-3 py-2"
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#FE2C55] px-5 py-3 text-xs sm:text-sm font-extrabold text-white hover:bg-[#ff4066] disabled:opacity-50 transition-colors"
            >
              {submitting
                ? 'Sending Proof to Admin...'
                : `Submit $${Number(feeUsd || 0).toFixed(2)} Payment for Admin Verification`}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

interface CommunityDiscoveryProps {
  token: string;
  currentUserId: string;
  packageSummary?: UserPackageSummary | null;
  onPackageUpdated?: () => void;
  onStartChatWithPeer: (peer: CommunityUserSummary) => void;
  onFollowStatsChanged?: () => void;
}

export function CommunityDiscoveryPanel({
  token,
  currentUserId,
  packageSummary,
  onPackageUpdated,
  onStartChatWithPeer,
  onFollowStatsChanged,
}: CommunityDiscoveryProps) {
  const [users, setUsers] = useState<CommunityUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'creator' | 'artist'>('all');
  const [selectedDetail, setSelectedDetail] = useState<CommunityUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [showPackageModal, setShowPackageModal] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
      const { res, data } = await fetchJsonSafe<{ users?: CommunityUserSummary[] }>(
        `/api/community/users${q}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (res.ok && Array.isArray(data.users)) {
        setUsers(data.users);
      }
    } catch {
      // Ignore transient network errors
    } finally {
      setLoading(false);
    }
  }, [token, search]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const handleOpenProfile = async (userId: string) => {
    setDetailLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<CommunityUserDetail>(
        `/api/community/users/${encodeURIComponent(userId)}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (res.ok && data.user) {
        setSelectedDetail(data);
      }
    } catch {
      // Ignore transient read errors
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleFollow = async (targetUser: CommunityUserSummary) => {
    setTogglingId(targetUser.id);
    try {
      const { res, data } = await fetchJsonSafe<{ following?: boolean }>(
        `/api/community/follow/${encodeURIComponent(targetUser.id)}`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!res.ok) return;
      const nextFollowing = Boolean(data.following);
      const followersDelta = nextFollowing === targetUser.isFollowing ? 0 : nextFollowing ? 1 : -1;

      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id
            ? {
                ...u,
                isFollowing: nextFollowing,
                followersCount: Math.max(0, u.followersCount + followersDelta),
              }
            : u,
        ),
      );
      setSelectedDetail((prev) =>
        prev && prev.user.id === targetUser.id
          ? {
              ...prev,
              user: {
                ...prev.user,
                isFollowing: nextFollowing,
                followersCount: Math.max(0, prev.user.followersCount + followersDelta),
              },
            }
          : prev,
      );
      onFollowStatsChanged?.();
    } catch {
      // Ignore transient errors
    } finally {
      setTogglingId(null);
    }
  };

  const handleMessageClick = (member: CommunityUserSummary) => {
    const viewerLocked =
      member.chatUnlockStatus === 'payment_required' ||
      member.chatUnlockStatus === 'pending_admin' ||
      (packageSummary ? !packageSummary.chatEnabled : false);
    if (viewerLocked) {
      setShowPackageModal(true);
      return;
    }
    onStartChatWithPeer(member);
  };

  const visibleUsers = users.filter((u) => {
    if (u.id === currentUserId) return false;
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-5 sm:p-6 space-y-5 shadow-sm dark:shadow-none">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#FE2C55] dark:text-[#25F4EE]">
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>VYBZ Community Network · Private Contacts Protected</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-bold text-[#0F1115] dark:text-white">
              Discover Creators &amp; Artists · Follow &amp; Collaborate
            </h2>
            <p className="text-xs text-black/60 dark:text-white/60 mt-0.5">
              Tap any profile to view their public links, follow them, or start a protected 1-on-1 chat.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'creator', 'artist'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  roleFilter === r
                    ? 'bg-[#0F1115] text-white dark:bg-[#25F4EE] dark:text-black'
                    : 'bg-[#F1F1F2] text-black/75 border border-black/10 hover:text-black dark:bg-[#12141A] dark:text-white/75 dark:border-white/15 dark:hover:text-white'
                }`}
              >
                {r === 'all' ? 'All Members' : r === 'creator' ? 'Creators' : 'Artists'}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-black/45 dark:text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by stage name, @handle, country, or bio..."
            className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] pl-10 pr-4 py-2.5 text-sm text-[#0F1115] dark:text-white focus:border-[#0F1115] dark:focus:border-[#25F4EE] focus:outline-none"
          />
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-black/55 dark:text-white/55">
            Loading community profiles...
          </p>
        ) : visibleUsers.length === 0 ? (
          <p className="py-10 text-center text-sm text-black/55 dark:text-white/55">
            No other member accounts match your filter yet. Share your Invite Link to bring peers onboard!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleUsers.map((member) => {
              const isChatLocked =
                member.chatUnlockStatus === 'payment_required' ||
                member.chatUnlockStatus === 'pending_admin' ||
                (packageSummary ? !packageSummary.chatEnabled : false);
              return (
                <div
                  key={member.id}
                  className="rounded-2xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#12141A] p-5 flex flex-col justify-between gap-4 hover:border-[#25F4EE]/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => handleOpenProfile(member.id)}
                    className="text-left space-y-3 group"
                  >
                    <div className="flex items-center gap-3.5">
                      {member.photoUrl ? (
                        <img
                          src={member.photoUrl}
                          alt={member.displayName}
                          className="w-14 h-14 rounded-full object-cover border border-black/10 dark:border-[#25F4EE]/50 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-full bg-white dark:bg-[#1C202B] border border-black/10 dark:border-white/15 flex items-center justify-center font-display text-lg font-extrabold text-[#0F1115] dark:text-[#25F4EE] shrink-0">
                          {member.displayName.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-display text-base font-bold text-[#0F1115] dark:text-white group-hover:text-[#FE2C55] dark:group-hover:text-[#25F4EE] transition-colors flex items-center gap-1 min-w-0">
                          <span className="truncate">{member.displayName}</span>
                          {member.isVerified && <VerifiedBadge size="sm" />}
                        </p>
                        <p className="text-xs font-mono text-black/60 dark:text-[#25F4EE] truncate">
                          {member.handle.startsWith('@') ? member.handle : `@${member.handle}`}
                        </p>
                        <p className="text-[11px] text-black/55 dark:text-white/55 mt-0.5">
                          {member.role === 'creator' ? 'Creator' : 'Artist'}
                          {member.country ? ` · ${member.country}` : ''}
                          {member.isPaidPackage && member.packageName ? ` · ${member.packageName}` : ''}
                        </p>
                      </div>
                    </div>

                    {member.bio && (
                      <p className="text-xs text-black/70 dark:text-white/75 line-clamp-2 leading-relaxed">
                        {member.bio}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-black/60 dark:text-white/60 pt-1 tabular-nums">
                      <div className="flex items-center gap-3">
                        <span>
                          <strong className="text-[#0F1115] dark:text-white">
                            {formatCompactCount(member.followersCount)}
                          </strong>{' '}
                          Followers
                        </span>
                        <span>
                          <strong className="text-[#0F1115] dark:text-white">
                            {formatCompactCount(member.totalViews)}
                          </strong>{' '}
                          Views
                        </span>
                      </div>
                      {isChatLocked ? (
                        <span className="inline-flex items-center gap-1 font-bold text-[#FE2C55]">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          {member.chatUnlockStatus === 'pending_admin'
                            ? 'Pending Package'
                            : 'Paid Package Chat'}
                        </span>
                      ) : (
                        <span className="font-semibold text-emerald-700 dark:text-[#25F4EE]">
                          Open Chat
                        </span>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-2 pt-2 border-t border-black/10 dark:border-white/10">
                    <button
                      type="button"
                      disabled={togglingId === member.id}
                      onClick={() => handleToggleFollow(member)}
                      className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                        member.isFollowing
                          ? 'border border-black/15 bg-white text-[#0F1115] hover:bg-black/5 dark:border-white/20 dark:bg-white/5 dark:text-white dark:hover:bg-white/10'
                          : 'bg-[#FE2C55] text-white hover:bg-[#ff4066]'
                      }`}
                    >
                      <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{member.isFollowing ? 'Following' : 'Follow'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMessageClick(member)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                        isChatLocked
                          ? 'border border-[#FE2C55]/40 bg-[#FE2C55]/10 text-[#FE2C55] hover:bg-[#FE2C55]/20'
                          : 'border border-black/15 bg-white text-[#0F1115] hover:bg-black/5 dark:border-[#25F4EE]/40 dark:bg-[#25F4EE]/10 dark:text-[#25F4EE] dark:hover:bg-[#25F4EE]/20'
                      }`}
                    >
                      {isChatLocked ? (
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {member.chatUnlockStatus === 'pending_admin'
                          ? 'Pending'
                          : isChatLocked
                            ? 'Unlock Chat'
                            : 'Message'}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* TikTok-Style Public Profile Modal (Zero Private Contacts Exposed) */}
      {(selectedDetail || detailLoading) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#0B0C10] text-[#0F1115] dark:text-white p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#FE2C55] dark:text-[#25F4EE]">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                Public Member Profile
              </span>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Close profile preview"
                className="rounded-lg border border-black/10 dark:border-white/15 p-1.5 text-black/60 dark:text-white/70 hover:text-black dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading && !selectedDetail ? (
              <p className="py-10 text-center text-sm text-black/60 dark:text-white/60">
                Loading profile...
              </p>
            ) : (
              selectedDetail && (
                <>
                  <div className="flex flex-col items-center text-center space-y-3">
                    {selectedDetail.user.photoUrl ? (
                      <img
                        src={selectedDetail.user.photoUrl}
                        alt={selectedDetail.user.displayName}
                        className="w-24 h-24 rounded-full object-cover border-2 border-[#25F4EE]"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-[#F1F1F2] dark:bg-[#161922] border-2 border-[#25F4EE]/50 flex items-center justify-center font-display text-3xl font-extrabold text-[#0F1115] dark:text-[#25F4EE]">
                        {selectedDetail.user.displayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div>
                      <h3 className="font-display text-2xl font-extrabold inline-flex items-center gap-1.5">
                        <span>{selectedDetail.user.displayName}</span>
                        {selectedDetail.user.isVerified && <VerifiedBadge size="md" />}
                      </h3>
                      <p className="text-xs font-mono text-black/60 dark:text-[#25F4EE]">
                        {selectedDetail.user.handle.startsWith('@')
                          ? selectedDetail.user.handle
                          : `@${selectedDetail.user.handle}`}
                      </p>
                      <p className="text-xs text-black/55 dark:text-white/55 mt-1">
                        {selectedDetail.user.role === 'creator' ? 'Creator' : 'Artist'}
                        {selectedDetail.user.country ? ` · ${selectedDetail.user.country}` : ''}
                      </p>
                    </div>

                    {selectedDetail.user.bio && (
                      <p className="text-sm text-black/80 dark:text-white/80 max-w-md leading-relaxed">
                        {selectedDetail.user.bio}
                      </p>
                    )}

                    <div className="flex items-center justify-center gap-8 pt-2">
                      <div>
                        <p className="font-display text-lg font-extrabold tabular-nums">
                          {selectedDetail.user.followingCount}
                        </p>
                        <p className="text-[11px] text-black/55 dark:text-white/55">Following</p>
                      </div>
                      <div>
                        <p className="font-display text-lg font-extrabold tabular-nums">
                          {selectedDetail.user.followersCount}
                        </p>
                        <p className="text-[11px] text-black/55 dark:text-white/55">Followers</p>
                      </div>
                      <div>
                        <p className="font-display text-lg font-extrabold tabular-nums text-[#FE2C55] dark:text-[#25F4EE]">
                          {selectedDetail.user.totalViews.toLocaleString()}
                        </p>
                        <p className="text-[11px] text-black/55 dark:text-white/55">Total Views</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 w-full max-w-xs pt-2">
                      <button
                        type="button"
                        onClick={() => handleToggleFollow(selectedDetail.user)}
                        className={`flex-1 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-colors ${
                          selectedDetail.user.isFollowing
                            ? 'border border-black/20 bg-[#F1F1F2] text-[#0F1115] dark:border-white/25 dark:bg-white/10 dark:text-white'
                            : 'bg-[#FE2C55] text-white hover:bg-[#ff4066]'
                        }`}
                      >
                        {selectedDetail.user.isFollowing ? 'Following' : 'Follow'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const target = selectedDetail.user;
                          setSelectedDetail(null);
                          handleMessageClick(target);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F1115] text-white dark:bg-[#25F4EE] dark:text-black px-4 py-2.5 text-xs font-extrabold hover:opacity-90"
                      >
                        {selectedDetail.user.chatUnlockStatus !== 'unlocked' &&
                        (packageSummary ? !packageSummary.chatEnabled : true) ? (
                          <>
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Upgrade for Chat</span>
                          </>
                        ) : (
                          <span>Message</span>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-black/10 dark:border-white/10 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold">Approved Content Links</span>
                      <span className="font-mono text-black/55 dark:text-white/50">
                        {selectedDetail.content.length} posts
                      </span>
                    </div>
                    {selectedDetail.content.length === 0 ? (
                      <p className="text-xs text-black/55 dark:text-white/50 py-4 text-center">
                        No approved content links published yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-black/10 dark:divide-white/10">
                        {selectedDetail.content.map((item) => (
                          <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate">{item.title}</p>
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-[#FE2C55] dark:text-[#25F4EE] hover:underline truncate max-w-xs"
                              >
                                <span>{item.platform}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                              </a>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-mono text-xs font-bold tabular-nums">
                                {item.liveViews.toLocaleString()}
                              </p>
                              <p className="text-[10px] text-black/45 dark:text-white/45">views</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )
            )}
          </div>
        </div>
      )}

      {showPackageModal && (
        <Packages3DModal
          token={token}
          currentSummary={packageSummary}
          requireForActionLabel="open 1-on-1 Direct Chat across all Creators & Artists (plus keep 100% earnings)"
          onClose={() => setShowPackageModal(false)}
          onSelectCompleted={() => {
            loadDirectory();
            onPackageUpdated?.();
          }}
        />
      )}
    </div>
  );
}

interface CommunityMessagesPanelProps {
  token: string;
  currentUserId: string;
  packageSummary?: UserPackageSummary | null;
  onPackageUpdated?: () => void;
  initialPeer: CommunityUserSummary | null;
  onThreadsUpdated?: (unreadCount: number) => void;
}

export function CommunityMessagesPanel({
  token,
  currentUserId,
  packageSummary,
  onPackageUpdated,
  initialPeer,
  onThreadsUpdated,
}: CommunityMessagesPanelProps) {
  const [threads, setThreads] = useState<DirectMessageThreadSummary[]>([]);
  const [selectedPeer, setSelectedPeer] = useState<CommunityUserSummary | null>(initialPeer);
  const [messages, setMessages] = useState<DirectMessageRecord[]>([]);
  const [chatAccess, setChatAccess] = useState<{
    allowed: boolean;
    feeUsd: number;
    status: 'unlocked' | 'payment_required' | 'pending_admin';
  } | null>(null);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const [confirmClearThread, setConfirmClearThread] = useState(false);
  const [clearingThread, setClearingThread] = useState(false);
  const [unlockModalOpen, setUnlockModalOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialPeer) {
      setSelectedPeer(initialPeer);
      setConfirmClearThread(false);
      setErrorMsg(null);
    }
  }, [initialPeer]);

  const loadThreads = useCallback(async () => {
    try {
      const { res, data } = await fetchJsonSafe<{ threads?: DirectMessageThreadSummary[] }>(
        '/api/community/messages',
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (res.ok && Array.isArray(data.threads)) {
        setThreads(data.threads);
        const totalUnread = data.threads.reduce((acc, t) => acc + (t.unreadCount || 0), 0);
        onThreadsUpdated?.(totalUnread);
      }
    } catch {
      // Silent retry on next interval
    }
  }, [token, onThreadsUpdated]);

  const loadConversation = useCallback(
    async (peerId: string) => {
      try {
        const { res, data } = await fetchJsonSafe<{
          peer?: CommunityUserSummary;
          messages?: DirectMessageRecord[];
          chatAccess?: {
            allowed: boolean;
            feeUsd: number;
            status: 'unlocked' | 'payment_required' | 'pending_admin';
          };
        }>(`/api/community/messages/${encodeURIComponent(peerId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        if (data.peer) setSelectedPeer(data.peer);
        if (Array.isArray(data.messages)) setMessages(data.messages);
        if (data.chatAccess) setChatAccess(data.chatAccess);
      } catch {
        // Silent retry
      }
    },
    [token],
  );

  useEffect(() => {
    loadThreads();
    if (selectedPeer) {
      loadConversation(selectedPeer.id);
    }
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      loadThreads();
      if (selectedPeer) {
        loadConversation(selectedPeer.id);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [loadThreads, loadConversation, selectedPeer?.id]);

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeer || !draftText.trim()) return;
    setErrorMsg(null);
    setSending(true);
    try {
      const { res, data } = await fetchJsonSafe<{
        message?: DirectMessageRecord;
        error?: string;
        requiresPayment?: boolean;
        chatAccess?: {
          allowed: boolean;
          feeUsd: number;
          status: 'unlocked' | 'payment_required' | 'pending_admin';
        };
      }>('/api/community/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId: selectedPeer.id,
          text: draftText.trim(),
        }),
      });

      if (res.status === 402 || data.requiresPayment) {
        if (data.chatAccess) setChatAccess(data.chatAccess);
        setUnlockModalOpen(true);
        setErrorMsg(data.error || 'Chat membership fee must be verified by Admin before messaging.');
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || 'Could not send message.');
      }
      setDraftText('');
      if (data.message) {
        setMessages((prev) => [...prev, data.message!]);
      }
      loadThreads();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    setDeletingMsgId(messageId);
    setErrorMsg(null);
    try {
      const { res, data } = await fetchJsonSafe<{ ok?: boolean; error?: string }>(
        `/api/community/messages/${encodeURIComponent(messageId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!res.ok) {
        throw new Error(data.error || 'Could not delete message.');
      }
      setMessages((prev) => prev.filter((m) => m.id !== messageId));
      loadThreads();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to delete message.');
    } finally {
      setDeletingMsgId(null);
    }
  };

  const handleClearThread = async () => {
    if (!selectedPeer) return;
    setClearingThread(true);
    setErrorMsg(null);
    try {
      const { res, data } = await fetchJsonSafe<{ ok?: boolean; error?: string }>(
        `/api/community/messages/thread/${encodeURIComponent(selectedPeer.id)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      if (!res.ok) {
        throw new Error(data.error || 'Could not clear chat conversation.');
      }
      setMessages([]);
      setConfirmClearThread(false);
      loadThreads();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to clear chat.');
    } finally {
      setClearingThread(false);
    }
  };

  const isLocked = chatAccess !== null && !chatAccess.allowed;

  return (
    <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[520px] shadow-sm dark:shadow-none">
      {/* Conversation Inbox List */}
      <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-black/10 dark:border-white/10 flex flex-col">
        <div className="p-5 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F1115] dark:text-white">
              Direct Messages
            </h2>
            <p className="text-[11px] text-black/55 dark:text-white/55">
              Private contacts hidden · VYBZ Protected
            </p>
          </div>
          <MessageCircle className="w-4 h-4 text-[#FE2C55] dark:text-[#25F4EE]" aria-hidden="true" />
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-black/10 dark:divide-white/10">
          {threads.length === 0 ? (
            <div className="p-6 text-center text-xs text-black/55 dark:text-white/55 space-y-2">
              <p>No conversations started yet.</p>
              <p className="text-black/45 dark:text-white/40">
                Open <strong>Discover</strong> below and tap Message on any creator or artist.
              </p>
            </div>
          ) : (
            threads.map((t) => {
              const active = selectedPeer?.id === t.peer.id;
              return (
                <button
                  key={t.peer.id}
                  type="button"
                  onClick={() => {
                    setSelectedPeer(t.peer);
                    setConfirmClearThread(false);
                    setErrorMsg(null);
                    loadConversation(t.peer.id);
                  }}
                  className={`w-full text-left p-4 flex items-center gap-3 transition-colors ${
                    active
                      ? 'bg-[#F1F1F2] dark:bg-[#161924]'
                      : 'hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  {t.peer.photoUrl ? (
                    <img
                      src={t.peer.photoUrl}
                      alt={t.peer.displayName}
                      className="w-11 h-11 rounded-full object-cover border border-black/10 dark:border-white/20 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-[#F1F1F2] dark:bg-[#1C202B] border border-black/10 dark:border-white/15 flex items-center justify-center text-xs font-bold text-[#0F1115] dark:text-[#25F4EE] shrink-0">
                      {t.peer.displayName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-[#0F1115] dark:text-white truncate">
                        {t.peer.displayName}
                      </p>
                      {t.unreadCount > 0 && (
                        <span className="rounded-full bg-[#FE2C55] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                          {t.unreadCount}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-black/55 dark:text-white/55 truncate mt-0.5">
                      {t.lastMessage ? t.lastMessage.text : t.peer.handle}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Chat Thread */}
      <div className="lg:col-span-8 flex flex-col">
        {selectedPeer ? (
          <>
            <div className="p-4 sm:p-5 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#F7F7F8] dark:bg-[#101219]">
              <div className="flex items-center gap-3 min-w-0">
                {selectedPeer.photoUrl ? (
                  <img
                    src={selectedPeer.photoUrl}
                    alt={selectedPeer.displayName}
                    className="w-10 h-10 rounded-full object-cover border border-black/10 dark:border-[#25F4EE]/50 shrink-0"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-white dark:bg-[#1C202B] border border-black/10 dark:border-white/15 flex items-center justify-center text-xs font-bold text-[#0F1115] dark:text-[#25F4EE] shrink-0">
                    {selectedPeer.displayName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-[#0F1115] dark:text-white truncate">
                    {selectedPeer.displayName}
                  </p>
                  <p className="text-[11px] font-mono text-black/60 dark:text-[#25F4EE] truncate">
                    {selectedPeer.handle.startsWith('@')
                      ? selectedPeer.handle
                      : `@${selectedPeer.handle}`}{' '}
                    · {selectedPeer.role === 'creator' ? 'Creator' : 'Artist'}
                  </p>
                </div>
              </div>

              {/* Clear Conversation Controls (2-click inline confirmation) */}
              {messages.length > 0 && (
                <div className="flex items-center gap-2 shrink-0">
                  {confirmClearThread ? (
                    <>
                      <button
                        type="button"
                        disabled={clearingThread}
                        onClick={handleClearThread}
                        className="rounded-lg bg-[#FE2C55] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#ff4066]"
                      >
                        {clearingThread ? 'Clearing...' : 'Confirm Delete Chat'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearThread(false)}
                        className="rounded-lg border border-black/15 dark:border-white/20 px-2.5 py-1.5 text-[11px] font-semibold"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearThread(true)}
                      title="Delete conversation"
                      className="inline-flex items-center gap-1 rounded-lg border border-black/15 dark:border-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#FE2C55] hover:bg-[#FE2C55]/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete Chat</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {isLocked && chatAccess && (
              <div className="m-4 rounded-2xl border border-[#FE2C55]/35 bg-[#FE2C55]/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <p className="font-bold text-[#FE2C55] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    {chatAccess.status === 'pending_admin'
                      ? 'Paid Package Order Pending Admin Approval'
                      : `Open Chat Locked on Free Tier (Packages from $${chatAccess.feeUsd.toFixed(2)})`}
                  </p>
                  <p className="text-black/75 dark:text-white/80">
                    {chatAccess.status === 'pending_admin'
                      ? 'Your package upgrade order is awaiting Admin verification. As soon as Admin approves, Direct Chat opens with ALL creators & artists and you keep 100% of earnings.'
                      : 'Free accounts cannot send Direct Messages. Upgrade to any Paid Package to open unlimited Direct Chat across all creators & artists and keep 100% earnings.'}
                  </p>
                </div>
                {chatAccess.status !== 'pending_admin' && (
                  <button
                    type="button"
                    onClick={() => setUnlockModalOpen(true)}
                    className="rounded-xl bg-[#FE2C55] px-4 py-2 text-xs font-extrabold text-white hover:bg-[#ff4066] shrink-0"
                  >
                    Choose Paid Package (3D)
                  </button>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[420px]">
              {messages.length === 0 ? (
                <p className="text-center text-xs text-black/50 dark:text-white/50 py-12">
                  Say hello to {selectedPeer.displayName}. Start your collaboration chat below.
                </p>
              ) : (
                messages.map((m) => {
                  const mine = m.senderId === currentUserId;
                  return (
                    <div
                      key={m.id}
                      className={`group flex items-end gap-1.5 ${mine ? 'justify-end' : 'justify-start'}`}
                    >
                      {mine && (
                        <button
                          type="button"
                          disabled={deletingMsgId === m.id}
                          onClick={() => handleDeleteMessage(m.id)}
                          aria-label="Delete message"
                          title="Delete message"
                          className="opacity-70 hover:opacity-100 p-1 text-black/45 dark:text-white/45 hover:text-[#FE2C55] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                          mine
                            ? 'bg-[#0F1115] text-white dark:bg-[#25F4EE] dark:text-black font-medium rounded-br-sm'
                            : 'bg-[#F1F1F2] text-[#0F1115] border border-black/5 dark:bg-[#171A23] dark:text-white dark:border-white/10 rounded-bl-sm'
                        }`}
                      >
                        <p>{m.text}</p>
                        <p
                          className={`text-[10px] mt-1 ${
                            mine
                              ? 'text-white/60 dark:text-black/60 text-right'
                              : 'text-black/45 dark:text-white/45'
                          }`}
                        >
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={scrollBottomRef} />
            </div>

            {errorMsg && (
              <p className="px-5 pb-2 text-xs text-[#FE2C55] font-medium">{errorMsg}</p>
            )}

            <form
              onSubmit={handleSend}
              className="p-4 border-t border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#101219] flex items-center gap-3"
            >
              <input
                type="text"
                disabled={isLocked}
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={
                  isLocked
                    ? 'Unlock paid chat membership above to message...'
                    : `Write a message to ${selectedPeer.displayName}...`
                }
                className="flex-1 rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#090A0F] px-4 py-2.5 text-sm text-[#0F1115] dark:text-white focus:border-[#0F1115] dark:focus:border-[#25F4EE] focus:outline-none disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={sending || isLocked || !draftText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FE2C55] px-4 py-2.5 text-xs font-extrabold text-white hover:bg-[#ff4066] disabled:opacity-50 transition-colors"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{sending ? 'Sending' : 'Send'}</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-sm text-black/55 dark:text-white/55">
            <MessageCircle className="w-8 h-8 text-[#FE2C55] dark:text-[#25F4EE]/60 mb-3" aria-hidden="true" />
            <p className="font-semibold text-[#0F1115] dark:text-white/80">Select a conversation</p>
            <p className="text-xs text-black/50 dark:text-white/45 mt-1 max-w-xs">
              Pick a conversation on the left or tap <strong>Discover</strong> to message any creator or artist on VYBZ NETWORK.
            </p>
          </div>
        )}
      </div>

      {unlockModalOpen && (
        <Packages3DModal
          token={token}
          currentSummary={packageSummary}
          requireForActionLabel="open 1-on-1 Direct Chat across all Creators & Artists (and keep 100% earnings)"
          onClose={() => setUnlockModalOpen(false)}
          onSelectCompleted={() => {
            if (selectedPeer) loadConversation(selectedPeer.id);
            onPackageUpdated?.();
          }}
        />
      )}
    </div>
  );
}

interface AffiliationPanelProps {
  token: string;
}

export function AffiliationMonetizationPanel({ token }: AffiliationPanelProps) {
  const [aff, setAff] = useState<AffiliationDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [method, setMethod] = useState<WithdrawalMethod>('mpesa');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [details, setDetails] = useState({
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
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAffiliation = useCallback(async () => {
    try {
      const { res, data } = await fetchJsonSafe<AffiliationDashboardData>('/api/affiliation/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok && data) {
        setAff(data);
      }
    } catch {
      // Ignore transient errors
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAffiliation();
  }, [loadAffiliation]);

  const inviteUrl =
    typeof window !== 'undefined' && aff
      ? `${window.location.origin}${aff.invitePath}`
      : aff?.invitePath || '';

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aff) return;
    setStatusMsg(null);
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setStatusMsg({ type: 'err', text: 'Enter a valid USD amount greater than $0.00.' });
      return;
    }
    if (num > aff.availableBalanceUsd + 0.001) {
      setStatusMsg({
        type: 'err',
        text: `Requested amount exceeds your affiliate balance ($${aff.availableBalanceUsd.toFixed(2)}).`,
      });
      return;
    }

    const paymentDetails =
      method === 'mpesa'
        ? {
            mpesaFullName: details.mpesaFullName.trim(),
            mpesaPhone: details.mpesaPhone.trim(),
            mpesaNetwork: details.mpesaNetwork.trim(),
          }
        : method === 'wire_transfer'
          ? {
              bankAccountName: details.bankAccountName.trim(),
              bankName: details.bankName.trim(),
              bankAccountNumber: details.bankAccountNumber.trim(),
              bankSwiftCode: details.bankSwiftCode.trim(),
              bankCountry: details.bankCountry.trim(),
            }
          : {
              paypalEmail: details.paypalEmail.trim(),
              paypalAccountName: details.paypalAccountName.trim(),
            };

    setSubmitting(true);
    try {
      const { res, data } = await fetchJsonSafe<{ error?: string; message?: string }>(
        '/api/affiliation/withdraw',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            amountUsd: Number(num.toFixed(2)),
            method,
            paymentDetails,
            note: note.trim(),
          }),
        },
      );
      if (!res.ok) throw new Error(data.error || 'Could not process affiliate withdrawal.');
      setStatusMsg({
        type: 'ok',
        text:
          data.message ||
          'Affiliate withdrawal submitted! No minimum limit — Admin processes anytime requests.',
      });
      setAmount('');
      setNote('');
      loadAffiliation();
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit affiliate withdrawal.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !aff) {
    return (
      <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-6 text-sm text-black/60 dark:text-white/60">
        Loading Affiliation Program...
      </div>
    );
  }

  const progressPct = Math.min(100, Math.round((aff.currentCycleProgress / aff.milestoneSize) * 100));

  return (
    <div className="space-y-6">
      {/* Header Banner + Referral Link */}
      <div className="rounded-3xl border border-black/10 dark:border-[#25F4EE]/30 bg-white dark:bg-gradient-to-br dark:from-[#0B0F16] dark:to-[#0B0C10] p-6 sm:p-8 space-y-5 shadow-sm dark:shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#FE2C55] dark:text-[#25F4EE]">
              <Gift className="w-4 h-4" aria-hidden="true" />
              <span>VYBZ Affiliation Program · No Minimum Withdrawal</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-[#0F1115] dark:text-white">
              Earn $10 Directly for Every 5 Qualified Creators/Artists
            </h2>
            <p className="text-xs text-black/70 dark:text-white/70 max-w-2xl leading-relaxed">
              Invite 5 users with your link. Once each invited member submits content and it is
              approved by Admin, <strong>$10.00</strong> unlocks immediately. Withdraw anytime with{' '}
              <strong>$0 minimum</strong>.
            </p>
          </div>
          <div className="rounded-xl border border-black/10 dark:border-white/15 bg-[#F7F7F8] dark:bg-black/60 px-4 py-3 text-right shrink-0">
            <p className="text-[11px] text-black/55 dark:text-white/55">Your Referral Code</p>
            <p className="font-mono text-base font-extrabold text-[#0F1115] dark:text-[#25F4EE]">
              {aff.referralCode}
            </p>
          </div>
        </div>

        {/* Invite Link Copy Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            readOnly
            value={inviteUrl}
            aria-label="Your Affiliation Invite Link"
            className="flex-1 rounded-xl border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-4 py-2.5 text-xs font-mono text-[#0F1115] dark:text-white/90"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F1115] text-white dark:bg-[#25F4EE] dark:text-black px-5 py-2.5 text-xs font-extrabold hover:opacity-90 transition-colors shrink-0"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Link Copied' : 'Copy Invite Link'}</span>
          </button>
        </div>

        {/* Milestone Progress Bar */}
        <div className="rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#12141A] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#0F1115] dark:text-white">
              Current Cycle Progress: {aff.currentCycleProgress} / {aff.milestoneSize} qualified
            </span>
            <span className="font-mono font-bold text-[#FE2C55] dark:text-[#25F4EE]">
              {aff.remainingForNextBonus} more for next +${aff.milestoneBonusUsd.toFixed(2)}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-black/10 dark:bg-black overflow-hidden border border-black/5 dark:border-white/10">
            <div
              className="h-full bg-gradient-to-r from-[#25F4EE] to-[#FE2C55] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-black/40 p-4">
            <p className="text-[11px] text-black/55 dark:text-white/55">Referred Users</p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
              {aff.totalReferred}
            </p>
          </div>
          <div className="rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-black/40 p-4">
            <p className="text-[11px] text-black/55 dark:text-white/55">Qualified (Approved Link)</p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-[#25F4EE]">
              {aff.qualifiedCount}
            </p>
          </div>
          <div className="rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-black/40 p-4">
            <p className="text-[11px] text-black/55 dark:text-white/55">Total Affiliate Earned</p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">
              ${aff.totalBonusEarnedUsd.toFixed(2)}
            </p>
          </div>
          <div className="rounded-xl border border-[#25F4EE]/50 bg-[#25F4EE]/15 dark:bg-[#0B1B1D] p-4">
            <p className="text-[11px] font-bold text-[#0F1115] dark:text-[#25F4EE]">
              Available Anytime ($0 Min)
            </p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0F1115] dark:text-[#25F4EE]">
              ${aff.availableBalanceUsd.toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      {/* Withdraw Anytime Form + Referrals & History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-6 space-y-4 shadow-sm dark:shadow-none">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold">Withdraw Affiliate Bonus</h3>
            <span className="font-mono text-xs font-bold text-[#FE2C55] dark:text-[#25F4EE] tabular-nums">
              Anytime · Min $0
            </span>
          </div>
          <p className="text-xs text-black/60 dark:text-white/60">
            No minimum threshold required. Request your affiliate earnings anytime via M-Pesa, Wire
            Transfer, or PayPal.
          </p>

          {statusMsg && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-xs border ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                  : 'bg-[#FE2C55]/10 border-[#FE2C55]/40 text-[#FE2C55]'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <form onSubmit={handleWithdraw} className="space-y-4">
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
                  onClick={() => setMethod(key)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-bold transition-colors ${
                    method === key
                      ? 'bg-[#0F1115] text-white border-[#0F1115] dark:bg-[#25F4EE] dark:text-black dark:border-[#25F4EE]'
                      : 'bg-[#F7F7F8] text-black/75 border-black/15 dark:bg-[#12141A] dark:text-white/80 dark:border-white/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="affAmount" className="text-xs font-semibold">
                  Amount (USD, no minimum) *
                </label>
                <button
                  type="button"
                  disabled={aff.availableBalanceUsd <= 0}
                  onClick={() => setAmount(aff.availableBalanceUsd.toFixed(2))}
                  className="text-[11px] font-bold text-[#FE2C55] dark:text-[#25F4EE] hover:underline disabled:opacity-40"
                >
                  Use Max (${aff.availableBalanceUsd.toFixed(2)})
                </button>
              </div>
              <input
                id="affAmount"
                type="number"
                step="0.01"
                min="0.01"
                max={aff.availableBalanceUsd > 0 ? aff.availableBalanceUsd : undefined}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2 text-sm font-mono tabular-nums focus:border-[#0F1115] dark:focus:border-[#25F4EE] focus:outline-none"
              />
            </div>

            {method === 'mpesa' && (
              <div className="space-y-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#12141A] p-3.5 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Registered M-Pesa Full Name *"
                  value={details.mpesaFullName}
                  onChange={(e) => setDetails({ ...details, mpesaFullName: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                />
                <input
                  type="tel"
                  required
                  placeholder="M-Pesa Phone (+254 / +255...) *"
                  value={details.mpesaPhone}
                  onChange={(e) => setDetails({ ...details, mpesaPhone: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Network (e.g. Safaricom M-Pesa)"
                  value={details.mpesaNetwork}
                  onChange={(e) => setDetails({ ...details, mpesaNetwork: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                />
              </div>
            )}

            {method === 'wire_transfer' && (
              <div className="space-y-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#12141A] p-3.5 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Account Holder Name *"
                  value={details.bankAccountName}
                  onChange={(e) => setDetails({ ...details, bankAccountName: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="Bank Name *"
                  value={details.bankName}
                  onChange={(e) => setDetails({ ...details, bankName: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Account / IBAN *"
                    value={details.bankAccountNumber}
                    onChange={(e) =>
                      setDetails({ ...details, bankAccountNumber: e.target.value })
                    }
                    className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                  />
                  <input
                    type="text"
                    required
                    placeholder="SWIFT / BIC *"
                    value={details.bankSwiftCode}
                    onChange={(e) => setDetails({ ...details, bankSwiftCode: e.target.value })}
                    className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Bank Country *"
                  value={details.bankCountry}
                  onChange={(e) => setDetails({ ...details, bankCountry: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                />
              </div>
            )}

            {method === 'paypal' && (
              <div className="space-y-2.5 rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#12141A] p-3.5 text-xs">
                <input
                  type="email"
                  required
                  placeholder="PayPal Email Address *"
                  value={details.paypalEmail}
                  onChange={(e) => setDetails({ ...details, paypalEmail: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                />
                <input
                  type="text"
                  required
                  placeholder="PayPal Account Holder Name *"
                  value={details.paypalAccountName}
                  onChange={(e) => setDetails({ ...details, paypalAccountName: e.target.value })}
                  className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-white dark:bg-black px-3 py-2"
                />
              </div>
            )}

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note for Admin"
              className="w-full rounded-lg border border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#12141A] px-3.5 py-2 text-xs"
            />

            <button
              type="submit"
              disabled={submitting || aff.availableBalanceUsd <= 0}
              className="w-full rounded-xl bg-[#D91B47] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#FE2C55] disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Submitting...' : 'Withdraw Affiliate Bonus Anytime'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-6">
          {/* Referred Members List */}
          <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-6 space-y-4 shadow-sm dark:shadow-none">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Invited Members Tracker</h3>
              <span className="font-mono text-xs text-black/55 dark:text-white/55">
                {aff.referrals.length} referred
              </span>
            </div>
            {aff.referrals.length === 0 ? (
              <p className="text-xs text-black/55 dark:text-white/55 py-6 text-center border-t border-black/10 dark:border-white/10">
                No referred signups yet. Share your link above — every 5 friends whose links are approved unlock $10.00.
              </p>
            ) : (
              <div className="divide-y divide-black/10 dark:divide-white/10 border-t border-black/10 dark:border-white/10 text-xs">
                {aff.referrals.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold">
                        {r.referredName}{' '}
                        <span className="font-normal text-black/55 dark:text-white/50">
                          · {r.referredRole === 'creator' ? 'Creator' : 'Artist'} ·{' '}
                          {r.referredEmailMasked}
                        </span>
                      </p>
                      <p className="text-black/55 dark:text-white/50 mt-0.5">
                        Content submitted: {r.totalContentCount} · Approved: {r.approvedContentCount}
                      </p>
                    </div>
                    <span
                      className={`font-bold shrink-0 ${
                        r.status === 'qualified'
                          ? 'text-emerald-700 dark:text-[#25F4EE]'
                          : r.status === 'pending_content'
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-black/55 dark:text-white/60'
                      }`}
                    >
                      {r.status === 'qualified'
                        ? 'Qualified'
                        : r.status === 'pending_content'
                          ? 'Pending Approval'
                          : 'Needs Content Link'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Affiliation Withdrawals History */}
          <div className="rounded-3xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#0B0C10] p-6 space-y-4 shadow-sm dark:shadow-none">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Affiliate Withdrawals History</h3>
              <span className="font-mono text-xs text-black/55 dark:text-white/55">
                {aff.withdrawals.length} requests
              </span>
            </div>
            {aff.withdrawals.length === 0 ? (
              <p className="text-xs text-black/55 dark:text-white/55 py-4 border-t border-black/10 dark:border-white/10">
                No affiliate withdrawal requests yet.
              </p>
            ) : (
              <div className="divide-y divide-black/10 dark:divide-white/10 border-t border-black/10 dark:border-white/10 text-xs">
                {aff.withdrawals.map((w) => (
                  <div key={w.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold">
                        <span className="font-mono text-black/55 dark:text-white/55">
                          {w.referenceId}
                        </span>{' '}
                        · {w.method.toUpperCase()} ·{' '}
                        <span
                          className={
                            w.status === 'completed'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : w.status === 'approved'
                                ? 'text-cyan-700 dark:text-[#25F4EE]'
                                : w.status === 'declined'
                                  ? 'text-[#FE2C55]'
                                  : 'text-amber-700 dark:text-amber-300'
                          }
                        >
                          {w.status}
                        </span>
                      </p>
                      {w.transactionRef && (
                        <p className="font-mono text-emerald-700 dark:text-emerald-300 mt-0.5">
                          Tx: {w.transactionRef}
                        </p>
                      )}
                      {w.adminNote && (
                        <p className="text-black/55 dark:text-white/55 mt-0.5">{w.adminNote}</p>
                      )}
                    </div>
                    <p className="font-mono text-base font-extrabold tabular-nums text-[#0F1115] dark:text-[#25F4EE]">
                      ${w.amountUsd.toFixed(2)}
                    </p>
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
