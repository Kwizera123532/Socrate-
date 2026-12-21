import {
  AffiliationState,
  AffiliationWithdrawalRecord,
  ArtistAccountRecord,
  ChatAccessMode,
  ChatUnlockRequestRecord,
  CommunityState,
  CreatorAccountRecord,
  DatabaseSchema,
  DirectMessageRecord,
  PackagesState,
  PackageTierId,
  PasswordResetRecord,
  ReviewStatus,
  SlideVerificationStatus,
  UserPackageSummary,
  WithdrawalMethod,
  WithdrawalPaymentDetails,
} from './dbTypes.js';
import {
  DEFAULT_PACKAGES_STATE,
  resolveUserPackageSummary,
} from './packages.js';
import { cleanText } from './security.js';

export const SETTING_KEY_COMMUNITY = 'vybz_community_state';
export const SETTING_KEY_AFFILIATION = 'vybz_affiliation_state';
export const SETTING_KEY_PASSWORD_RESETS = 'vybz_password_resets';

export const AFFILIATION_MILESTONE_SIZE = 5;
export const AFFILIATION_MILESTONE_USD = 10;

export const DEFAULT_CHAT_PAYMENT_INSTRUCTIONS =
  'Send the exact Chat Membership Fee (USD equivalent) to the official VYBZ NETWORK Admin Escrow account (M-Pesa / Bank Wire / PayPal — confirm latest account numbers with VYBZ Support or Admin Desk), then submit your transaction reference below. Admin verifies & unlocks 2-way chat immediately.';

export const EMPTY_COMMUNITY_STATE: CommunityState = {
  profilesMeta: {},
  follows: [],
  messages: [],
  chatUnlockRequests: [],
  chatPaymentInstructions: DEFAULT_CHAT_PAYMENT_INSTRUCTIONS,
};

export const EMPTY_AFFILIATION_STATE: AffiliationState = {
  referrals: [],
  withdrawals: [],
};

export interface JsonSettingStore {
  getJson<T>(key: string, fallback: T): Promise<T>;
  saveJson(key: string, value: unknown): Promise<void>;
}

export function normalizeCommunityState(raw: unknown): CommunityState {
  if (!raw || typeof raw !== 'object') {
    return {
      profilesMeta: {},
      follows: [],
      messages: [],
      chatUnlockRequests: [],
      chatPaymentInstructions: DEFAULT_CHAT_PAYMENT_INSTRUCTIONS,
    };
  }
  const obj = raw as Partial<CommunityState>;
  return {
    profilesMeta: obj.profilesMeta && typeof obj.profilesMeta === 'object' ? { ...obj.profilesMeta } : {},
    follows: Array.isArray(obj.follows) ? obj.follows.slice() : [],
    messages: Array.isArray(obj.messages) ? obj.messages.slice() : [],
    chatUnlockRequests: Array.isArray(obj.chatUnlockRequests) ? obj.chatUnlockRequests.slice() : [],
    chatPaymentInstructions:
      typeof obj.chatPaymentInstructions === 'string' && obj.chatPaymentInstructions.trim()
        ? obj.chatPaymentInstructions
        : DEFAULT_CHAT_PAYMENT_INSTRUCTIONS,
  };
}

export function normalizeAffiliationState(raw: unknown): AffiliationState {
  if (!raw || typeof raw !== 'object') {
    return { referrals: [], withdrawals: [] };
  }
  const obj = raw as Partial<AffiliationState>;
  return {
    referrals: Array.isArray(obj.referrals) ? obj.referrals.slice() : [],
    withdrawals: Array.isArray(obj.withdrawals) ? obj.withdrawals.slice() : [],
  };
}

export function normalizePasswordResets(raw: unknown): PasswordResetRecord[] {
  return Array.isArray(raw) ? (raw as PasswordResetRecord[]).slice() : [];
}

export function computeLiveViewsGeneric(item: {
  status: ReviewStatus;
  baseViews: number;
  liveRatePerSec: number;
  approvedAt?: string;
}): number {
  if (item.status !== 'approved' || !item.approvedAt) {
    return 0;
  }
  const elapsedSec = Math.max(0, (Date.now() - Date.parse(item.approvedAt)) / 1000);
  return Math.max(0, Math.floor(item.baseViews + elapsedSec * item.liveRatePerSec));
}

export function normalizeHandle(input: string, fallbackName: string, referenceId: string): string {
  const cleaned = (input || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9._]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30);
  if (cleaned.length >= 2) return cleaned;
  const fromName = (fallbackName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 20);
  const suffix = referenceId.split('-').pop()?.toLowerCase() || 'vybz';
  return fromName ? `${fromName}_${suffix.slice(0, 4)}` : `vybz_${suffix}`;
}

export function getReferralCodeForUser(referenceId: string): string {
  return (referenceId || '').trim().toUpperCase();
}

export function getProfileChatSettings(community: CommunityState, userId: string): {
  chatAccessMode: ChatAccessMode;
  chatFeeUsd: number;
  chatPayoutMethod: string;
  chatPayoutDetails: string;
} {
  const meta = community.profilesMeta[userId] || {};
  const rawFee = Number(meta.chatFeeUsd || 0);
  const chatFeeUsd = Number.isFinite(rawFee) && rawFee > 0 ? Number(Math.min(5000, rawFee).toFixed(2)) : 0;
  const chatAccessMode: ChatAccessMode = meta.chatAccessMode === 'paid' && chatFeeUsd > 0 ? 'paid' : 'free';
  return {
    chatAccessMode,
    chatFeeUsd: chatAccessMode === 'paid' ? chatFeeUsd : 0,
    chatPayoutMethod: meta.chatPayoutMethod || '',
    chatPayoutDetails: meta.chatPayoutDetails || '',
  };
}

export function getChatPairAccess(
  community: CommunityState,
  viewerId: string | undefined,
  targetUserId: string,
  packagesState: PackagesState = DEFAULT_PACKAGES_STATE,
): {
  allowed: boolean;
  status: 'unlocked' | 'payment_required' | 'pending_admin';
  feeUsd: number;
  instructions: string;
} {
  const instructions = packagesState.paymentInstructions || community.chatPaymentInstructions || DEFAULT_CHAT_PAYMENT_INSTRUCTIONS;
  if (!viewerId || viewerId === targetUserId) {
    return { allowed: true, status: 'unlocked', feeUsd: 0, instructions };
  }

  const viewerPkg = resolveUserPackageSummary(packagesState, community, viewerId);
  if (viewerPkg.chatEnabled) {
    return { allowed: true, status: 'unlocked', feeUsd: 0, instructions };
  }

  if (viewerPkg.pendingOrder) {
    return {
      allowed: false,
      status: 'pending_admin',
      feeUsd: viewerPkg.pendingOrder.amountUsd,
      instructions,
    };
  }

  const paidPlans = packagesState.plans.filter(
    (p) => p.isActive && p.id !== 'free' && p.chatEnabled && p.priceUsd > 0,
  );
  const lowestPaidPrice =
    paidPlans.length > 0 ? Math.min(...paidPlans.map((p) => p.priceUsd)) : 15;

  return {
    allowed: false,
    status: 'payment_required',
    feeUsd: lowestPaidPrice,
    instructions,
  };
}

export function enrichCreatorProfile(
  creator: CreatorAccountRecord,
  community: CommunityState,
  packagesState: PackagesState = DEFAULT_PACKAGES_STATE,
) {
  const meta = community.profilesMeta[creator.id] || {};
  const chat = getProfileChatSettings(community, creator.id);
  const handle = normalizeHandle(meta.handle || '', creator.stageName || creator.fullName, creator.referenceId);
  const slideVerificationStatus: SlideVerificationStatus = meta.slideVerificationStatus || 'pending';
  const isVerified =
    slideVerificationStatus === 'approved' &&
    meta.isVerified !== false &&
    (creator.accountStatus || 'active') !== 'suspended';
  const packageSummary: UserPackageSummary = resolveUserPackageSummary(
    packagesState,
    community,
    creator.id,
  );
  return {
    id: creator.id,
    referenceId: creator.referenceId,
    email: creator.email,
    fullName: creator.fullName,
    stageName: creator.stageName,
    country: creator.country,
    city: creator.city,
    whatsapp: creator.whatsapp,
    bio: meta.bio !== undefined ? meta.bio : creator.bio,
    platforms: creator.platforms,
    profileLinks: creator.profileLinks,
    categories: creator.categories,
    languages: creator.languages,
    payoutMethod: creator.payoutMethod,
    payoutDetails: creator.payoutDetails,
    ageConfirmed: creator.ageConfirmed,
    isMinorWithGuardianConsent: creator.isMinorWithGuardianConsent,
    photoUrl: meta.photoUrl || creator.photoUrl,
    handle,
    referralCode: getReferralCodeForUser(creator.referenceId),
    chatAccessMode: packageSummary.chatEnabled ? ('free' as ChatAccessMode) : chat.chatAccessMode,
    chatFeeUsd: chat.chatFeeUsd,
    chatPayoutMethod: chat.chatPayoutMethod,
    chatPayoutDetails: chat.chatPayoutDetails,
    paidOutUsd: creator.paidOutUsd,
    manualAdjustmentUsd: creator.manualAdjustmentUsd || 0,
    accountStatus: creator.accountStatus || 'active',
    adminDashboardNote: creator.adminDashboardNote,
    slideVerificationStatus,
    isVerified,
    verifiedAt: meta.verifiedAt,
    verificationNote: meta.verificationNote,
    packageSummary,
    createdAt: creator.createdAt,
  };
}

export function enrichArtistProfile(
  artist: ArtistAccountRecord,
  community: CommunityState,
  packagesState: PackagesState = DEFAULT_PACKAGES_STATE,
) {
  const meta = community.profilesMeta[artist.id] || {};
  const chat = getProfileChatSettings(community, artist.id);
  const handle = normalizeHandle(meta.handle || '', artist.stageName || artist.artistName, artist.referenceId);
  const packageSummary: UserPackageSummary = resolveUserPackageSummary(
    packagesState,
    community,
    artist.id,
  );
  return {
    id: artist.id,
    referenceId: artist.referenceId,
    email: artist.email,
    artistName: artist.artistName,
    stageName: artist.stageName,
    country: artist.country,
    phoneOrWhatsapp: artist.phoneOrWhatsapp,
    socialLinks: artist.socialLinks,
    photoUrl: meta.photoUrl,
    bio: meta.bio || '',
    handle,
    referralCode: getReferralCodeForUser(artist.referenceId),
    chatAccessMode: packageSummary.chatEnabled ? ('free' as ChatAccessMode) : chat.chatAccessMode,
    chatFeeUsd: chat.chatFeeUsd,
    chatPayoutMethod: chat.chatPayoutMethod,
    chatPayoutDetails: chat.chatPayoutDetails,
    accountStatus: artist.accountStatus || 'active',
    adminDashboardNote: artist.adminDashboardNote,
    packageSummary,
    createdAt: artist.createdAt,
  };
}

// Privacy boundary: CommunityUserSummaryDto MUST NEVER expose private email, phone, whatsapp, or payout details.
export interface CommunityUserSummaryDto {
  id: string;
  role: 'creator' | 'artist';
  referenceId: string;
  displayName: string;
  fullName: string;
  handle: string;
  bio: string;
  photoUrl?: string;
  country: string;
  followersCount: number;
  followingCount: number;
  totalViews: number;
  postsCount: number;
  isFollowing: boolean;
  referralCode: string;
  chatAccessMode: ChatAccessMode;
  chatFeeUsd: number;
  chatUnlockStatus?: 'unlocked' | 'payment_required' | 'pending_admin';
  chatEnabled?: boolean;
  packageId?: PackageTierId | null;
  packageName?: string;
  isPaidPackage?: boolean;
  isVerified?: boolean;
  createdAt: string;
}

export function buildCommunityUsersList(
  db: DatabaseSchema,
  community: CommunityState,
  viewerId?: string,
  searchQuery?: string,
  packagesState: PackagesState = DEFAULT_PACKAGES_STATE,
): CommunityUserSummaryDto[] {
  const q = (searchQuery || '').trim().toLowerCase();
  const followsByTarget = new Map<string, number>();
  const followingCountByUser = new Map<string, number>();
  const viewerFollowSet = new Set<string>();

  for (const f of community.follows) {
    followsByTarget.set(f.followingId, (followsByTarget.get(f.followingId) || 0) + 1);
    followingCountByUser.set(f.followerId, (followingCountByUser.get(f.followerId) || 0) + 1);
    if (viewerId && f.followerId === viewerId) {
      viewerFollowSet.add(f.followingId);
    }
  }

  const users: CommunityUserSummaryDto[] = [];

  for (const c of db.creator_accounts) {
    if ((c.accountStatus || 'active') === 'suspended') continue;
    const enriched = enrichCreatorProfile(c, community, packagesState);
    const approvedPosts = db.creator_posts.filter((p) => p.creatorId === c.id && p.status === 'approved');
    const totalViews = approvedPosts.reduce((acc, p) => acc + computeLiveViewsGeneric(p), 0);
    const pairAccess = getChatPairAccess(community, viewerId, c.id, packagesState);
    users.push({
      id: c.id,
      role: 'creator',
      referenceId: c.referenceId,
      displayName: enriched.stageName,
      fullName: enriched.stageName,
      handle: enriched.handle,
      bio: enriched.bio || '',
      photoUrl: enriched.photoUrl,
      country: enriched.country || 'Pan-Africa',
      followersCount: followsByTarget.get(c.id) || 0,
      followingCount: followingCountByUser.get(c.id) || 0,
      totalViews,
      postsCount: approvedPosts.length,
      isFollowing: viewerFollowSet.has(c.id),
      referralCode: enriched.referralCode,
      chatAccessMode: pairAccess.allowed ? 'free' : 'paid',
      chatFeeUsd: pairAccess.feeUsd,
      chatUnlockStatus: viewerId ? pairAccess.status : undefined,
      chatEnabled: enriched.packageSummary.chatEnabled,
      packageId: enriched.packageSummary.packageId,
      packageName: enriched.packageSummary.packageName,
      isPaidPackage: enriched.packageSummary.isPaidPackage,
      isVerified: enriched.isVerified,
      createdAt: c.createdAt,
    });
  }

  for (const a of db.artist_accounts) {
    if ((a.accountStatus || 'active') === 'suspended') continue;
    const enriched = enrichArtistProfile(a, community, packagesState);
    const approvedSubs = db.artist_submissions.filter((s) => s.artistId === a.id && s.status === 'approved');
    const totalViews = approvedSubs.reduce((acc, s) => acc + computeLiveViewsGeneric(s), 0);
    const pairAccess = getChatPairAccess(community, viewerId, a.id, packagesState);
    users.push({
      id: a.id,
      role: 'artist',
      referenceId: a.referenceId,
      displayName: enriched.stageName,
      fullName: enriched.stageName,
      handle: enriched.handle,
      bio: enriched.bio || '',
      photoUrl: enriched.photoUrl,
      country: enriched.country || 'Pan-Africa',
      followersCount: followsByTarget.get(a.id) || 0,
      followingCount: followingCountByUser.get(a.id) || 0,
      totalViews,
      postsCount: approvedSubs.length,
      isFollowing: viewerFollowSet.has(a.id),
      referralCode: enriched.referralCode,
      chatAccessMode: pairAccess.allowed ? 'free' : 'paid',
      chatFeeUsd: pairAccess.feeUsd,
      chatUnlockStatus: viewerId ? pairAccess.status : undefined,
      chatEnabled: enriched.packageSummary.chatEnabled,
      packageId: enriched.packageSummary.packageId,
      packageName: enriched.packageSummary.packageName,
      isPaidPackage: enriched.packageSummary.isPaidPackage,
      isVerified: false,
      createdAt: a.createdAt,
    });
  }

  const filtered = q
    ? users.filter(
        (u) =>
          u.displayName.toLowerCase().includes(q) ||
          u.fullName.toLowerCase().includes(q) ||
          u.handle.toLowerCase().includes(q) ||
          u.country.toLowerCase().includes(q),
      )
    : users;

  return filtered.sort((a, b) => {
    if (b.followersCount !== a.followersCount) return b.followersCount - a.followersCount;
    if (b.totalViews !== a.totalViews) return b.totalViews - a.totalViews;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });
}

export function buildCommunityUserDetail(
  db: DatabaseSchema,
  community: CommunityState,
  targetId: string,
  viewerId?: string,
  packagesState: PackagesState = DEFAULT_PACKAGES_STATE,
) {
  const all = buildCommunityUsersList(db, community, viewerId, undefined, packagesState);
  const user = all.find((u) => u.id === targetId);
  if (!user) return null;

  const content =
    user.role === 'creator'
      ? db.creator_posts
          .filter((p) => p.creatorId === user.id && p.status === 'approved')
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .map((p) => ({
            id: p.id,
            title: p.title,
            platform: p.platform,
            url: p.contentUrl,
            songOrCampaign: p.songOrCampaign || undefined,
            liveViews: computeLiveViewsGeneric(p),
            createdAt: p.createdAt,
          }))
      : db.artist_submissions
          .filter((s) => s.artistId === user.id && s.status === 'approved')
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
          .map((s) => ({
            id: s.id,
            title: s.songTitle,
            platform: s.platform,
            url: s.contentLink,
            songOrCampaign: s.objective || undefined,
            liveViews: computeLiveViewsGeneric(s),
            createdAt: s.createdAt,
          }));

  return { user, content };
}

export function findCommunityUserAccount(
  db: DatabaseSchema,
  userId: string,
): { id: string; role: 'creator' | 'artist'; stageName: string; email: string; referenceId: string } | null {
  const creator = db.creator_accounts.find(
    (c) => c.id === userId && (c.accountStatus || 'active') !== 'suspended',
  );
  if (creator) {
    return {
      id: creator.id,
      role: 'creator',
      stageName: creator.stageName,
      email: creator.email,
      referenceId: creator.referenceId,
    };
  }
  const artist = db.artist_accounts.find(
    (a) => a.id === userId && (a.accountStatus || 'active') !== 'suspended',
  );
  if (artist) {
    return {
      id: artist.id,
      role: 'artist',
      stageName: artist.stageName,
      email: artist.email,
      referenceId: artist.referenceId,
    };
  }
  return null;
}

export function getDirectMessageThreads(
  db: DatabaseSchema,
  community: CommunityState,
  viewerId: string,
) {
  const allUsers = buildCommunityUsersList(db, community, viewerId);
  const userMap = new Map(allUsers.map((u) => [u.id, u]));

  const byPeer = new Map<string, DirectMessageRecord[]>();
  for (const msg of community.messages) {
    if (msg.senderId !== viewerId && msg.recipientId !== viewerId) continue;
    const peerId = msg.senderId === viewerId ? msg.recipientId : msg.senderId;
    if (peerId === viewerId || !userMap.has(peerId)) continue;
    const arr = byPeer.get(peerId) || [];
    arr.push(msg);
    byPeer.set(peerId, arr);
  }

  return Array.from(byPeer.entries())
    .map(([peerId, msgs]) => {
      const sorted = msgs.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      const unreadCount = msgs.filter(
        (m) => m.recipientId === viewerId && m.senderId === peerId && !m.readAt,
      ).length;
      return {
        peer: userMap.get(peerId)!,
        lastMessage: sorted[0] || null,
        unreadCount,
      };
    })
    .sort((a, b) => {
      const tA = a.lastMessage ? Date.parse(a.lastMessage.createdAt) : 0;
      const tB = b.lastMessage ? Date.parse(b.lastMessage.createdAt) : 0;
      return tB - tA;
    });
}

export function maskEmail(email: string): string {
  const parts = (email || '').split('@');
  if (parts.length !== 2) return '***';
  const local = parts[0];
  const prefix = local.slice(0, Math.min(2, local.length));
  return `${prefix}***@${parts[1]}`;
}

export function findReferrerByCode(
  db: DatabaseSchema,
  rawCode?: string,
): { id: string; role: 'creator' | 'artist'; referenceId: string; email: string } | null {
  const code = (rawCode || '').trim().toUpperCase();
  if (!code) return null;

  const creator = db.creator_accounts.find(
    (c) =>
      c.referenceId.toUpperCase() === code ||
      c.referenceId.replace(/^VYBZ-/, '').toUpperCase() === code,
  );
  if (creator) {
    return { id: creator.id, role: 'creator', referenceId: creator.referenceId, email: creator.email };
  }

  const artist = db.artist_accounts.find(
    (a) =>
      a.referenceId.toUpperCase() === code ||
      a.referenceId.replace(/^VYBZ-/, '').toUpperCase() === code,
  );
  if (artist) {
    return { id: artist.id, role: 'artist', referenceId: artist.referenceId, email: artist.email };
  }

  return null;
}

export function buildAffiliationDashboard(
  db: DatabaseSchema,
  affiliation: AffiliationState,
  userId: string,
  userReferenceId: string,
) {
  const referralCode = getReferralCodeForUser(userReferenceId);
  const myReferrals = affiliation.referrals
    .filter((r) => r.referrerId === userId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const referrals = myReferrals.map((r) => {
    const creatorPosts = db.creator_posts.filter((p) => p.creatorId === r.referredUserId);
    const artistSubs = db.artist_submissions.filter((s) => s.artistId === r.referredUserId);
    const totalContentCount = creatorPosts.length + artistSubs.length;
    const approvedContentCount =
      creatorPosts.filter((p) => p.status === 'approved').length +
      artistSubs.filter((s) => s.status === 'approved').length;

    const status: 'signed_up' | 'pending_content' | 'qualified' =
      approvedContentCount > 0 ? 'qualified' : totalContentCount > 0 ? 'pending_content' : 'signed_up';

    return {
      id: r.id,
      referredUserId: r.referredUserId,
      referredRole: r.referredRole,
      referredName: r.referredName,
      referredEmailMasked: maskEmail(r.referredEmail),
      status,
      approvedContentCount,
      totalContentCount,
      createdAt: r.createdAt,
    };
  });

  const qualifiedCount = referrals.filter((r) => r.status === 'qualified').length;
  const milestonesEarned = Math.floor(qualifiedCount / AFFILIATION_MILESTONE_SIZE);
  const currentCycleProgress = qualifiedCount % AFFILIATION_MILESTONE_SIZE;
  const remainingForNextBonus =
    currentCycleProgress === 0 ? AFFILIATION_MILESTONE_SIZE : AFFILIATION_MILESTONE_SIZE - currentCycleProgress;
  const totalBonusEarnedUsd = Number((milestonesEarned * AFFILIATION_MILESTONE_USD).toFixed(2));

  const withdrawals = affiliation.withdrawals
    .filter((w) => w.userId === userId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  const paidOutUsd = Number(
    withdrawals
      .filter((w) => w.status === 'completed')
      .reduce((acc, w) => acc + w.amountUsd, 0)
      .toFixed(2),
  );

  const pendingWithdrawalsUsd = Number(
    withdrawals
      .filter((w) => w.status === 'pending' || w.status === 'approved')
      .reduce((acc, w) => acc + w.amountUsd, 0)
      .toFixed(2),
  );

  const availableBalanceUsd = Number(
    Math.max(0, totalBonusEarnedUsd - paidOutUsd - pendingWithdrawalsUsd).toFixed(2),
  );

  return {
    referralCode,
    invitePath: `/?ref=${encodeURIComponent(referralCode)}`,
    totalReferred: referrals.length,
    qualifiedCount,
    milestoneSize: AFFILIATION_MILESTONE_SIZE,
    milestoneBonusUsd: AFFILIATION_MILESTONE_USD,
    currentCycleProgress,
    remainingForNextBonus,
    milestonesEarned,
    totalBonusEarnedUsd,
    paidOutUsd,
    pendingWithdrawalsUsd,
    availableBalanceUsd,
    minimumWithdrawalUsd: 0,
    referrals,
    withdrawals,
  };
}

export function validateWithdrawalPaymentDetails(
  method: WithdrawalMethod,
  rawDetails: Record<string, unknown>,
): { details?: WithdrawalPaymentDetails; error?: string } {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const paymentDetails: WithdrawalPaymentDetails = {};
  if (method === 'mpesa') {
    paymentDetails.mpesaFullName = cleanText(rawDetails.mpesaFullName, 120);
    paymentDetails.mpesaPhone = cleanText(rawDetails.mpesaPhone, 60);
    paymentDetails.mpesaNetwork = cleanText(rawDetails.mpesaNetwork, 80);
    if (!paymentDetails.mpesaFullName || !paymentDetails.mpesaPhone || !paymentDetails.mpesaNetwork) {
      return { error: 'Please complete M-Pesa registered name, phone number, and network/country.' };
    }
    return { details: paymentDetails };
  }
  if (method === 'wire_transfer') {
    paymentDetails.bankAccountName = cleanText(rawDetails.bankAccountName, 140);
    paymentDetails.bankName = cleanText(rawDetails.bankName, 140);
    paymentDetails.bankAccountNumber = cleanText(rawDetails.bankAccountNumber, 100);
    paymentDetails.bankSwiftCode = cleanText(rawDetails.bankSwiftCode, 60);
    paymentDetails.bankCountry = cleanText(rawDetails.bankCountry, 100);
    if (
      !paymentDetails.bankAccountName ||
      !paymentDetails.bankName ||
      !paymentDetails.bankAccountNumber ||
      !paymentDetails.bankSwiftCode ||
      !paymentDetails.bankCountry
    ) {
      return {
        error:
          'Please complete account holder name, bank name, account number/IBAN, SWIFT/BIC code, and bank country.',
      };
    }
    return { details: paymentDetails };
  }
  paymentDetails.paypalEmail = cleanText(rawDetails.paypalEmail, 160);
  paymentDetails.paypalAccountName = cleanText(rawDetails.paypalAccountName, 120);
  if (!emailRegex.test(paymentDetails.paypalEmail) || !paymentDetails.paypalAccountName) {
    return { error: 'Please enter a valid PayPal email address and account holder name.' };
  }
  return { details: paymentDetails };
}

export function generateSixDigitCode(): string {
  const arr = new Uint32Array(1);
  globalThis.crypto.getRandomValues(arr);
  return String((arr[0] % 900000) + 100000);
}

export async function hashPasswordResetCode(
  email: string,
  role: 'creator' | 'artist',
  code: string,
  pepper: string,
): Promise<string> {
  const input = `${pepper}:${role}:${email.trim().toLowerCase()}:${code.trim()}`;
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function escapeHtmlEmail(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendPasswordResetEmailViaResend(params: {
  resendApiKey: string;
  fromEmail: string;
  toEmail: string;
  recipientName: string;
  role: 'creator' | 'artist';
  code: string;
  appUrl?: string;
}): Promise<void> {
  const roleLabel = params.role === 'creator' ? 'Creator Portal' : 'Artist Portal';
  const cleanedFrom = params.fromEmail.trim().replace(/^["']|["']$/g, '').trim();
  const siteUrl = (params.appUrl || 'https://vybznetwork.com')
    .trim()
    .replace(/^["']|["']$/g, '')
    .replace(/\/+$/, '');
  const safeName = escapeHtmlEmail(params.recipientName || 'Member');
  const safeSiteUrl = escapeHtmlEmail(siteUrl);
  const safeCode = escapeHtmlEmail(params.code);
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #0B0C10; color: #FFFFFF; padding: 32px; border-radius: 16px; border: 1px solid #222633;">
      <div style="font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase; color: #25F4EE; font-weight: 700;">VYBZ NETWORK · OFFICIAL SECURITY</div>
      <h1 style="margin: 12px 0 8px; font-size: 22px; color: #FFFFFF;">Reset Your ${roleLabel} Password</h1>
      <p style="margin: 0 0 20px; color: #B4BAC6; font-size: 14px; line-height: 1.6;">
        Hello ${safeName},<br/>
        Use the official 6-digit verification code below to set a new password on <a href="${safeSiteUrl}" style="color: #25F4EE; text-decoration: none;">VYBZNETWORK.COM</a>.
      </p>
      <div style="background: #141720; border: 1px solid #25F4EE; border-radius: 12px; padding: 18px; text-align: center; margin: 20px 0;">
        <div style="font-size: 11px; color: #9CA3AF; text-transform: uppercase; letter-spacing: 0.12em;">Verification Code (Valid 15 Minutes)</div>
        <div style="font-size: 32px; font-weight: 800; letter-spacing: 0.22em; color: #25F4EE; font-family: monospace; margin-top: 6px;">${safeCode}</div>
      </div>
      <p style="margin: 0; color: #8A93A2; font-size: 12px; line-height: 1.5;">
        If you did not request a password reset, you can safely ignore this email. Never share this code with anyone.
      </p>
    </div>
  `;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.resendApiKey.trim()}`,
    },
    body: JSON.stringify({
      from: cleanedFrom,
      to: [params.toEmail.trim()],
      subject: `Your VYBZ NETWORK ${roleLabel} verification code`,
      html,
      text: `VYBZ NETWORK (${roleLabel}) Password Reset Code: ${params.code}. Valid for 15 minutes. Visit ${siteUrl} to finish resetting your password.`,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Email delivery failed (${res.status}): ${errText.slice(0, 180) || 'Unable to send email.'}`);
  }
}

export function createAffWithdrawalRecord(params: {
  userId: string;
  userRole: 'creator' | 'artist';
  stageName: string;
  email: string;
  amountUsd: number;
  method: WithdrawalMethod;
  paymentDetails: WithdrawalPaymentDetails;
  note?: string;
}): AffiliationWithdrawalRecord {
  const bytes = new Uint8Array(3);
  globalThis.crypto.getRandomValues(bytes);
  const code = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

  return {
    id: globalThis.crypto.randomUUID(),
    referenceId: `VYBZ-AFF-${code}`,
    userId: params.userId,
    userRole: params.userRole,
    stageName: params.stageName,
    email: params.email,
    amountUsd: params.amountUsd,
    method: params.method,
    paymentDetails: params.paymentDetails,
    note: params.note || undefined,
    status: 'pending',
    payoutCycleLabel: 'Affiliation Bonus · Anytime ($0 min)',
    createdAt: new Date().toISOString(),
  };
}

export function createChatUnlockRequestRecord(params: {
  requesterId: string;
  requesterRole: 'creator' | 'artist';
  requesterName: string;
  targetUserId: string;
  targetRole: 'creator' | 'artist';
  targetName: string;
  amountUsd: number;
  method: WithdrawalMethod;
  paymentDetails: WithdrawalPaymentDetails;
  transactionRef?: string;
  payerNote?: string;
}): ChatUnlockRequestRecord {
  const bytes = new Uint8Array(3);
  globalThis.crypto.getRandomValues(bytes);
  const code = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

  return {
    id: globalThis.crypto.randomUUID(),
    referenceId: `VYBZ-CHAT-${code}`,
    requesterId: params.requesterId,
    requesterRole: params.requesterRole,
    requesterName: params.requesterName,
    targetUserId: params.targetUserId,
    targetRole: params.targetRole,
    targetName: params.targetName,
    amountUsd: Number(params.amountUsd.toFixed(2)),
    method: params.method,
    paymentDetails: params.paymentDetails,
    transactionRef: params.transactionRef || undefined,
    payerNote: params.payerNote || undefined,
    status: 'pending_admin',
    createdAt: new Date().toISOString(),
  };
}

export function deleteMessageFromCommunity(
  community: CommunityState,
  actorId: string,
  messageId: string,
): { deleted: boolean } {
  const idx = community.messages.findIndex((m) => m.id === messageId && m.senderId === actorId);
  if (idx === -1) return { deleted: false };
  community.messages.splice(idx, 1);
  return { deleted: true };
}

export function clearThreadFromCommunity(
  community: CommunityState,
  actorId: string,
  peerId: string,
): { removedCount: number } {
  const before = community.messages.length;
  community.messages = community.messages.filter(
    (m) =>
      !(
        (m.senderId === actorId && m.recipientId === peerId) ||
        (m.senderId === peerId && m.recipientId === actorId)
      ),
  );
  return { removedCount: before - community.messages.length };
}

