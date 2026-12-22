import {
  CommunityState,
  CreatorAccountRecord,
  CreatorPostRecord,
  PostQualityMeta,
  PostQualityRating,
  SoundCampaignRecord,
  SoundCampaignStatus,
  SoundHubState,
  Top20LeaderboardEntry,
  WinnerPostRecord,
} from './dbTypes.js';

export const SETTING_KEY_SOUND_HUB = 'vybz_sound_hub_state';

export const EMPTY_SOUND_HUB_STATE: SoundHubState = {
  campaigns: [],
  winners: [],
  postMeta: {},
};

const VALID_CAMPAIGN_STATUSES = new Set<SoundCampaignStatus>([
  'pending_review',
  'active',
  'ended',
  'rejected',
]);

const VALID_QUALITY_RATINGS = new Set<PostQualityRating>([
  'excellent',
  'good',
  'needs_work',
  'poor',
]);

export function normalizeSoundHubState(raw: unknown): SoundHubState {
  if (!raw || typeof raw !== 'object') {
    return { campaigns: [], winners: [], postMeta: {} };
  }
  const obj = raw as Partial<SoundHubState>;
  const campaigns: SoundCampaignRecord[] = Array.isArray(obj.campaigns)
    ? obj.campaigns
        .filter((c): c is SoundCampaignRecord => Boolean(c && typeof c === 'object' && typeof c.id === 'string'))
        .map((c) => ({
          ...c,
          status: VALID_CAMPAIGN_STATUSES.has(c.status) ? c.status : 'pending_review',
          prizePoolUsd: Number.isFinite(Number(c.prizePoolUsd)) ? Math.max(0, Number(c.prizePoolUsd)) : 0,
          soundsCount:
            Number.isFinite(Number(c.soundsCount)) && Number(c.soundsCount) >= 1
              ? Math.floor(Number(c.soundsCount))
              : 1,
          isFeatured: Boolean(c.isFeatured),
          accentColor: typeof c.accentColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(c.accentColor)
            ? c.accentColor
            : '#2c221d',
        }))
    : [];

  const winners: WinnerPostRecord[] = Array.isArray(obj.winners)
    ? obj.winners
        .filter((w): w is WinnerPostRecord => Boolean(w && typeof w === 'object' && typeof w.id === 'string'))
        .map((w) => ({
          ...w,
          amountWonUsd: Number.isFinite(Number(w.amountWonUsd)) ? Math.max(0, Number(w.amountWonUsd)) : 0,
          viewsCount: Number.isFinite(Number(w.viewsCount)) ? Math.max(0, Math.floor(Number(w.viewsCount))) : 0,
          isVerified: Boolean(w.isVerified),
          isPublished: w.isPublished !== false,
        }))
    : [];

  const postMeta: Record<string, PostQualityMeta> = {};
  if (obj.postMeta && typeof obj.postMeta === 'object') {
    for (const [postId, meta] of Object.entries(obj.postMeta)) {
      if (!meta || typeof meta !== 'object') continue;
      const m = meta as PostQualityMeta;
      postMeta[postId] = {
        campaignId: typeof m.campaignId === 'string' ? m.campaignId : undefined,
        soundTitle: typeof m.soundTitle === 'string' ? m.soundTitle : undefined,
        qualityRating: m.qualityRating && VALID_QUALITY_RATINGS.has(m.qualityRating)
          ? m.qualityRating
          : undefined,
        qualityFeedback: typeof m.qualityFeedback === 'string' ? m.qualityFeedback : undefined,
        prizeAwardedUsd:
          typeof m.prizeAwardedUsd === 'number' && Number.isFinite(m.prizeAwardedUsd) && m.prizeAwardedUsd >= 0
            ? Number(m.prizeAwardedUsd.toFixed(2))
            : undefined,
      };
    }
  }

  return { campaigns, winners, postMeta };
}

export function computeDaysRemaining(endsAt?: string): number | null {
  if (!endsAt) return null;
  const targetMs = Date.parse(endsAt);
  if (!Number.isFinite(targetMs)) return null;
  const diffMs = targetMs - Date.now();
  if (diffMs <= 0) return 0;
  return Math.max(1, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
}

export function isTikTokUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    const host = parsed.hostname.toLowerCase();
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      (host === 'tiktok.com' ||
        host.endsWith('.tiktok.com') ||
        host === 'vm.tiktok.com' ||
        host === 'vt.tiktok.com')
    );
  } catch {
    return false;
  }
}

export function enrichCreatorPostWithSoundMeta<T extends CreatorPostRecord>(
  post: T,
  soundHub: SoundHubState,
): T & PostQualityMeta {
  const meta = soundHub.postMeta[post.id] || {};
  return {
    ...post,
    campaignId: meta.campaignId ?? post.campaignId,
    soundTitle: meta.soundTitle ?? post.soundTitle,
    qualityRating: meta.qualityRating ?? post.qualityRating,
    qualityFeedback: meta.qualityFeedback ?? post.qualityFeedback,
    prizeAwardedUsd: meta.prizeAwardedUsd ?? post.prizeAwardedUsd,
  };
}

export function computePostLiveMetrics(post: CreatorPostRecord, nowMs = Date.now()) {
  if (post.status !== 'approved') {
    return { liveViews: 0, earningsUsd: 0 };
  }
  const approvedMs = post.approvedAt ? Date.parse(post.approvedAt) : nowMs;
  const elapsedSec = Math.max(0, Math.floor((nowMs - approvedMs) / 1000));
  const liveViews = Math.max(0, Math.floor(post.baseViews + elapsedSec * post.liveRatePerSec));
  const earningsUsd = Number(
    Math.max(0, post.bonusEarningsUsd + (liveViews / 1000) * post.earningPer1kViewsUsd).toFixed(2),
  );
  return { liveViews, earningsUsd };
}

export function buildCampaignSubmissionCounts(
  creatorPosts: CreatorPostRecord[],
  soundHub: SoundHubState,
): Record<string, { total: number; approved: number }> {
  const counts: Record<string, { total: number; approved: number }> = {};
  for (const post of creatorPosts) {
    const campaignId = soundHub.postMeta[post.id]?.campaignId || post.campaignId;
    if (!campaignId) continue;
    if (!counts[campaignId]) counts[campaignId] = { total: 0, approved: 0 };
    counts[campaignId].total += 1;
    if (post.status === 'approved') {
      counts[campaignId].approved += 1;
    }
  }
  return counts;
}

export function buildPublicSoundCampaigns(
  soundHub: SoundHubState,
  creatorPosts: CreatorPostRecord[],
  options?: { includeAllStatuses?: boolean; artistId?: string },
) {
  const counts = buildCampaignSubmissionCounts(creatorPosts, soundHub);
  return soundHub.campaigns
    .filter((c) => {
      if (options?.artistId) return c.artistId === options.artistId;
      if (options?.includeAllStatuses) return true;
      return c.status === 'active' || c.status === 'ended';
    })
    .map((c) => {
      const daysRemaining = computeDaysRemaining(c.endsAt);
      const effectiveStatus: SoundCampaignStatus =
        c.status === 'active' && daysRemaining === 0 ? 'ended' : c.status;
      return {
        ...c,
        status: effectiveStatus,
        daysRemaining,
        submissionsCount: counts[c.id]?.total ?? 0,
        approvedVideosCount: counts[c.id]?.approved ?? 0,
      };
    })
    .sort((a, b) => {
      if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
      if (a.status === 'active' && b.status !== 'active') return -1;
      if (b.status === 'active' && a.status !== 'active') return 1;
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
}

export function buildTop20Leaderboard(
  creatorAccounts: CreatorAccountRecord[],
  creatorPosts: CreatorPostRecord[],
  community: CommunityState,
  soundHub: SoundHubState,
): Top20LeaderboardEntry[] {
  const nowMs = Date.now();
  const activeCreators = creatorAccounts.filter((c) => c.accountStatus !== 'suspended');

  const ranked = activeCreators.map((creator) => {
    const meta = community.profilesMeta[creator.id] || {};
    const posts = creatorPosts.filter((p) => p.creatorId === creator.id);
    const approvedPosts = posts.filter((p) => p.status === 'approved');

    let totalViews = 0;
    let postEarningsUsd = 0;
    let prizeAwardsUsd = 0;
    const campaignIds = new Set<string>();

    for (const post of approvedPosts) {
      const metrics = computePostLiveMetrics(post, nowMs);
      totalViews += metrics.liveViews;
      postEarningsUsd += metrics.earningsUsd;
      const pMeta = soundHub.postMeta[post.id];
      if (pMeta?.prizeAwardedUsd) {
        prizeAwardsUsd += pMeta.prizeAwardedUsd;
      }
      if (pMeta?.campaignId || post.campaignId) {
        campaignIds.add((pMeta?.campaignId || post.campaignId)!);
      }
    }

    // Also include published winner awards matching creatorId
    const winnerTotal = soundHub.winners
      .filter((w) => w.isPublished && w.creatorId === creator.id)
      .reduce((acc, w) => acc + (w.amountWonUsd || 0), 0);

    const manualAdj = Number(creator.manualAdjustmentUsd || 0);
    const totalEarningsUsd = Number(
      Math.max(0, postEarningsUsd + manualAdj + Math.max(prizeAwardsUsd, winnerTotal)).toFixed(2),
    );

    const rawHandle = (meta.handle || creator.stageName || 'creator')
      .toLowerCase()
      .replace(/[^a-z0-9._]/g, '');
    const handle = rawHandle ? `@${rawHandle}` : '@creator';

    return {
      // Strictly privacy-safe public display fields ONLY (NO email, phone, WhatsApp, or payout info)
      id: creator.id,
      displayName: creator.stageName || creator.fullName || 'Creator',
      handle,
      photoUrl: meta.photoUrl || creator.photoUrl,
      country: creator.country || 'Pan-Africa',
      isVerified: Boolean(meta.isVerified || meta.slideVerificationStatus === 'approved'),
      totalEarningsUsd,
      totalViews,
      approvedVideosCount: approvedPosts.length,
      campaignsJoinedCount: campaignIds.size,
      paidOutUsd: Number((creator.paidOutUsd || 0).toFixed(2)),
    };
  });

  ranked.sort((a, b) => {
    if (b.totalEarningsUsd !== a.totalEarningsUsd) return b.totalEarningsUsd - a.totalEarningsUsd;
    if (b.totalViews !== a.totalViews) return b.totalViews - a.totalViews;
    return b.approvedVideosCount - a.approvedVideosCount;
  });

  return ranked.slice(0, 20).map((entry, idx) => ({
    rank: idx + 1,
    displayName: entry.displayName,
    handle: entry.handle,
    photoUrl: entry.photoUrl,
    country: entry.country,
    isVerified: entry.isVerified,
    totalEarningsUsd: entry.totalEarningsUsd,
    totalViews: entry.totalViews,
    approvedVideosCount: entry.approvedVideosCount,
    campaignsJoinedCount: entry.campaignsJoinedCount,
    badge:
      idx === 0
        ? 'Champion #1'
        : idx === 1
          ? 'Top #2'
          : idx === 2
            ? 'Top #3'
            : idx < 10
              ? 'Top 10'
              : 'Top 20',
  }));
}

export function buildPublicWinnersList(soundHub: SoundHubState, includeUnpublished = false) {
  return soundHub.winners
    .filter((w) => (includeUnpublished ? true : w.isPublished))
    .sort((a, b) => Date.parse(b.awardedAt || b.createdAt) - Date.parse(a.awardedAt || a.createdAt));
}
