export type RoutePath =
  | '/'
  | '/artists'
  | '/creator-network'
  | '/featured-creators'
  | '/industry-partners'
  | '/sponsorship'
  | '/support-african-creators'
  | '/about'
  | '/contact'
  | '/admin';

export type ReviewStatus = 'pending_review' | 'approved' | 'rejected';

export interface PublicCreatorProfile {
  id: string;
  slug: string;
  name: string;
  primaryRole: string;
  categories: string[];
  isIllustrativeSample: true;
  imageUrl?: string;
  portraitTone: 'gold' | 'cobalt' | 'ember' | 'stone';
  countryLabel: string;
  audienceStatsLabel: string;
  languagesLabel: string;
  previousCampaignsLabel: string;
  portfolioSummary: string;
  availableFormats: string[];
  safeguardingNote?: string;
  disclaimer: string;
}

export interface CreatorProfile {
  id: string;
  referenceId: string;
  email: string;
  fullName: string;
  stageName: string;
  country: string;
  city: string;
  whatsapp: string;
  bio: string;
  platforms: string[];
  profileLinks: string;
  categories: string[];
  languages: string;
  payoutMethod: string;
  payoutDetails: string;
  ageConfirmed: boolean;
  isMinorWithGuardianConsent: boolean;
  photoUrl?: string;
  paidOutUsd: number;
  createdAt: string;
}

export interface CreatorPostItem {
  id: string;
  referenceId: string;
  creatorId: string;
  creatorStageName: string;
  title: string;
  platform: string;
  contentUrl: string;
  songOrCampaign: string;
  notes: string;
  status: ReviewStatus;
  adminNote?: string;
  baseViews: number;
  liveRatePerSec: number;
  earningPer1kViewsUsd: number;
  bonusEarningsUsd: number;
  approvedAt?: string;
  createdAt: string;
  liveViews: number;
  earningsUsd: number;
}

export interface PayoutScheduleInfo {
  nextPayoutDateIso: string;
  nextPayoutLabel: string;
  daysUntilPayout: number;
}

export interface PayoutItem {
  id: string;
  referenceId: string;
  creatorId: string;
  creatorStageName: string;
  amountUsd: number;
  payoutDateLabel: string;
  method: string;
  status: 'paid';
  createdAt: string;
}

export interface CreatorDashboardData {
  profile: CreatorProfile;
  posts: CreatorPostItem[];
  stats: {
    totalPosts: number;
    approvedPosts: number;
    pendingPosts: number;
    totalLiveViews: number;
    grossEarningsUsd: number;
    paidOutUsd: number;
    pendingBalanceUsd: number;
  };
  payoutSchedule: PayoutScheduleInfo;
  payouts: PayoutItem[];
}

export interface ArtistProfile {
  id: string;
  referenceId: string;
  email: string;
  artistName: string;
  stageName: string;
  country: string;
  phoneOrWhatsapp: string;
  socialLinks: string;
  createdAt: string;
}

export interface ArtistSubmissionItem {
  id: string;
  referenceId: string;
  artistId: string;
  artistStageName: string;
  artistEmail: string;
  songTitle: string;
  contentLink: string;
  platform: string;
  objective: string;
  notes: string;
  status: ReviewStatus;
  adminNote?: string;
  baseViews: number;
  liveRatePerSec: number;
  approvedAt?: string;
  createdAt: string;
  liveViews: number;
}

export interface ArtistDashboardData {
  profile: ArtistProfile;
  submissions: ArtistSubmissionItem[];
  stats: {
    totalSubmissions: number;
    approvedSubmissions: number;
    pendingSubmissions: number;
    totalLiveViews: number;
  };
}

export interface ApiSubmissionSuccess {
  ok: true;
  referenceId: string;
  createdAt: string;
  status: string;
  message: string;
}

export interface TransparencyLedgerData {
  status: string;
  currency: string;
  fundsReceived: number | null;
  intendedUse: string;
  fundsSpent: number | null;
  creatorsBenefiting: number | null;
  opportunitiesDelivered: number | null;
  complianceNotice: string;
}
