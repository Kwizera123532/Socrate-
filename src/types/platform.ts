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
  | '/admin'
  | '/app'
  | `/posts/${string}`;

export type ReviewStatus = 'pending_review' | 'approved' | 'rejected';
export type SlideVerificationStatus = 'pending' | 'approved' | 'rejected';
export type PackageTierId = 'free' | 'starter' | 'growth' | 'vip' | 'custom';
export type PackageAccentTone = 'slate' | 'cyan' | 'crimson' | 'gold' | 'violet';
export type PackagePaymentMethod = 'mpesa' | 'wire_transfer' | 'paypal' | 'other';
export type PackageChatOverrideMode = 'auto' | 'open' | 'locked';
export type PackageOrderStatus = 'pending_admin' | 'approved' | 'declined';

export interface PackagePaymentMethodConfig {
  id: PackagePaymentMethod;
  enabled: boolean;
  label: string;
  accountTitle?: string;
  accountValue?: string;
  extraInfo?: string;
  instructions?: string;
}

export interface PackagePaymentDetails {
  mpesaFullName?: string;
  mpesaPhone?: string;
  mpesaNetwork?: string;
  bankAccountName?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankSwiftCode?: string;
  bankCountry?: string;
  paypalEmail?: string;
  paypalAccountName?: string;
  otherChannel?: string;
  otherSenderName?: string;
  otherSenderContact?: string;
}

export interface PackagePlanItem {
  id: PackageTierId;
  name: string;
  tagline: string;
  badge?: string;
  priceUsd: number;
  priceLabel?: string;
  billingLabel?: string;
  ctaText?: string;
  platformFeePercent: number;
  chatEnabled: boolean;
  accentTone: PackageAccentTone;
  features: string[];
  isPopular?: boolean;
  isCustomQuote?: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface PackageOrderItem {
  id: string;
  referenceId: string;
  userId: string;
  userRole: 'creator' | 'artist';
  userName: string;
  userEmail: string;
  packageId: PackageTierId;
  packageName: string;
  amountUsd: number;
  isCustomAmount?: boolean;
  method: PackagePaymentMethod;
  paymentDetails: PackagePaymentDetails;
  transactionRef?: string;
  payerNote?: string;
  status: PackageOrderStatus;
  adminNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface UserPackageSummary {
  hasSelectedPackage: boolean;
  packageId: PackageTierId | null;
  packageName: string;
  priceUsd: number;
  isPaidPackage: boolean;
  platformFeePercent: number;
  platformFeeOverridePercent?: number | null;
  creatorSharePercent: number;
  chatEnabled: boolean;
  chatOverrideMode: PackageChatOverrideMode;
  activatedAt?: string;
  pendingOrder?: PackageOrderItem | null;
}

export interface PublicCreatorProfile {
  id: string;
  slug: string;
  name: string;
  primaryRole: string;
  categories: string[];
  isIllustrativeSample: boolean;
  isVerified?: boolean;
  sourceCreatorId?: string;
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

export type WithdrawalMethod = 'mpesa' | 'wire_transfer' | 'paypal';
export type WithdrawalStatus = 'pending' | 'approved' | 'completed' | 'declined';

export interface WithdrawalPaymentDetails {
  mpesaFullName?: string;
  mpesaPhone?: string;
  mpesaNetwork?: string;
  bankAccountName?: string;
  bankName?: string;
  bankAccountNumber?: string;
  bankSwiftCode?: string;
  bankCountry?: string;
  paypalEmail?: string;
  paypalAccountName?: string;
}

export interface WithdrawalRequestItem {
  id: string;
  referenceId: string;
  creatorId: string;
  creatorStageName: string;
  creatorEmail: string;
  amountUsd: number;
  method: WithdrawalMethod;
  paymentDetails: WithdrawalPaymentDetails;
  creatorNote?: string;
  status: WithdrawalStatus;
  adminNote?: string;
  transactionRef?: string;
  payoutCycleLabel: string;
  payoutRecorded?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface NewsletterSubscriberItem {
  id: string;
  referenceId: string;
  email: string;
  name?: string;
  source: string;
  status: 'subscribed' | 'replied';
  adminNote?: string;
  createdAt: string;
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
  handle?: string;
  referralCode?: string;
  chatAccessMode?: 'free' | 'paid';
  chatFeeUsd?: number;
  chatPayoutMethod?: string;
  chatPayoutDetails?: string;
  paidOutUsd: number;
  manualAdjustmentUsd: number;
  accountStatus: 'active' | 'suspended';
  adminDashboardNote?: string;
  slideVerificationStatus?: SlideVerificationStatus;
  isVerified?: boolean;
  verifiedAt?: string;
  verificationNote?: string;
  packageSummary?: UserPackageSummary;
  createdAt: string;
}

export type PostQualityRating = 'excellent' | 'good' | 'needs_work' | 'poor';
export type SoundCampaignStatus = 'pending_review' | 'active' | 'ended' | 'rejected';

export interface SoundCampaignItem {
  id: string;
  referenceId: string;
  artistId?: string;
  artistStageName: string;
  artistHandle?: string;
  title: string;
  soundTitle: string;
  soundUrl: string;
  coverImageUrl?: string;
  accentColor: string;
  prizePoolUsd: number;
  endsAt: string;
  soundsCount: number;
  requirements: string;
  inspirationNotes?: string;
  status: SoundCampaignStatus;
  adminNote?: string;
  isFeatured: boolean;
  daysRemaining: number | null;
  submissionsCount: number;
  approvedVideosCount: number;
  createdAt: string;
  updatedAt?: string;
}

export interface WinnerPostItem {
  id: string;
  referenceId: string;
  creatorId?: string;
  creatorName: string;
  handle: string;
  photoUrl?: string;
  isVerified: boolean;
  country: string;
  campaignTitle: string;
  soundTitle: string;
  videoUrl?: string;
  amountWonUsd: number;
  viewsCount: number;
  quote?: string;
  awardedAt: string;
  isPublished: boolean;
  createdAt: string;
}

export interface Top20LeaderboardEntry {
  rank: number;
  displayName: string;
  handle: string;
  photoUrl?: string;
  country: string;
  isVerified: boolean;
  totalEarningsUsd: number;
  totalViews: number;
  approvedVideosCount: number;
  campaignsJoinedCount: number;
  badge: string;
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
  campaignId?: string;
  soundTitle?: string;
  qualityRating?: PostQualityRating;
  qualityFeedback?: string;
  prizeAwardedUsd?: number;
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
    grossBeforeFeeUsd?: number;
    platformFeePercent?: number;
    platformFeeUsd?: number;
    grossEarningsUsd: number;
    manualAdjustmentUsd: number;
    paidOutUsd: number;
    pendingBalanceUsd: number;
    pendingWithdrawalsUsd: number;
    availableToWithdrawUsd: number;
  };
  payoutSchedule: PayoutScheduleInfo;
  payouts: PayoutItem[];
  withdrawals: WithdrawalRequestItem[];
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
  photoUrl?: string;
  bio?: string;
  handle?: string;
  referralCode?: string;
  chatAccessMode?: 'free' | 'paid';
  chatFeeUsd?: number;
  chatPayoutMethod?: string;
  chatPayoutDetails?: string;
  accountStatus: 'active' | 'suspended';
  adminDashboardNote?: string;
  isVerified?: boolean;
  packageSummary?: UserPackageSummary;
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

export type SectionTarget =
  | 'home'
  | 'artists'
  | 'creator-network'
  | 'featured-creators'
  | 'industry-partners'
  | 'sponsorship'
  | 'support-african-creators'
  | 'about'
  | 'contact';

export interface HomePortalCardConfig {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  path: RoutePath;
}

export interface PageCopyConfig {
  eyebrow: string;
  title: string;
  subtitle: string;
  imageUrl?: string;
}

export interface SitePagesConfig {
  artists: PageCopyConfig;
  creatorNetwork: PageCopyConfig;
  featuredCreators: PageCopyConfig;
  industryPartners: PageCopyConfig;
  sponsorship: PageCopyConfig;
  supportCreators: PageCopyConfig;
  about: PageCopyConfig & {
    visionTitle: string;
    visionBody: string;
    missionTitle: string;
    missionBody: string;
  };
  contact: PageCopyConfig & {
    contactEmail: string;
  };
}

export interface SiteContentConfig {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroPrimaryBtn: string;
  heroSecondaryBtn: string;
  heroTertiaryBtn: string;
  heroBadgeLeft: string;
  heroBadgeRight: string;
  cards: HomePortalCardConfig[];
  featuredSectionEyebrow: string;
  featuredSectionTitle: string;
  officialShowcaseEyebrow: string;
  officialShowcaseTitle: string;
  officialShowcaseBody: string;
  officialShowcaseImageUrl: string;
  finalCtaTitle: string;
  finalCtaSubtitle: string;
  finalCtaPrimaryBtn: string;
  finalCtaSecondaryBtn: string;
  footerTagline: string;
  footerSubtext: string;
  sponsorshipHeroImageUrl: string;
  verifiedFeaturedCreatorIds?: string[];
  pages: SitePagesConfig;
}

export type PostPublishStatus = 'draft' | 'published' | 'archived';

export interface MediaAssetItem {
  id: string;
  bucket: string;
  storagePath: string;
  publicUrl: string;
  mediaType: 'image' | 'video';
  mimeType: string;
  sizeBytes: number;
  originalFilename?: string;
  altText?: string;
  uploadedBy?: string;
  createdAt: string;
  usedIn?: string[];
}

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  createdAt: string;
}

export interface HomepageBannerItem {
  id: string;
  bannerKey: string;
  eyebrow?: string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  mediaAssetId?: string;
  imageUrl?: string;
  videoAssetId?: string;
  videoUrl?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt?: string;
}

export interface SecurityAuditLogItem {
  id: string;
  eventType: string;
  actorRole?: string;
  actorId?: string;
  ipAddress?: string;
  path?: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface AdminSectionPost {
  id: string;
  slug?: string;
  section: SectionTarget;
  badge: string;
  title: string;
  description: string;
  body?: string;
  categoryId?: string;
  categoryName?: string;
  tags?: string[];
  featuredImageId?: string;
  imageUrl?: string;
  videoAssetId?: string;
  videoUrl?: string;
  linkLabel?: string;
  linkUrl?: string;
  status?: PostPublishStatus;
  isActive: boolean;
  isFeatured?: boolean;
  publishedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface SiteContentResponse {
  siteConfig: SiteContentConfig;
  sectionPosts: AdminSectionPost[];
  categories?: CategoryItem[];
  homepageBanners?: HomepageBannerItem[];
}

export interface CommunityUserSummary {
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
  chatAccessMode: 'free' | 'paid';
  chatFeeUsd: number;
  chatUnlockStatus?: 'unlocked' | 'payment_required' | 'pending_admin';
  chatEnabled?: boolean;
  packageId?: PackageTierId | null;
  packageName?: string;
  isPaidPackage?: boolean;
  isVerified?: boolean;
  createdAt: string;
}

export interface ChatUnlockRequestItem {
  id: string;
  referenceId: string;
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
  status: 'pending_admin' | 'approved' | 'declined';
  adminNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CommunityUserContentItem {
  id: string;
  title: string;
  platform: string;
  url: string;
  songOrCampaign?: string;
  liveViews: number;
  createdAt: string;
}

export interface CommunityUserDetail {
  user: CommunityUserSummary;
  content: CommunityUserContentItem[];
}

export interface DirectMessageRecord {
  id: string;
  senderId: string;
  recipientId: string;
  text: string;
  createdAt: string;
  readAt?: string;
}

export interface DirectMessageThreadSummary {
  peer: CommunityUserSummary;
  lastMessage: DirectMessageRecord | null;
  unreadCount: number;
}

export interface AffiliationReferralItem {
  id: string;
  referredUserId: string;
  referredRole: 'creator' | 'artist';
  referredName: string;
  referredEmailMasked: string;
  status: 'signed_up' | 'pending_content' | 'qualified';
  approvedContentCount: number;
  totalContentCount: number;
  createdAt: string;
}

export interface AffiliationWithdrawalItem {
  id: string;
  referenceId: string;
  userId: string;
  userRole: 'creator' | 'artist';
  stageName: string;
  email: string;
  amountUsd: number;
  method: WithdrawalMethod;
  paymentDetails: WithdrawalPaymentDetails;
  note?: string;
  status: WithdrawalStatus;
  adminNote?: string;
  transactionRef?: string;
  payoutCycleLabel: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AffiliationDashboardData {
  referralCode: string;
  invitePath: string;
  totalReferred: number;
  qualifiedCount: number;
  milestoneSize: number;
  milestoneBonusUsd: number;
  currentCycleProgress: number;
  remainingForNextBonus: number;
  milestonesEarned: number;
  totalBonusEarnedUsd: number;
  paidOutUsd: number;
  pendingWithdrawalsUsd: number;
  availableBalanceUsd: number;
  minimumWithdrawalUsd: number;
  referrals: AffiliationReferralItem[];
  withdrawals: AffiliationWithdrawalItem[];
}


