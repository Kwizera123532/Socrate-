export type ReviewStatus = 'pending_review' | 'approved' | 'rejected';
export type PostPublishStatus = 'draft' | 'published' | 'archived';

export interface AdminCredentialRecord {
  hash: string;
  salt: string;
  tokenVersion: number;
  claimedAt: string;
}

export interface MediaAssetRecord {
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
}

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  createdAt: string;
}

export interface HomepageBannerRecord {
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

export interface SecurityAuditLogRecord {
  id: string;
  eventType: string;
  actorRole?: string;
  actorId?: string;
  ipAddress?: string;
  path?: string;
  details?: Record<string, unknown>;
  createdAt: string;
}

export interface CreatorAccountRecord {
  id: string;
  referenceId: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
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
  guardianName?: string;
  guardianContact?: string;
  photoAssetId?: string;
  photoUrl?: string;
  photoFilename?: string;
  paidOutUsd: number;
  manualAdjustmentUsd?: number;
  accountStatus?: 'active' | 'suspended';
  adminDashboardNote?: string;
  createdAt: string;
}

export type PostQualityRating = 'excellent' | 'good' | 'needs_work' | 'poor';

export interface CreatorPostRecord {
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
}

export interface ArtistAccountRecord {
  id: string;
  referenceId: string;
  email: string;
  passwordHash: string;
  passwordSalt: string;
  artistName: string;
  stageName: string;
  country: string;
  phoneOrWhatsapp: string;
  socialLinks: string;
  accountStatus?: 'active' | 'suspended';
  adminDashboardNote?: string;
  createdAt: string;
}

export interface ArtistSubmissionRecord {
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
}

export interface PayoutRecord {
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

export interface WithdrawalRequestRecord {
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

export interface NewsletterSubscriberRecord {
  id: string;
  referenceId: string;
  email: string;
  name?: string;
  source: string;
  status: 'subscribed' | 'replied';
  adminNote?: string;
  createdAt: string;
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
  path: string;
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

export interface AdminSectionPost {
  id: string;
  slug: string;
  section: SectionTarget;
  badge: string;
  title: string;
  description: string;
  body?: string;
  categoryId?: string;
  categoryName?: string;
  tags: string[];
  featuredImageId?: string;
  imageUrl?: string;
  videoAssetId?: string;
  videoUrl?: string;
  linkLabel?: string;
  linkUrl?: string;
  status: PostPublishStatus;
  isActive: boolean;
  isFeatured: boolean;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CollaborationRequestRecord {
  id: string;
  referenceId: string;
  creatorId: string;
  creatorName: string;
  requesterName: string;
  requesterEmail: string;
  requesterOrganization: string;
  country: string;
  collaborationFormat: string;
  campaignBrief: string;
  proposedTimeline: string;
  proposedBudget: string;
  status: ReviewStatus;
  adminNote?: string;
  createdAt: string;
}

export interface IndustryPartnerRecord {
  id: string;
  referenceId: string;
  organizationName: string;
  website: string;
  contactPerson: string;
  email: string;
  country: string;
  organizationType: string;
  proposedCollaboration: string;
  additionalInfo: string;
  status: ReviewStatus;
  adminNote?: string;
  createdAt: string;
}

export interface SponsorshipInquiryRecord {
  id: string;
  referenceId: string;
  companyName: string;
  contactPerson: string;
  email: string;
  country: string;
  programme: string;
  proposedBudget: string;
  message: string;
  status: ReviewStatus;
  adminNote?: string;
  createdAt: string;
}

export interface ContactMessageRecord {
  id: string;
  referenceId: string;
  inquiryType: string;
  fullName: string;
  email: string;
  organizationOrRole: string;
  whatsapp?: string;
  subject: string;
  message: string;
  status: 'received' | 'replied' | 'archived';
  adminNote?: string;
  repliedAt?: string;
  createdAt: string;
}

export type SlideVerificationStatus = 'pending' | 'approved' | 'rejected';

export interface PublicCreatorProfile {
  id: string;
  slug: string;
  name: string;
  primaryRole: string;
  categories: string[];
  isIllustrativeSample: boolean;
  isVerified?: boolean;
  sourceCreatorId?: string;
  mediaAssetId?: string;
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

export type ChatAccessMode = 'free' | 'paid';

export type ChatUnlockStatus = 'pending_admin' | 'approved' | 'declined';

export type PackageTierId = 'free' | 'starter' | 'growth' | 'vip' | 'custom';

export type PackageAccentTone = 'slate' | 'cyan' | 'crimson' | 'gold' | 'violet';

export type PackagePaymentMethod = 'mpesa' | 'wire_transfer' | 'paypal' | 'other';

export interface PackagePaymentMethodConfig {
  id: PackagePaymentMethod;
  enabled: boolean;
  label: string;
  accountTitle?: string;
  accountValue?: string;
  extraInfo?: string;
  instructions?: string;
}

export type PackageChatOverrideMode = 'auto' | 'open' | 'locked';

export type PackageOrderStatus = 'pending_admin' | 'approved' | 'declined';

export interface PackagePlanRecord {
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

export interface PackageOrderRecord {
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

export interface PackagesState {
  schemaVersion?: number;
  plans: PackagePlanRecord[];
  orders: PackageOrderRecord[];
  paymentInstructions: string;
  paymentMethods?: PackagePaymentMethodConfig[];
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
  pendingOrder?: PackageOrderRecord | null;
}

export interface ProfileMetaRecord {
  handle?: string;
  bio?: string;
  photoUrl?: string;
  photoAssetId?: string;
  chatAccessMode?: ChatAccessMode;
  chatFeeUsd?: number;
  chatPayoutMethod?: string;
  chatPayoutDetails?: string;
  slideVerificationStatus?: SlideVerificationStatus;
  isVerified?: boolean;
  verifiedAt?: string;
  verificationNote?: string;
  selectedPackageId?: PackageTierId;
  packageActivatedAt?: string;
  chatOverrideMode?: PackageChatOverrideMode;
  platformFeeOverridePercent?: number;
}

export interface ChatUnlockRequestRecord {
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
  status: ChatUnlockStatus;
  adminNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CommunityFollowRecord {
  followerId: string;
  followingId: string;
  createdAt: string;
}

export interface DirectMessageRecord {
  id: string;
  senderId: string;
  recipientId: string;
  text: string;
  createdAt: string;
  readAt?: string;
}

export interface CommunityState {
  profilesMeta: Record<string, ProfileMetaRecord>;
  follows: CommunityFollowRecord[];
  messages: DirectMessageRecord[];
  chatUnlockRequests?: ChatUnlockRequestRecord[];
  chatPaymentInstructions?: string;
}

export interface ReferralRecord {
  id: string;
  referrerId: string;
  referrerRole: 'creator' | 'artist';
  referredUserId: string;
  referredRole: 'creator' | 'artist';
  referredName: string;
  referredEmail: string;
  referralCode: string;
  createdAt: string;
}

export interface AffiliationWithdrawalRecord {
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

export interface AffiliationState {
  referrals: ReferralRecord[];
  withdrawals: AffiliationWithdrawalRecord[];
}

export interface PasswordResetRecord {
  id: string;
  email: string;
  role: 'creator' | 'artist';
  codeHash: string;
  expiresAt: string;
  attempts: number;
  usedAt?: string;
  createdAt: string;
}

export type SoundCampaignStatus = 'pending_review' | 'active' | 'ended' | 'rejected';

export interface SoundCampaignRecord {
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
  createdAt: string;
  updatedAt?: string;
}

export interface WinnerPostRecord {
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

export interface PostQualityMeta {
  campaignId?: string;
  soundTitle?: string;
  qualityRating?: PostQualityRating;
  qualityFeedback?: string;
  prizeAwardedUsd?: number;
}

export interface SoundHubState {
  campaigns: SoundCampaignRecord[];
  winners: WinnerPostRecord[];
  postMeta: Record<string, PostQualityMeta>;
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

export interface DatabaseSchema {
  adminCredential: AdminCredentialRecord | null;
  siteConfig: SiteContentConfig;
  categories: CategoryRecord[];
  media_assets: MediaAssetRecord[];
  homepage_banners: HomepageBannerRecord[];
  featured_creators: PublicCreatorProfile[];
  section_posts: AdminSectionPost[];
  creator_accounts: CreatorAccountRecord[];
  creator_posts: CreatorPostRecord[];
  artist_accounts: ArtistAccountRecord[];
  artist_submissions: ArtistSubmissionRecord[];
  payouts: PayoutRecord[];
  withdrawal_requests: WithdrawalRequestRecord[];
  collaboration_requests: CollaborationRequestRecord[];
  industry_partners: IndustryPartnerRecord[];
  sponsorship_inquiries: SponsorshipInquiryRecord[];
  contact_messages: ContactMessageRecord[];
  newsletter_subscribers: NewsletterSubscriberRecord[];
  security_audit_logs: SecurityAuditLogRecord[];
}

export const DEFAULT_CATEGORIES: CategoryRecord[] = [
  {
    id: 'cat-announcements',
    name: 'Announcements',
    slug: 'announcements',
    description: 'Official VYBZ NETWORK platform announcements and updates',
    sortOrder: 1,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-releases',
    name: 'Music Releases',
    slug: 'music-releases',
    description: 'Featured artist music releases and rollout campaigns',
    sortOrder: 2,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-spotlights',
    name: 'Creator Spotlights',
    slug: 'creator-spotlights',
    description: 'African creator stories, challenges, and highlights',
    sortOrder: 3,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-opportunities',
    name: 'Opportunities',
    slug: 'opportunities',
    description: 'Paid creator briefs, grants, and open calls',
    sortOrder: 4,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'cat-partnerships',
    name: 'Partnerships & Sponsors',
    slug: 'partnerships-sponsors',
    description: 'Label, brand, and sponsorship programmes',
    sortOrder: 5,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export const DEFAULT_SERVER_SITE_CONFIG: SiteContentConfig = {
  heroEyebrow: 'African Creator Economy & Music Platform',
  heroTitle: 'WE MAKE MUSIC TRAVEL.',
  heroSubtitle:
    'Connecting African music, creators, brands and opportunities. Create your account, submit content links, track live counts, and get paid every 26th of the month.',
  heroImageUrl: '/src/assets/images/hero_african_music_culture_1797023155677.jpg',
  heroPrimaryBtn: 'Creator Account & Dashboard',
  heroSecondaryBtn: 'For Artists',
  heroTertiaryBtn: 'Featured Creators',
  heroBadgeLeft: 'Monthly Creator Payouts · Every 26th',
  heroBadgeRight: '15m–24h Link Review · 24/7 Live',
  cards: [
    {
      id: 'card-creators',
      eyebrow: '01 · Creators',
      title: 'Creator Profile & Live Earnings',
      description:
        'Create your creator account, post campaign links, view your live views and earnings counter, and receive monthly payouts on the 26th of every month.',
      ctaLabel: 'Open Creator Portal',
      path: '/creator-network',
    },
    {
      id: 'card-artists',
      eyebrow: '02 · For Artists',
      title: '15m–24h Link Review & Live Counts',
      description:
        'Submit your music or content link for review. Status stays pending during the 15-minute to 24-hour check, then starts live counting once approved.',
      ctaLabel: 'Open Artist Portal',
      path: '/artists',
    },
    {
      id: 'card-partners',
      eyebrow: '03 · Brands & Sponsors',
      title: 'Industry Partners & Sponsorship',
      description:
        'Collaborate with labels, distributors, brands, and sponsors to fund emerging African creators and coordinated music movement campaigns.',
      ctaLabel: 'Explore Partnerships',
      path: '/sponsorship',
    },
  ],
  featuredSectionEyebrow: 'VYBZ Featured Creators',
  featuredSectionTitle: 'Sample Creator Showcase',
  officialShowcaseEyebrow: 'Official Brand Identity',
  officialShowcaseTitle: 'VYBZ NETWORK — Built for African Music & Creators.',
  officialShowcaseBody:
    'From studio collaboration to global creator campaigns, VYBZ NETWORK connects emerging and established talent with verified opportunities, transparent 15-minute to 24-hour link checks, and scheduled monthly payouts every 26th.',
  officialShowcaseImageUrl: '/assets/aistudio/WhatsApp_Image_2026-12-16_at_02.09.27_985cd71c.jpeg',
  finalCtaTitle: 'Ready to start?',
  finalCtaSubtitle:
    'Create your Creator account to track live earnings, or sign in as an Artist to submit your track link for review.',
  finalCtaPrimaryBtn: 'Create Creator Account',
  finalCtaSecondaryBtn: 'Submit Artist Link',
  footerTagline: 'WE MAKE MUSIC TRAVEL.',
  footerSubtext:
    'African Creator Economy & Music Opportunities Platform. Creator payouts processed monthly on the 26th of every month.',
  sponsorshipHeroImageUrl: '/src/assets/images/sponsorship_next_gen_1797023157195.jpg',
  pages: {
    artists: {
      eyebrow: 'For Artists · Accounts & Live Counts',
      title: 'Submit your music or content link for direct Admin review.',
      subtitle:
        'Create your Artist account, submit your release link, wait 15 minutes to 24 hours for verification, and watch real-time live view counts start immediately after approval.',
    },
    creatorNetwork: {
      eyebrow: 'VYBZ Creator Network',
      title: 'Create your Creator account, post links, and get paid every 26th.',
      subtitle:
        'Join African digital creators turning music campaigns and culture into verified live views, transparent earnings, and scheduled monthly payouts on the 26th of every month.',
    },
    featuredCreators: {
      eyebrow: 'Marketplace',
      title: 'VYBZ FEATURED CREATORS',
      subtitle:
        'Explore creative profiles across dance, music entertainment, inspirational storytelling, and comedy — and submit collaboration requests directly to our team.',
    },
    industryPartners: {
      eyebrow: 'Music Industry Partners',
      title: 'Partner with an organized African creator network.',
      subtitle:
        'VYBZ NETWORK collaborates with music companies, rights holders, and live culture businesses across Africa and the diaspora to connect releases with vetted creators.',
    },
    sponsorship: {
      eyebrow: 'Brand & Institutional Sponsorship',
      title: 'SPONSOR THE NEXT GENERATION',
      subtitle:
        'Structured sponsorship programmes enabling companies, brands, and institutions to invest directly in African creators, emerging music talent, and regional creative ecosystems—backed by written agreements and transparent reporting.',
      imageUrl: '/src/assets/images/sponsorship_next_gen_1797023157195.jpg',
    },
    supportCreators: {
      eyebrow: 'VYBZ Creator Opportunity Fund',
      title: 'SUPPORT AFRICAN CREATORS',
      subtitle:
        'A dedicated community-support initiative designed to expand access, tools, and fair paid opportunities for emerging digital creators across Africa—governed with strict financial transparency.',
    },
    about: {
      eyebrow: 'About VYBZ NETWORK',
      title: 'An African creator and music opportunities network built on trust and access.',
      subtitle:
        'VYBZ NETWORK is designed to bridge the gap between talented African musicians, independent digital creators, music industry companies, and forward-looking sponsors.',
      visionTitle: 'Vision',
      visionBody:
        'A connected African creative economy where music travels across borders naturally and digital creators of every tier earn fairly from culture.',
      missionTitle: 'Mission',
      missionBody:
        'To provide accessible music promotion infrastructure for artists, structured paid opportunities for creators, and accountable collaboration rails for labels, partners, and sponsors.',
    },
    contact: {
      eyebrow: 'Contact VYBZ NETWORK',
      title: 'Direct inquiries for artists, creators, partners, and sponsors.',
      subtitle:
        'Route your message to the appropriate desk below and our team will respond directly via email.',
      contactEmail: 'hello@vybznetwork.com',
    },
  },
};

export const PUBLIC_SAMPLE_CREATOR_PROFILES: PublicCreatorProfile[] = [
  {
    id: 'sample-baby-passion',
    slug: 'baby-passion',
    name: 'Baby Passion',
    primaryRole: 'Dance / Entertainment',
    categories: ['Dance', 'Entertainment'],
    isIllustrativeSample: true,
    imageUrl: '/src/assets/images/creator_sample_dance_1797023155642.jpg',
    portraitTone: 'gold',
    countryLabel: 'Verified upon official onboarding',
    audienceStatsLabel: 'Verified analytics pending profile confirmation',
    languagesLabel: 'Provided upon profile verification',
    previousCampaignsLabel: 'Illustrative profile — no prior VYBZ campaigns claimed',
    portfolioSummary:
      'Sample showcase profile illustrating choreography-led music rollout formats, dance challenge creation, and short-form visual storytelling.',
    availableFormats: [
      'Choreography Challenge Lead',
      'Featured Music Video Appearance',
      'Custom Sound Launch Collaboration',
    ],
    safeguardingNote:
      'Subject to official profile verification, direct talent agreement, and guardian consent compliance where applicable.',
    disclaimer:
      'Illustrative sample profile only. Does not indicate confirmed membership, endorsement, availability, or pricing.',
  },
  {
    id: 'sample-t-afrokid',
    slug: 't-afrokid',
    name: 'T_Afrokid',
    primaryRole: 'Dance / Inspirational Content',
    categories: ['Dance', 'Inspirational Content'],
    isIllustrativeSample: true,
    imageUrl: '/src/assets/images/creator_sample_music_style_1797023156515.jpg',
    portraitTone: 'cobalt',
    countryLabel: 'Verified upon official onboarding',
    audienceStatsLabel: 'Verified analytics pending profile confirmation',
    languagesLabel: 'Provided upon profile verification',
    previousCampaignsLabel: 'Illustrative profile — no prior VYBZ campaigns claimed',
    portfolioSummary:
      'Sample showcase profile illustrating movement storytelling, uplifting community narratives, and artist release integrations.',
    availableFormats: [
      'Inspirational Story Reel',
      'Original Movement Piece',
      'Cross-Border Artist Spotlight',
    ],
    safeguardingNote:
      'All collaborations involving minors require verified parent/guardian written consent and safeguarding review.',
    disclaimer:
      'Illustrative sample profile only. Does not indicate confirmed membership, endorsement, availability, or pricing.',
  },
  {
    id: 'sample-zayra-baby',
    slug: 'zayra-baby',
    name: 'Zayra Baby',
    primaryRole: 'Dance / Entertainment',
    categories: ['Dance', 'Entertainment'],
    isIllustrativeSample: true,
    portraitTone: 'stone',
    countryLabel: 'Verified upon official onboarding',
    audienceStatsLabel: 'Verified analytics pending profile confirmation',
    languagesLabel: 'Provided upon profile verification',
    previousCampaignsLabel: 'Illustrative profile — no prior VYBZ campaigns claimed',
    portfolioSummary:
      'Sample showcase profile illustrating high-energy Afro-fusion dance interpretation, duet formats, and release-week entertainment clips.',
    availableFormats: [
      'Release-Week Dance Integration',
      'Creator Duet & Remix Series',
      'Brand & Artist Visual Feature',
    ],
    safeguardingNote:
      'All youth talent profiles require documented guardian authorization and age-appropriate deliverables before any booking review.',
    disclaimer:
      'Illustrative sample profile only. Does not indicate confirmed membership, endorsement, availability, or pricing.',
  },
  {
    id: 'sample-tenge-tenge',
    slug: 'tenge-tenge',
    name: 'Tenge Tenge',
    primaryRole: 'Comedy / Entertainment',
    categories: ['Comedy', 'Entertainment'],
    isIllustrativeSample: true,
    imageUrl: '/src/assets/images/creator_sample_comedy_1797023157312.jpg',
    portraitTone: 'ember',
    countryLabel: 'Verified upon official onboarding',
    audienceStatsLabel: 'Verified analytics pending profile confirmation',
    languagesLabel: 'Provided upon profile verification',
    previousCampaignsLabel: 'Illustrative profile — no prior VYBZ campaigns claimed',
    portfolioSummary:
      'Sample showcase profile illustrating character-driven comedy skits, cultural commentary, and organic soundtrack integration.',
    availableFormats: [
      'Original Comedy Skit with Track Audio',
      'Character Reaction Integration',
      'Negotiated Campaign Feature',
    ],
    safeguardingNote:
      'Bookings are reviewed manually for creator availability, scope, safeguarding compliance, and individually negotiated rates.',
    disclaimer:
      'Illustrative sample profile only. Does not indicate confirmed membership, endorsement, availability, or pricing.',
  },
];

export function mergeSiteConfig(
  base: SiteContentConfig,
  incoming?: Partial<SiteContentConfig>,
): SiteContentConfig {
  const incPages = (incoming?.pages || {}) as Partial<SitePagesConfig>;
  return {
    ...base,
    ...(incoming || {}),
    cards:
      Array.isArray(incoming?.cards) && incoming.cards.length > 0 ? incoming.cards : base.cards,
    pages: {
      artists: { ...base.pages.artists, ...(incPages.artists || {}) },
      creatorNetwork: { ...base.pages.creatorNetwork, ...(incPages.creatorNetwork || {}) },
      featuredCreators: { ...base.pages.featuredCreators, ...(incPages.featuredCreators || {}) },
      industryPartners: { ...base.pages.industryPartners, ...(incPages.industryPartners || {}) },
      sponsorship: { ...base.pages.sponsorship, ...(incPages.sponsorship || {}) },
      supportCreators: { ...base.pages.supportCreators, ...(incPages.supportCreators || {}) },
      about: { ...base.pages.about, ...(incPages.about || {}) },
      contact: { ...base.pages.contact, ...(incPages.contact || {}) },
    },
  };
}
