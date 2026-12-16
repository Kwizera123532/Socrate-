import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { hashPassword, verifyPassword } from './auth.js';

export type ReviewStatus = 'pending_review' | 'approved' | 'rejected';

export interface AdminCredentialRecord {
  hash: string;
  salt: string;
  claimedAt: string;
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
  photoFilename?: string;
  paidOutUsd: number;
  createdAt: string;
}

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
  payoutDateLabel: string; // e.g., "26 Dec 2026"
  method: string;
  status: 'paid';
  createdAt: string;
}

export type SectionTarget =
  | 'home'
  | 'artists'
  | 'creator-network'
  | 'featured-creators'
  | 'industry-partners'
  | 'sponsorship';

export interface HomePortalCardConfig {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  path: string;
}

export interface SiteContentConfig {
  heroEyebrow: string;
  heroTitle: string;
  heroSubtitle: string;
  heroPrimaryBtn: string;
  heroSecondaryBtn: string;
  heroTertiaryBtn: string;
  heroBadgeLeft: string;
  heroBadgeRight: string;
  cards: HomePortalCardConfig[];
  featuredSectionEyebrow: string;
  featuredSectionTitle: string;
  finalCtaTitle: string;
  finalCtaSubtitle: string;
  finalCtaPrimaryBtn: string;
  finalCtaSecondaryBtn: string;
  footerTagline: string;
  footerSubtext: string;
}

export interface AdminSectionPost {
  id: string;
  section: SectionTarget;
  badge: string;
  title: string;
  description: string;
  linkLabel?: string;
  linkUrl?: string;
  isActive: boolean;
  createdAt: string;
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
  status: 'received';
  createdAt: string;
}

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

interface DatabaseSchema {
  adminCredential: AdminCredentialRecord | null;
  siteConfig: SiteContentConfig;
  section_posts: AdminSectionPost[];
  creator_accounts: CreatorAccountRecord[];
  creator_posts: CreatorPostRecord[];
  artist_accounts: ArtistAccountRecord[];
  artist_submissions: ArtistSubmissionRecord[];
  payouts: PayoutRecord[];
  collaboration_requests: CollaborationRequestRecord[];
  industry_partners: IndustryPartnerRecord[];
  sponsorship_inquiries: SponsorshipInquiryRecord[];
  contact_messages: ContactMessageRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'vybz-network-db.json');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

export const DEFAULT_SERVER_SITE_CONFIG: SiteContentConfig = {
  heroEyebrow: 'African Creator Economy & Music Platform',
  heroTitle: 'WE MAKE MUSIC TRAVEL.',
  heroSubtitle:
    'Connecting African music, creators, brands and opportunities. Create your account, submit content links, track live counts, and get paid every 26th of the month.',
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
  finalCtaTitle: 'Ready to start?',
  finalCtaSubtitle:
    'Create your Creator account to track live earnings, or sign in as an Artist to submit your track link for review.',
  finalCtaPrimaryBtn: 'Create Creator Account',
  finalCtaSecondaryBtn: 'Submit Artist Link',
  footerTagline: 'WE MAKE MUSIC TRAVEL.',
  footerSubtext:
    'African Creator Economy & Music Opportunities Platform. Creator payouts processed monthly on the 26th of every month.',
};

const EMPTY_DB: DatabaseSchema = {
  adminCredential: null,
  siteConfig: DEFAULT_SERVER_SITE_CONFIG,
  section_posts: [],
  creator_accounts: [],
  creator_posts: [],
  artist_accounts: [],
  artist_submissions: [],
  payouts: [],
  collaboration_requests: [],
  industry_partners: [],
  sponsorship_inquiries: [],
  contact_messages: [],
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

function ensureStorage(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(EMPTY_DB, null, 2), 'utf8');
  }
}

function readDb(): DatabaseSchema {
  ensureStorage();
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const mergedConfig: SiteContentConfig = {
      ...DEFAULT_SERVER_SITE_CONFIG,
      ...(parsed.siteConfig || {}),
      cards:
        Array.isArray(parsed.siteConfig?.cards) && parsed.siteConfig.cards.length > 0
          ? parsed.siteConfig.cards
          : DEFAULT_SERVER_SITE_CONFIG.cards,
    };
    return {
      adminCredential: parsed.adminCredential ?? null,
      siteConfig: mergedConfig,
      section_posts: Array.isArray(parsed.section_posts) ? parsed.section_posts : [],
      creator_accounts: Array.isArray(parsed.creator_accounts) ? parsed.creator_accounts : [],
      creator_posts: Array.isArray(parsed.creator_posts) ? parsed.creator_posts : [],
      artist_accounts: Array.isArray(parsed.artist_accounts) ? parsed.artist_accounts : [],
      artist_submissions: Array.isArray(parsed.artist_submissions) ? parsed.artist_submissions : [],
      payouts: Array.isArray(parsed.payouts) ? parsed.payouts : [],
      collaboration_requests: Array.isArray(parsed.collaboration_requests)
        ? parsed.collaboration_requests
        : [],
      industry_partners: Array.isArray(parsed.industry_partners) ? parsed.industry_partners : [],
      sponsorship_inquiries: Array.isArray(parsed.sponsorship_inquiries)
        ? parsed.sponsorship_inquiries
        : [],
      contact_messages: Array.isArray(parsed.contact_messages) ? parsed.contact_messages : [],
    };
  } catch {
    return { ...EMPTY_DB };
  }
}

function writeDb(data: DatabaseSchema): void {
  ensureStorage();
  const tempFile = `${DB_FILE}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tempFile, DB_FILE);
}

function makeRef(prefix: string): string {
  const token = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `VYBZ-${prefix}-${token}`;
}

export function computeLiveViews(item: {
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

export function computePostEarningsUsd(post: CreatorPostRecord): number {
  if (post.status !== 'approved') return 0;
  const views = computeLiveViews(post);
  const fromViews = (views / 1000) * post.earningPer1kViewsUsd;
  return Number((post.bonusEarningsUsd + fromViews).toFixed(2));
}

export function getNext26thPayoutInfo(): {
  nextPayoutDateIso: string;
  nextPayoutLabel: string;
  daysUntilPayout: number;
} {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const day = now.getUTCDate();

  let target = new Date(Date.UTC(year, month, 26));
  if (day > 26) {
    target = new Date(Date.UTC(year, month + 1, 26));
  }
  const msDiff = target.getTime() - Date.UTC(year, month, day);
  const daysUntilPayout = Math.max(0, Math.ceil(msDiff / (1000 * 60 * 60 * 24)));
  const nextPayoutLabel = target.toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return {
    nextPayoutDateIso: target.toISOString().slice(0, 10),
    nextPayoutLabel,
    daysUntilPayout,
  };
}

export function savePhotoUpload(
  base64DataUrl: string | undefined,
  creatorSlugHint: string,
): string | undefined {
  if (!base64DataUrl || typeof base64DataUrl !== 'string') return undefined;
  const match = base64DataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    throw new Error('Invalid profile image format. Upload a JPEG, PNG, or WebP image.');
  }
  const mime = match[1];
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.byteLength > 2 * 1024 * 1024) {
    throw new Error('Profile photo exceeds the 2 MB maximum upload size.');
  }
  ensureStorage();
  const safeHint = creatorSlugHint.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'creator';
  const filename = `${safeHint}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}.${ext}`;
  const resolved = path.resolve(UPLOAD_DIR, filename);
  if (!resolved.startsWith(UPLOAD_DIR + path.sep)) {
    throw new Error('Invalid upload path.');
  }
  fs.writeFileSync(resolved, buffer);
  return filename;
}

// ---------- ADMIN AUTH ----------

export function getAdminSetupStatus(): { configured: boolean; usesEnvSecret: boolean } {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass.length > 0) {
    return { configured: true, usesEnvSecret: true };
  }
  const db = readDb();
  return { configured: Boolean(db.adminCredential), usesEnvSecret: false };
}

export function claimFirstRunAdminPasscode(passcode: string): void {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass.length > 0) {
    throw new Error('Admin passcode is already managed via environment secrets.');
  }
  const db = readDb();
  if (db.adminCredential) {
    throw new Error('Admin password has already been claimed. Please sign in.');
  }
  const { hash, salt } = hashPassword(passcode);
  db.adminCredential = {
    hash,
    salt,
    claimedAt: new Date().toISOString(),
  };
  writeDb(db);
}

export function verifyAdminPasscode(passcode: string): boolean {
  const envPass = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPass.length > 0) {
    const a = Buffer.from(passcode, 'utf8');
    const b = Buffer.from(envPass, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  const db = readDb();
  if (!db.adminCredential) return false;
  return verifyPassword(passcode, db.adminCredential.hash, db.adminCredential.salt);
}

// ---------- CREATOR ACCOUNTS & POSTS ----------

export function sanitizeCreatorProfile(c: CreatorAccountRecord) {
  return {
    id: c.id,
    referenceId: c.referenceId,
    email: c.email,
    fullName: c.fullName,
    stageName: c.stageName,
    country: c.country,
    city: c.city,
    whatsapp: c.whatsapp,
    bio: c.bio,
    platforms: c.platforms,
    profileLinks: c.profileLinks,
    categories: c.categories,
    languages: c.languages,
    payoutMethod: c.payoutMethod,
    payoutDetails: c.payoutDetails,
    ageConfirmed: c.ageConfirmed,
    isMinorWithGuardianConsent: c.isMinorWithGuardianConsent,
    photoUrl: c.photoFilename ? `/api/uploads/${c.photoFilename}` : undefined,
    paidOutUsd: c.paidOutUsd,
    createdAt: c.createdAt,
  };
}

export function registerCreatorAccount(input: {
  email: string;
  password: string;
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
  photoDataUrl?: string;
}) {
  const db = readDb();
  const normalizedEmail = input.email.toLowerCase();
  if (db.creator_accounts.some((c) => c.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An account with this email already exists. Please sign in.');
  }
  const { hash, salt } = hashPassword(input.password);
  const photoFilename = savePhotoUpload(input.photoDataUrl, input.stageName || input.fullName);
  const record: CreatorAccountRecord = {
    id: crypto.randomUUID(),
    referenceId: makeRef('CRT'),
    email: normalizedEmail,
    passwordHash: hash,
    passwordSalt: salt,
    fullName: input.fullName,
    stageName: input.stageName,
    country: input.country,
    city: input.city,
    whatsapp: input.whatsapp,
    bio: input.bio,
    platforms: input.platforms,
    profileLinks: input.profileLinks,
    categories: input.categories,
    languages: input.languages,
    payoutMethod: input.payoutMethod,
    payoutDetails: input.payoutDetails,
    ageConfirmed: input.ageConfirmed,
    isMinorWithGuardianConsent: input.isMinorWithGuardianConsent,
    guardianName: input.guardianName,
    guardianContact: input.guardianContact,
    photoFilename,
    paidOutUsd: 0,
    createdAt: new Date().toISOString(),
  };
  db.creator_accounts.push(record);
  writeDb(db);
  return sanitizeCreatorProfile(record);
}

export function authenticateCreator(email: string, password: string) {
  const db = readDb();
  const account = db.creator_accounts.find(
    (c) => c.email.toLowerCase() === email.toLowerCase(),
  );
  if (!account || !verifyPassword(password, account.passwordHash, account.passwordSalt)) {
    return null;
  }
  return sanitizeCreatorProfile(account);
}

export function updateCreatorProfile(
  creatorId: string,
  updates: {
    stageName?: string;
    city?: string;
    whatsapp?: string;
    bio?: string;
    languages?: string;
    profileLinks?: string;
    payoutMethod?: string;
    payoutDetails?: string;
  },
) {
  const db = readDb();
  const account = db.creator_accounts.find((c) => c.id === creatorId);
  if (!account) return null;
  if (updates.stageName) account.stageName = updates.stageName;
  if (updates.city) account.city = updates.city;
  if (updates.whatsapp) account.whatsapp = updates.whatsapp;
  if (updates.bio !== undefined) account.bio = updates.bio;
  if (updates.languages !== undefined) account.languages = updates.languages;
  if (updates.profileLinks !== undefined) account.profileLinks = updates.profileLinks;
  if (updates.payoutMethod !== undefined) account.payoutMethod = updates.payoutMethod;
  if (updates.payoutDetails !== undefined) account.payoutDetails = updates.payoutDetails;
  writeDb(db);
  return sanitizeCreatorProfile(account);
}

export function createCreatorPost(input: {
  creatorId: string;
  title: string;
  platform: string;
  contentUrl: string;
  songOrCampaign: string;
  notes: string;
}) {
  const db = readDb();
  const account = db.creator_accounts.find((c) => c.id === input.creatorId);
  if (!account) {
    throw new Error('Creator account not found.');
  }
  const post: CreatorPostRecord = {
    id: crypto.randomUUID(),
    referenceId: makeRef('PST'),
    creatorId: account.id,
    creatorStageName: account.stageName,
    title: input.title,
    platform: input.platform,
    contentUrl: input.contentUrl,
    songOrCampaign: input.songOrCampaign,
    notes: input.notes,
    status: 'pending_review',
    baseViews: 0,
    liveRatePerSec: 0,
    earningPer1kViewsUsd: 1.5,
    bonusEarningsUsd: 0,
    createdAt: new Date().toISOString(),
  };
  db.creator_posts.push(post);
  writeDb(db);
  return {
    ...post,
    liveViews: 0,
    earningsUsd: 0,
  };
}

export function getCreatorDashboardData(creatorId: string) {
  const db = readDb();
  const account = db.creator_accounts.find((c) => c.id === creatorId);
  if (!account) return null;

  const posts = db.creator_posts
    .filter((p) => p.creatorId === creatorId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((p) => ({
      ...p,
      liveViews: computeLiveViews(p),
      earningsUsd: computePostEarningsUsd(p),
    }));

  const totalLiveViews = posts.reduce((acc, p) => acc + p.liveViews, 0);
  const grossEarningsUsd = Number(posts.reduce((acc, p) => acc + p.earningsUsd, 0).toFixed(2));
  const pendingBalanceUsd = Number(Math.max(0, grossEarningsUsd - account.paidOutUsd).toFixed(2));
  const payouts = db.payouts
    .filter((pay) => pay.creatorId === creatorId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return {
    profile: sanitizeCreatorProfile(account),
    posts,
    stats: {
      totalPosts: posts.length,
      approvedPosts: posts.filter((p) => p.status === 'approved').length,
      pendingPosts: posts.filter((p) => p.status === 'pending_review').length,
      totalLiveViews,
      grossEarningsUsd,
      paidOutUsd: account.paidOutUsd,
      pendingBalanceUsd,
    },
    payoutSchedule: getNext26thPayoutInfo(),
    payouts,
  };
}

// ---------- ARTIST ACCOUNTS & CONTENT SUBMISSIONS ----------

export function sanitizeArtistProfile(a: ArtistAccountRecord) {
  return {
    id: a.id,
    referenceId: a.referenceId,
    email: a.email,
    artistName: a.artistName,
    stageName: a.stageName,
    country: a.country,
    phoneOrWhatsapp: a.phoneOrWhatsapp,
    socialLinks: a.socialLinks,
    createdAt: a.createdAt,
  };
}

export function registerArtistAccount(input: {
  email: string;
  password: string;
  artistName: string;
  stageName: string;
  country: string;
  phoneOrWhatsapp: string;
  socialLinks: string;
}) {
  const db = readDb();
  const normalizedEmail = input.email.toLowerCase();
  if (db.artist_accounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
    throw new Error('An artist account with this email already exists. Please sign in.');
  }
  const { hash, salt } = hashPassword(input.password);
  const record: ArtistAccountRecord = {
    id: crypto.randomUUID(),
    referenceId: makeRef('ART'),
    email: normalizedEmail,
    passwordHash: hash,
    passwordSalt: salt,
    artistName: input.artistName,
    stageName: input.stageName,
    country: input.country,
    phoneOrWhatsapp: input.phoneOrWhatsapp,
    socialLinks: input.socialLinks,
    createdAt: new Date().toISOString(),
  };
  db.artist_accounts.push(record);
  writeDb(db);
  return sanitizeArtistProfile(record);
}

export function authenticateArtist(email: string, password: string) {
  const db = readDb();
  const account = db.artist_accounts.find(
    (a) => a.email.toLowerCase() === email.toLowerCase(),
  );
  if (!account || !verifyPassword(password, account.passwordHash, account.passwordSalt)) {
    return null;
  }
  return sanitizeArtistProfile(account);
}

export function createArtistSubmission(input: {
  artistId: string;
  songTitle: string;
  contentLink: string;
  platform: string;
  objective: string;
  notes: string;
}) {
  const db = readDb();
  const artist = db.artist_accounts.find((a) => a.id === input.artistId);
  if (!artist) {
    throw new Error('Artist account not found.');
  }
  const submission: ArtistSubmissionRecord = {
    id: crypto.randomUUID(),
    referenceId: makeRef('LNK'),
    artistId: artist.id,
    artistStageName: artist.stageName,
    artistEmail: artist.email,
    songTitle: input.songTitle,
    contentLink: input.contentLink,
    platform: input.platform,
    objective: input.objective,
    notes: input.notes,
    status: 'pending_review',
    baseViews: 0,
    liveRatePerSec: 0,
    createdAt: new Date().toISOString(),
  };
  db.artist_submissions.push(submission);
  writeDb(db);
  return {
    ...submission,
    liveViews: 0,
  };
}

export function getArtistDashboardData(artistId: string) {
  const db = readDb();
  const artist = db.artist_accounts.find((a) => a.id === artistId);
  if (!artist) return null;

  const submissions = db.artist_submissions
    .filter((s) => s.artistId === artistId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((s) => ({
      ...s,
      liveViews: computeLiveViews(s),
    }));

  const totalLiveViews = submissions.reduce((acc, s) => acc + s.liveViews, 0);

  return {
    profile: sanitizeArtistProfile(artist),
    submissions,
    stats: {
      totalSubmissions: submissions.length,
      approvedSubmissions: submissions.filter((s) => s.status === 'approved').length,
      pendingSubmissions: submissions.filter((s) => s.status === 'pending_review').length,
      totalLiveViews,
    },
  };
}

// ---------- ADMIN OPERATIONS ----------

export function getAdminOverviewData() {
  const db = readDb();

  const artistSubmissions = db.artist_submissions
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((s) => ({
      ...s,
      liveViews: computeLiveViews(s),
    }));

  const creatorPosts = db.creator_posts
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((p) => ({
      ...p,
      liveViews: computeLiveViews(p),
      earningsUsd: computePostEarningsUsd(p),
    }));

  const creators = db.creator_accounts
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((c) => {
      const posts = creatorPosts.filter((p) => p.creatorId === c.id);
      const liveViews = posts.reduce((acc, p) => acc + p.liveViews, 0);
      const grossEarningsUsd = Number(posts.reduce((acc, p) => acc + p.earningsUsd, 0).toFixed(2));
      const pendingBalanceUsd = Number(Math.max(0, grossEarningsUsd - c.paidOutUsd).toFixed(2));
      return {
        ...sanitizeCreatorProfile(c),
        postCount: posts.length,
        liveViews,
        grossEarningsUsd,
        pendingBalanceUsd,
      };
    });

  const artists = db.artist_accounts
    .slice()
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .map((a) => {
      const subs = artistSubmissions.filter((s) => s.artistId === a.id);
      const liveViews = subs.reduce((acc, s) => acc + s.liveViews, 0);
      return {
        ...sanitizeArtistProfile(a),
        submissionCount: subs.length,
        liveViews,
      };
    });

  return {
    siteConfig: db.siteConfig,
    sectionPosts: db.section_posts.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    payoutSchedule: getNext26thPayoutInfo(),
    summary: {
      totalCreators: creators.length,
      totalArtists: artists.length,
      pendingArtistLinks: artistSubmissions.filter((s) => s.status === 'pending_review').length,
      approvedArtistLinks: artistSubmissions.filter((s) => s.status === 'approved').length,
      pendingCreatorPosts: creatorPosts.filter((p) => p.status === 'pending_review').length,
      approvedCreatorPosts: creatorPosts.filter((p) => p.status === 'approved').length,
      collaborationRequests: db.collaboration_requests.length,
      partnerInquiries: db.industry_partners.length,
      sponsorInquiries: db.sponsorship_inquiries.length,
      contactMessages: db.contact_messages.length,
    },
    artistSubmissions,
    creatorPosts,
    creators,
    artists,
    payouts: db.payouts.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
    collaborationRequests: db.collaboration_requests.slice().reverse(),
    industryPartners: db.industry_partners.slice().reverse(),
    sponsorshipInquiries: db.sponsorship_inquiries.slice().reverse(),
    contactMessages: db.contact_messages.slice().reverse(),
  };
}

export function getPublicSiteContent() {
  const db = readDb();
  return {
    siteConfig: db.siteConfig,
    sectionPosts: db.section_posts
      .filter((p) => p.isActive)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
  };
}

export function updateSiteContentConfig(updates: Partial<SiteContentConfig>): SiteContentConfig {
  const db = readDb();
  db.siteConfig = {
    ...db.siteConfig,
    ...updates,
    cards: Array.isArray(updates.cards) && updates.cards.length > 0 ? updates.cards : db.siteConfig.cards,
  };
  writeDb(db);
  return db.siteConfig;
}

export function createAdminSectionPost(input: {
  section: SectionTarget;
  badge: string;
  title: string;
  description: string;
  linkLabel?: string;
  linkUrl?: string;
  isActive: boolean;
}): AdminSectionPost {
  const db = readDb();
  const post: AdminSectionPost = {
    id: crypto.randomUUID(),
    section: input.section,
    badge: input.badge,
    title: input.title,
    description: input.description,
    linkLabel: input.linkLabel || undefined,
    linkUrl: input.linkUrl || undefined,
    isActive: input.isActive,
    createdAt: new Date().toISOString(),
  };
  db.section_posts.push(post);
  writeDb(db);
  return post;
}

export function updateAdminSectionPost(
  postId: string,
  updates: Partial<Omit<AdminSectionPost, 'id' | 'createdAt'>>,
): AdminSectionPost | null {
  const db = readDb();
  const target = db.section_posts.find((p) => p.id === postId);
  if (!target) return null;
  if (updates.section) target.section = updates.section;
  if (updates.badge !== undefined) target.badge = updates.badge;
  if (updates.title !== undefined) target.title = updates.title;
  if (updates.description !== undefined) target.description = updates.description;
  if (updates.linkLabel !== undefined) target.linkLabel = updates.linkLabel || undefined;
  if (updates.linkUrl !== undefined) target.linkUrl = updates.linkUrl || undefined;
  if (typeof updates.isActive === 'boolean') target.isActive = updates.isActive;
  writeDb(db);
  return target;
}

export function deleteAdminSectionPost(postId: string): boolean {
  const db = readDb();
  const before = db.section_posts.length;
  db.section_posts = db.section_posts.filter((p) => p.id !== postId);
  if (db.section_posts.length === before) return false;
  writeDb(db);
  return true;
}

export function reviewArtistSubmission(
  submissionId: string,
  decision: {
    status: ReviewStatus;
    adminNote?: string;
    baseViews?: number;
    liveRatePerSec?: number;
    songTitle?: string;
    platform?: string;
    contentLink?: string;
  },
) {
  const db = readDb();
  const target = db.artist_submissions.find((s) => s.id === submissionId);
  if (!target) return null;

  target.status = decision.status;
  if (decision.adminNote !== undefined) target.adminNote = decision.adminNote;
  if (decision.songTitle) target.songTitle = decision.songTitle;
  if (decision.platform) target.platform = decision.platform;
  if (decision.contentLink) target.contentLink = decision.contentLink;

  if (decision.status === 'approved') {
    if (!target.approvedAt) {
      target.approvedAt = new Date().toISOString();
    }
    target.baseViews =
      typeof decision.baseViews === 'number' && decision.baseViews >= 0
        ? decision.baseViews
        : target.baseViews > 0
          ? target.baseViews
          : 1;
    target.liveRatePerSec =
      typeof decision.liveRatePerSec === 'number' && decision.liveRatePerSec >= 0
        ? decision.liveRatePerSec
        : target.liveRatePerSec > 0
          ? target.liveRatePerSec
          : 0.4;
  } else {
    target.approvedAt = undefined;
    target.baseViews = 0;
    target.liveRatePerSec = 0;
  }

  writeDb(db);
  return {
    ...target,
    liveViews: computeLiveViews(target),
  };
}

export function deleteArtistSubmission(submissionId: string): boolean {
  const db = readDb();
  const before = db.artist_submissions.length;
  db.artist_submissions = db.artist_submissions.filter((s) => s.id !== submissionId);
  if (db.artist_submissions.length === before) return false;
  writeDb(db);
  return true;
}

export function reviewCreatorPost(
  postId: string,
  decision: {
    status: ReviewStatus;
    adminNote?: string;
    baseViews?: number;
    liveRatePerSec?: number;
    bonusEarningsUsd?: number;
    earningPer1kViewsUsd?: number;
    title?: string;
    platform?: string;
    contentUrl?: string;
  },
) {
  const db = readDb();
  const target = db.creator_posts.find((p) => p.id === postId);
  if (!target) return null;

  target.status = decision.status;
  if (decision.adminNote !== undefined) target.adminNote = decision.adminNote;
  if (decision.title) target.title = decision.title;
  if (decision.platform) target.platform = decision.platform;
  if (decision.contentUrl) target.contentUrl = decision.contentUrl;

  if (decision.status === 'approved') {
    if (!target.approvedAt) {
      target.approvedAt = new Date().toISOString();
    }
    target.baseViews =
      typeof decision.baseViews === 'number' && decision.baseViews >= 0
        ? decision.baseViews
        : target.baseViews > 0
          ? target.baseViews
          : 1;
    target.liveRatePerSec =
      typeof decision.liveRatePerSec === 'number' && decision.liveRatePerSec >= 0
        ? decision.liveRatePerSec
        : target.liveRatePerSec > 0
          ? target.liveRatePerSec
          : 0.5;
    if (typeof decision.bonusEarningsUsd === 'number' && decision.bonusEarningsUsd >= 0) {
      target.bonusEarningsUsd = decision.bonusEarningsUsd;
    } else if (target.bonusEarningsUsd === 0) {
      target.bonusEarningsUsd = 3.0;
    }
    if (typeof decision.earningPer1kViewsUsd === 'number' && decision.earningPer1kViewsUsd >= 0) {
      target.earningPer1kViewsUsd = decision.earningPer1kViewsUsd;
    }
  } else {
    target.approvedAt = undefined;
    target.baseViews = 0;
    target.liveRatePerSec = 0;
    target.bonusEarningsUsd = 0;
  }

  writeDb(db);
  return {
    ...target,
    liveViews: computeLiveViews(target),
    earningsUsd: computePostEarningsUsd(target),
  };
}

export function deleteCreatorPost(postId: string): boolean {
  const db = readDb();
  const before = db.creator_posts.length;
  db.creator_posts = db.creator_posts.filter((p) => p.id !== postId);
  if (db.creator_posts.length === before) return false;
  writeDb(db);
  return true;
}

export function deleteCreatorAccount(creatorId: string): boolean {
  const db = readDb();
  const before = db.creator_accounts.length;
  db.creator_accounts = db.creator_accounts.filter((c) => c.id !== creatorId);
  if (db.creator_accounts.length === before) return false;
  db.creator_posts = db.creator_posts.filter((p) => p.creatorId !== creatorId);
  writeDb(db);
  return true;
}

export function deleteArtistAccount(artistId: string): boolean {
  const db = readDb();
  const before = db.artist_accounts.length;
  db.artist_accounts = db.artist_accounts.filter((a) => a.id !== artistId);
  if (db.artist_accounts.length === before) return false;
  db.artist_submissions = db.artist_submissions.filter((s) => s.artistId !== artistId);
  writeDb(db);
  return true;
}

export function reviewInquiryRecord(
  kind: 'collaboration' | 'partner' | 'sponsor',
  id: string,
  status: ReviewStatus,
  adminNote?: string,
) {
  const db = readDb();
  const list =
    kind === 'collaboration'
      ? db.collaboration_requests
      : kind === 'partner'
        ? db.industry_partners
        : db.sponsorship_inquiries;
  const target = list.find((item) => item.id === id);
  if (!target) return null;
  target.status = status;
  if (adminNote !== undefined) target.adminNote = adminNote;
  writeDb(db);
  return target;
}

export function recordMonthlyPayoutForCreator(creatorId: string) {
  const db = readDb();
  const creator = db.creator_accounts.find((c) => c.id === creatorId);
  if (!creator) return null;

  const creatorPosts = db.creator_posts.filter((p) => p.creatorId === creatorId);
  const grossEarnings = Number(
    creatorPosts.reduce((acc, p) => acc + computePostEarningsUsd(p), 0).toFixed(2),
  );
  const amountDue = Number(Math.max(0, grossEarnings - creator.paidOutUsd).toFixed(2));
  if (amountDue <= 0) {
    throw new Error('No pending balance due for this creator.');
  }

  const now = new Date();
  const monthYear = now.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  const payout: PayoutRecord = {
    id: crypto.randomUUID(),
    referenceId: makeRef('PAY'),
    creatorId: creator.id,
    creatorStageName: creator.stageName,
    amountUsd: amountDue,
    payoutDateLabel: `26 ${monthYear}`,
    method: `${creator.payoutMethod || 'Mobile Money'}: ${creator.payoutDetails || creator.whatsapp}`,
    status: 'paid',
    createdAt: now.toISOString(),
  };

  creator.paidOutUsd = Number((creator.paidOutUsd + amountDue).toFixed(2));
  db.payouts.push(payout);
  writeDb(db);
  return payout;
}

// ---------- OTHER PUBLIC INQUIRIES ----------

export function createCollaborationRequest(input: {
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
}): { referenceId: string; createdAt: string } {
  const db = readDb();
  const now = new Date().toISOString();
  const referenceId = makeRef('COL');
  db.collaboration_requests.push({
    id: crypto.randomUUID(),
    referenceId,
    ...input,
    status: 'pending_review',
    createdAt: now,
  });
  writeDb(db);
  return { referenceId, createdAt: now };
}

export function createIndustryPartnerInquiry(input: {
  organizationName: string;
  website: string;
  contactPerson: string;
  email: string;
  country: string;
  organizationType: string;
  proposedCollaboration: string;
  additionalInfo: string;
}): { referenceId: string; createdAt: string } {
  const db = readDb();
  const now = new Date().toISOString();
  const referenceId = makeRef('PRT');
  db.industry_partners.push({
    id: crypto.randomUUID(),
    referenceId,
    ...input,
    status: 'pending_review',
    createdAt: now,
  });
  writeDb(db);
  return { referenceId, createdAt: now };
}

export function createSponsorshipInquiry(input: {
  companyName: string;
  contactPerson: string;
  email: string;
  country: string;
  programme: string;
  proposedBudget: string;
  message: string;
}): { referenceId: string; createdAt: string } {
  const db = readDb();
  const now = new Date().toISOString();
  const referenceId = makeRef('SPN');
  db.sponsorship_inquiries.push({
    id: crypto.randomUUID(),
    referenceId,
    ...input,
    status: 'pending_review',
    createdAt: now,
  });
  writeDb(db);
  return { referenceId, createdAt: now };
}

export function createContactMessage(input: {
  inquiryType: string;
  fullName: string;
  email: string;
  organizationOrRole: string;
  whatsapp?: string;
  subject: string;
  message: string;
}): { referenceId: string; createdAt: string } {
  const db = readDb();
  const now = new Date().toISOString();
  const referenceId = makeRef('MSG');
  db.contact_messages.push({
    id: crypto.randomUUID(),
    referenceId,
    ...input,
    status: 'received',
    createdAt: now,
  });
  writeDb(db);
  return { referenceId, createdAt: now };
}
