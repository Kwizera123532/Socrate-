import { askDobeAssistant } from './server/dobeAi';

interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run(): Promise<{ success: boolean }>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
}

interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

interface FetcherLike {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS: FetcherLike;
  DB?: D1DatabaseLike;
  KV?: KVNamespaceLike;
  ADMIN_PASSCODE?: string;
  SESSION_SECRET?: string;
  GEMINI_API_KEY?: string;
}

type SectionTarget =
  | 'home'
  | 'artists'
  | 'creator-network'
  | 'featured-creators'
  | 'industry-partners'
  | 'sponsorship'
  | 'support-african-creators'
  | 'about'
  | 'contact';

interface HomePortalCardConfig {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  path: string;
}

interface PageCopyConfig {
  eyebrow: string;
  title: string;
  subtitle: string;
  imageUrl?: string;
}

interface SitePagesConfig {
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

interface SiteContentConfig {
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
  pages: SitePagesConfig;
}

interface AdminSectionPost {
  id: string;
  section: SectionTarget;
  badge: string;
  title: string;
  description: string;
  imageUrl?: string;
  linkLabel?: string;
  linkUrl?: string;
  isActive: boolean;
  createdAt: string;
}

type ReviewStatus = 'pending_review' | 'approved' | 'rejected';
type SessionRole = 'creator' | 'artist' | 'admin';

interface SessionPayload {
  sub: string;
  role: SessionRole;
  email: string;
  name: string;
  exp: number;
}

interface CreatorAccountRecord {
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
  photoId?: string;
  paidOutUsd: number;
  manualAdjustmentUsd?: number;
  accountStatus?: 'active' | 'suspended';
  adminDashboardNote?: string;
  createdAt: string;
}

interface CreatorPostRecord {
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

interface ArtistAccountRecord {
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

interface ArtistSubmissionRecord {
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

interface PayoutRecord {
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

type WithdrawalMethod = 'mpesa' | 'wire_transfer' | 'paypal';
type WithdrawalStatus = 'pending' | 'approved' | 'completed' | 'declined';

interface WithdrawalPaymentDetails {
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

interface WithdrawalRequestRecord {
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

interface NewsletterSubscriberRecord {
  id: string;
  referenceId: string;
  email: string;
  name?: string;
  source: string;
  status: 'subscribed' | 'replied';
  adminNote?: string;
  createdAt: string;
}

interface PublicCreatorProfileRecord {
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
  adminCredential: { hash: string; salt: string; claimedAt: string } | null;
  siteConfig: SiteContentConfig;
  featured_creators: PublicCreatorProfileRecord[];
  section_posts: AdminSectionPost[];
  creator_accounts: CreatorAccountRecord[];
  creator_posts: CreatorPostRecord[];
  artist_accounts: ArtistAccountRecord[];
  artist_submissions: ArtistSubmissionRecord[];
  payouts: PayoutRecord[];
  withdrawal_requests: WithdrawalRequestRecord[];
  photos: Record<string, { mime: string; base64: string }>;
  collaboration_requests: Array<{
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
  }>;
  industry_partners: Array<{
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
  }>;
  sponsorship_inquiries: Array<{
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
  }>;
  contact_messages: Array<{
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
  }>;
  newsletter_subscribers: NewsletterSubscriberRecord[];
}

const PUBLIC_SAMPLE_CREATOR_PROFILES = [
  {
    id: 'sample-baby-passion',
    slug: 'baby-passion',
    name: 'Baby Passion',
    primaryRole: 'Dance / Entertainment',
    categories: ['Dance', 'Entertainment'],
    isIllustrativeSample: true as const,
    imageUrl: '/src/assets/images/creator_sample_dance_1797023155642.jpg',
    portraitTone: 'gold' as const,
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
    isIllustrativeSample: true as const,
    imageUrl: '/src/assets/images/creator_sample_music_style_1797023156515.jpg',
    portraitTone: 'cobalt' as const,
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
    isIllustrativeSample: true as const,
    portraitTone: 'stone' as const,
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
    isIllustrativeSample: true as const,
    imageUrl: '/src/assets/images/creator_sample_comedy_1797023157312.jpg',
    portraitTone: 'ember' as const,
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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
let ephemeralFallbackSecret: string | null = null;

function getSessionSecret(env: Env): string {
  const configured = (env.SESSION_SECRET || '').trim();
  if (configured) return configured;
  if (!ephemeralFallbackSecret) {
    ephemeralFallbackSecret = crypto.randomUUID() + crypto.randomUUID();
  }
  return ephemeralFallbackSecret;
}

const DEFAULT_SITE_CONFIG: SiteContentConfig = {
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

function mergeSiteConfig(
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

function createEmptyDb(): DatabaseSchema {
  return {
    adminCredential: null,
    siteConfig: DEFAULT_SITE_CONFIG,
    featured_creators: PUBLIC_SAMPLE_CREATOR_PROFILES.map((p) => ({ ...p })),
    section_posts: [],
    creator_accounts: [],
    creator_posts: [],
    artist_accounts: [],
    artist_submissions: [],
    payouts: [],
    withdrawal_requests: [],
    photos: {},
    collaboration_requests: [],
    industry_partners: [],
    sponsorship_inquiries: [],
    contact_messages: [],
    newsletter_subscribers: [],
  };
}

function hydrateDb(parsed: Partial<DatabaseSchema>): DatabaseSchema {
  const base = createEmptyDb();
  return {
    ...base,
    ...parsed,
    siteConfig: mergeSiteConfig(DEFAULT_SITE_CONFIG, parsed.siteConfig),
    featured_creators:
      Array.isArray(parsed.featured_creators) && parsed.featured_creators.length > 0
        ? parsed.featured_creators
        : base.featured_creators,
    section_posts: Array.isArray(parsed.section_posts) ? parsed.section_posts : [],
    withdrawal_requests: Array.isArray(parsed.withdrawal_requests) ? parsed.withdrawal_requests : [],
    newsletter_subscribers: Array.isArray(parsed.newsletter_subscribers)
      ? parsed.newsletter_subscribers
      : [],
  };
}

let inMemoryFallbackDb: DatabaseSchema = createEmptyDb();
let d1Initialized = false;

async function readStore(env: Env): Promise<DatabaseSchema> {
  if (env.DB) {
    if (!d1Initialized) {
      await env.DB.prepare(
        'CREATE TABLE IF NOT EXISTS vybz_state (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
      ).run();
      d1Initialized = true;
    }
    const row = await env.DB.prepare('SELECT value FROM vybz_state WHERE key = ?')
      .bind('main')
      .first<{ value: string }>();
    if (!row?.value) return createEmptyDb();
    try {
      return hydrateDb(JSON.parse(row.value) as Partial<DatabaseSchema>);
    } catch {
      return createEmptyDb();
    }
  }

  if (env.KV) {
    const raw = await env.KV.get('vybz_state_main');
    if (!raw) return createEmptyDb();
    try {
      return hydrateDb(JSON.parse(raw) as Partial<DatabaseSchema>);
    } catch {
      return createEmptyDb();
    }
  }

  return inMemoryFallbackDb;
}

async function writeStore(env: Env, db: DatabaseSchema): Promise<void> {
  const serialized = JSON.stringify(db);
  if (env.DB) {
    if (!d1Initialized) {
      await env.DB.prepare(
        'CREATE TABLE IF NOT EXISTS vybz_state (key TEXT PRIMARY KEY, value TEXT NOT NULL)',
      ).run();
      d1Initialized = true;
    }
    await env.DB.prepare(
      'INSERT INTO vybz_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    )
      .bind('main', serialized)
      .run();
    return;
  }

  if (env.KV) {
    await env.KV.put('vybz_state_main', serialized);
    return;
  }

  inMemoryFallbackDb = db;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array<ArrayBuffer> {
  const arr = new Uint8Array(new ArrayBuffer(Math.floor(hex.length / 2)));
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array<ArrayBuffer> {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function hashPassword(password: string): Promise<{ hash: string; salt: string }> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return { hash: toHex(new Uint8Array(bits)), salt: toHex(saltBytes) };
}

async function verifyPassword(
  password: string,
  storedHash: string,
  storedSalt: string,
): Promise<boolean> {
  if (!password || !storedHash || !storedSalt) return false;
  const saltBytes = fromHex(storedSalt);
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256,
  );
  return constantTimeEqual(toHex(new Uint8Array(bits)), storedHash);
}

async function signSessionToken(
  payload: Omit<SessionPayload, 'exp'>,
  env: Env,
): Promise<string> {
  const secret = getSessionSecret(env);
  const fullPayload: SessionPayload = { ...payload, exp: Date.now() + 1000 * 60 * 60 * 24 };
  const encoded = toBase64Url(new TextEncoder().encode(JSON.stringify(fullPayload)));
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded));
  return `${encoded}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifySessionToken(token: string, env: Env): Promise<SessionPayload | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const secret = getSessionSecret(env);
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const expectedSig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encoded));
  const expectedStr = toBase64Url(new Uint8Array(expectedSig));
  if (!constantTimeEqual(sig, expectedStr)) return null;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(encoded))) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function authenticateRequest(
  request: Request,
  env: Env,
  allowedRoles: SessionRole[],
): Promise<SessionPayload | Response> {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) {
    return json({ error: 'Authentication required.' }, 401);
  }
  const payload = await verifySessionToken(auth.slice(7).trim(), env);
  if (!payload) {
    return json({ error: 'Invalid or expired session token.' }, 401);
  }
  if (!allowedRoles.includes(payload.role)) {
    return json({ error: 'Insufficient permissions for this action.' }, 403);
  }
  return payload;
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

function cleanStr(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function cleanStrArray(val: unknown, maxItems = 15, maxLen = 80): string[] {
  if (!Array.isArray(val)) return [];
  return val.map((item) => cleanStr(item, maxLen)).filter(Boolean).slice(0, maxItems);
}

function isValidHttpUrl(val: string): boolean {
  if (!val) return false;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidImageUrl(val: string): boolean {
  if (!val) return true;
  if (val.startsWith('/api/uploads/') || val.startsWith('/assets/') || val.startsWith('/src/assets/')) {
    return true;
  }
  return isValidHttpUrl(val);
}

function makeRef(prefix: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(3));
  return `VYBZ-${prefix}-${toHex(bytes).toUpperCase()}`;
}

function computeLiveViews(item: {
  status: ReviewStatus;
  baseViews: number;
  liveRatePerSec: number;
  approvedAt?: string;
}): number {
  if (item.status !== 'approved' || !item.approvedAt) return 0;
  const elapsedSec = Math.max(0, (Date.now() - Date.parse(item.approvedAt)) / 1000);
  return Math.max(0, Math.floor(item.baseViews + elapsedSec * item.liveRatePerSec));
}

function computePostEarningsUsd(post: CreatorPostRecord): number {
  if (post.status !== 'approved') return 0;
  const views = computeLiveViews(post);
  return Number((post.bonusEarningsUsd + (views / 1000) * post.earningPer1kViewsUsd).toFixed(2));
}

function getNext26thPayoutInfo() {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const day = now.getUTCDate();
  let target = new Date(Date.UTC(year, month, 26));
  if (day > 26) target = new Date(Date.UTC(year, month + 1, 26));
  const msDiff = target.getTime() - Date.UTC(year, month, day);
  return {
    nextPayoutDateIso: target.toISOString().slice(0, 10),
    nextPayoutLabel: target.toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }),
    daysUntilPayout: Math.max(0, Math.ceil(msDiff / (1000 * 60 * 60 * 24))),
  };
}

function sanitizeCreatorProfile(c: CreatorAccountRecord) {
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
    photoUrl: c.photoId ? `/api/uploads/${c.photoId}` : undefined,
    paidOutUsd: c.paidOutUsd,
    manualAdjustmentUsd: Number((c.manualAdjustmentUsd || 0).toFixed(2)),
    accountStatus: c.accountStatus || 'active',
    adminDashboardNote: c.adminDashboardNote,
    createdAt: c.createdAt,
  };
}

function computeCreatorBalances(
  account: CreatorAccountRecord,
  posts: CreatorPostRecord[],
  withdrawals: WithdrawalRequestRecord[],
) {
  const postEarningsUsd = posts.reduce((acc, p) => acc + computePostEarningsUsd(p), 0);
  const manualAdjustmentUsd = Number((account.manualAdjustmentUsd || 0).toFixed(2));
  const grossEarningsUsd = Number(Math.max(0, postEarningsUsd + manualAdjustmentUsd).toFixed(2));
  const pendingBalanceUsd = Number(Math.max(0, grossEarningsUsd - account.paidOutUsd).toFixed(2));
  const pendingWithdrawalsUsd = Number(
    withdrawals
      .filter((w) => w.creatorId === account.id && (w.status === 'pending' || w.status === 'approved'))
      .reduce((acc, w) => acc + w.amountUsd, 0)
      .toFixed(2),
  );
  const availableToWithdrawUsd = Number(
    Math.max(0, pendingBalanceUsd - pendingWithdrawalsUsd).toFixed(2),
  );
  return {
    manualAdjustmentUsd,
    grossEarningsUsd,
    pendingBalanceUsd,
    pendingWithdrawalsUsd,
    availableToWithdrawUsd,
  };
}

function formatWithdrawalMethodSummary(w: WithdrawalRequestRecord): string {
  const d = w.paymentDetails || {};
  if (w.method === 'mpesa') {
    return `M-Pesa (${d.mpesaNetwork || 'Mobile Money'}): ${d.mpesaPhone || ''} — ${d.mpesaFullName || ''}`;
  }
  if (w.method === 'wire_transfer') {
    return `Wire Transfer (${d.bankName || ''}): ${d.bankAccountNumber || ''} · SWIFT ${d.bankSwiftCode || ''}`;
  }
  return `PayPal: ${d.paypalEmail || ''} (${d.paypalAccountName || ''})`;
}

function sanitizeArtistProfile(a: ArtistAccountRecord) {
  return {
    id: a.id,
    referenceId: a.referenceId,
    email: a.email,
    artistName: a.artistName,
    stageName: a.stageName,
    country: a.country,
    phoneOrWhatsapp: a.phoneOrWhatsapp,
    socialLinks: a.socialLinks,
    accountStatus: a.accountStatus || 'active',
    adminDashboardNote: a.adminDashboardNote,
    createdAt: a.createdAt,
  };
}

async function readJsonBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const parsed = await request.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;
    const method = request.method.toUpperCase();

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    if (method === 'GET' && pathname === '/api/health') {
      return json({
        ok: true,
        service: 'vybz-network-worker',
        storage: env.DB ? 'd1' : env.KV ? 'kv' : 'memory_ephemeral',
      });
    }

    if (method === 'GET' && pathname.startsWith('/api/uploads/')) {
      const photoId = pathname.slice('/api/uploads/'.length);
      if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(photoId)) {
        return json({ error: 'Invalid photo identifier.' }, 400);
      }
      const db = await readStore(env);
      const item = db.photos[photoId];
      if (!item) return json({ error: 'Photo not found.' }, 404);
      const binary = atob(item.base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return new Response(bytes, {
        headers: {
          'Content-Type': item.mime,
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }

    if (method === 'GET' && pathname === '/api/creators/public') {
      const q = cleanStr(url.searchParams.get('q'), 100).toLowerCase();
      const category = cleanStr(url.searchParams.get('category'), 60).toLowerCase();
      const db = await readStore(env);
      const profiles = db.featured_creators.filter((profile) => {
        const matchesCat =
          !category ||
          category === 'all' ||
          profile.categories.some((c) => c.toLowerCase() === category);
        const matchesQ =
          !q ||
          profile.name.toLowerCase().includes(q) ||
          profile.primaryRole.toLowerCase().includes(q) ||
          profile.portfolioSummary.toLowerCase().includes(q) ||
          profile.categories.some((c) => c.toLowerCase().includes(q));
        return matchesCat && matchesQ;
      });
      return json({
        profiles,
        notice:
          'Illustrative sample profiles only. No confirmed membership, follower statistics, availability, or pricing are claimed.',
      });
    }

    if (method === 'GET' && pathname === '/api/transparency-ledger') {
      return json({
        status: 'pre_launch_governance',
        currency: 'USD',
        fundsReceived: null,
        intendedUse: 'Creator campaign stipends, micro-grants, connectivity, and free workshops',
        fundsSpent: null,
        creatorsBenefiting: null,
        opportunitiesDelivered: null,
        complianceNotice:
          'Donation processing is intentionally inactive pending formal legal structure, financial controls, and fundraising compliance.',
      });
    }

    if (method === 'GET' && pathname === '/api/site-content') {
      const db = await readStore(env);
      return json({
        siteConfig: db.siteConfig,
        sectionPosts: db.section_posts
          .filter((p) => p.isActive)
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
      });
    }

    if (method === 'POST' && pathname === '/api/dobe-chat') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const rawMessages = Array.isArray(body.messages) ? body.messages : [];
      const messages = rawMessages
        .map((m: unknown) => {
          const item = (m || {}) as { role?: unknown; text?: unknown };
          return {
            role: (item.role === 'assistant' ? 'assistant' : 'user') as 'user' | 'assistant',
            text: cleanStr(item.text, 2000),
          };
        })
        .filter((m: { text: string }) => m.text.length > 0);
      if (messages.length === 0) {
        return json({ error: 'Please write a message to Chat with Team.' }, 400);
      }
      try {
        const result = await askDobeAssistant(env.GEMINI_API_KEY, messages);
        return json({ ok: true, reply: result.reply, showSupport: result.showSupport });
      } catch (err) {
        return json(
          {
            error:
              err instanceof Error
                ? err.message
                : 'VYBZ Team Concierge could not respond right now. Please try again shortly.',
          },
          502,
        );
      }
    }

    // ==================== CREATOR ACCOUNTS ====================

    if (method === 'POST' && pathname === '/api/creators/register') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const email = cleanStr(body.email, 160).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const fullName = cleanStr(body.fullName, 120);
      const stageName = cleanStr(body.stageName, 120);
      const country = cleanStr(body.country, 100);
      const city = cleanStr(body.city, 100);
      const whatsapp = cleanStr(body.whatsapp, 60);
      const bio = cleanStr(body.bio, 600);
      const platforms = cleanStrArray(body.platforms, 10, 50);
      const profileLinks = cleanStr(body.profileLinks, 800);
      const categories = cleanStrArray(body.categories, 10, 60);
      const languages = cleanStr(body.languages, 200);
      const payoutMethod = cleanStr(body.payoutMethod, 80) || 'Mobile Money';
      const payoutDetails = cleanStr(body.payoutDetails, 160);
      const ageConfirmed = Boolean(body.ageConfirmed);
      const isMinorWithGuardianConsent = Boolean(body.isMinorWithGuardianConsent);
      const guardianName = cleanStr(body.guardianName, 120);
      const guardianContact = cleanStr(body.guardianContact, 120);
      const photoDataUrl = typeof body.photoDataUrl === 'string' ? body.photoDataUrl : '';

      if (!EMAIL_REGEX.test(email) || password.length < 6) {
        return json({ error: 'Valid email and password (minimum 6 characters) are required.' }, 400);
      }
      if (!fullName || !stageName || !country || !city || !whatsapp) {
        return json({ error: 'Please complete your full name, stage name, country, city, and WhatsApp.' }, 400);
      }
      if (!ageConfirmed) {
        return json({ error: 'Age confirmation or parent/guardian authorization is required.' }, 400);
      }
      if (isMinorWithGuardianConsent && (!guardianName || !guardianContact)) {
        return json({ error: 'Guardian name and contact details are required for minor creators.' }, 400);
      }
      if (platforms.length === 0 || categories.length === 0) {
        return json({ error: 'Select at least one platform and one content category.' }, 400);
      }

      const db = await readStore(env);
      if (db.creator_accounts.some((c) => c.email.toLowerCase() === email)) {
        return json({ error: 'An account with this email already exists. Please sign in.' }, 400);
      }

      let photoId: string | undefined;
      if (photoDataUrl) {
        const match = photoDataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          return json({ error: 'Invalid profile image format. Upload JPEG, PNG, or WebP.' }, 400);
        }
        if (match[2].length > 2 * 1024 * 1024) {
          return json({ error: 'Profile photo is too large (max ~1.5 MB).' }, 400);
        }
        const ext = match[1] === 'image/png' ? 'png' : match[1] === 'image/webp' ? 'webp' : 'jpg';
        photoId = `${crypto.randomUUID().replace(/-/g, '')}.${ext}`;
        db.photos[photoId] = { mime: match[1], base64: match[2] };
      }

      const { hash, salt } = await hashPassword(password);
      const record: CreatorAccountRecord = {
        id: crypto.randomUUID(),
        referenceId: makeRef('CRT'),
        email,
        passwordHash: hash,
        passwordSalt: salt,
        fullName,
        stageName,
        country,
        city,
        whatsapp,
        bio,
        platforms,
        profileLinks,
        categories,
        languages,
        payoutMethod,
        payoutDetails,
        ageConfirmed,
        isMinorWithGuardianConsent,
        guardianName: guardianName || undefined,
        guardianContact: guardianContact || undefined,
        photoId,
        paidOutUsd: 0,
        createdAt: new Date().toISOString(),
      };
      db.creator_accounts.push(record);
      await writeStore(env, db);

      const profile = sanitizeCreatorProfile(record);
      const token = await signSessionToken(
        { sub: profile.id, role: 'creator', email: profile.email, name: profile.stageName },
        env,
      );
      return json({ ok: true, token, profile }, 201);
    }

    if (method === 'POST' && pathname === '/api/creators/login') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const email = cleanStr(body.email, 160).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const db = await readStore(env);
      const account = db.creator_accounts.find((c) => c.email.toLowerCase() === email);
      if (!account || !(await verifyPassword(password, account.passwordHash, account.passwordSalt))) {
        return json({ error: 'Invalid creator email or password.' }, 401);
      }
      const profile = sanitizeCreatorProfile(account);
      const token = await signSessionToken(
        { sub: profile.id, role: 'creator', email: profile.email, name: profile.stageName },
        env,
      );
      return json({ ok: true, token, profile });
    }

    if (method === 'GET' && pathname === '/api/creators/me/dashboard') {
      const auth = await authenticateRequest(request, env, ['creator']);
      if (auth instanceof Response) return auth;
      const db = await readStore(env);
      const account = db.creator_accounts.find((c) => c.id === auth.sub);
      if (!account) return json({ error: 'Creator account not found.' }, 404);

      const rawPosts = db.creator_posts
        .filter((p) => p.creatorId === account.id)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

      const posts = rawPosts.map((p) => ({
        ...p,
        liveViews: computeLiveViews(p),
        earningsUsd: computePostEarningsUsd(p),
      }));

      const totalLiveViews = posts.reduce((acc, p) => acc + p.liveViews, 0);
      const balances = computeCreatorBalances(account, rawPosts, db.withdrawal_requests);
      const payouts = db.payouts
        .filter((pay) => pay.creatorId === account.id)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      const withdrawals = db.withdrawal_requests
        .filter((w) => w.creatorId === account.id)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

      return json({
        profile: sanitizeCreatorProfile(account),
        posts,
        stats: {
          totalPosts: posts.length,
          approvedPosts: posts.filter((p) => p.status === 'approved').length,
          pendingPosts: posts.filter((p) => p.status === 'pending_review').length,
          totalLiveViews,
          grossEarningsUsd: balances.grossEarningsUsd,
          manualAdjustmentUsd: balances.manualAdjustmentUsd,
          paidOutUsd: account.paidOutUsd,
          pendingBalanceUsd: balances.pendingBalanceUsd,
          pendingWithdrawalsUsd: balances.pendingWithdrawalsUsd,
          availableToWithdrawUsd: balances.availableToWithdrawUsd,
        },
        payoutSchedule: getNext26thPayoutInfo(),
        payouts,
        withdrawals,
      });
    }

    if (method === 'PATCH' && pathname === '/api/creators/me') {
      const auth = await authenticateRequest(request, env, ['creator']);
      if (auth instanceof Response) return auth;
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const db = await readStore(env);
      const account = db.creator_accounts.find((c) => c.id === auth.sub);
      if (!account) return json({ error: 'Creator account not found.' }, 404);

      if (cleanStr(body.stageName, 120)) account.stageName = cleanStr(body.stageName, 120);
      if (cleanStr(body.city, 100)) account.city = cleanStr(body.city, 100);
      if (cleanStr(body.whatsapp, 60)) account.whatsapp = cleanStr(body.whatsapp, 60);
      if (typeof body.bio === 'string') account.bio = cleanStr(body.bio, 600);
      if (typeof body.languages === 'string') account.languages = cleanStr(body.languages, 200);
      if (typeof body.profileLinks === 'string') account.profileLinks = cleanStr(body.profileLinks, 800);
      if (typeof body.payoutMethod === 'string') account.payoutMethod = cleanStr(body.payoutMethod, 80);
      if (typeof body.payoutDetails === 'string') account.payoutDetails = cleanStr(body.payoutDetails, 160);

      await writeStore(env, db);
      return json({ ok: true, profile: sanitizeCreatorProfile(account) });
    }

    if (method === 'POST' && pathname === '/api/creators/me/posts') {
      const auth = await authenticateRequest(request, env, ['creator']);
      if (auth instanceof Response) return auth;
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const title = cleanStr(body.title, 160);
      const platform = cleanStr(body.platform, 60);
      const contentUrl = cleanStr(body.contentUrl, 400);
      const songOrCampaign = cleanStr(body.songOrCampaign, 160);
      const notes = cleanStr(body.notes, 600);

      if (!title || !platform || !isValidHttpUrl(contentUrl)) {
        return json({ error: 'Please provide a post title, platform, and valid http(s) link.' }, 400);
      }

      const db = await readStore(env);
      const account = db.creator_accounts.find((c) => c.id === auth.sub);
      if (!account) return json({ error: 'Creator account not found.' }, 404);

      const post: CreatorPostRecord = {
        id: crypto.randomUUID(),
        referenceId: makeRef('PST'),
        creatorId: account.id,
        creatorStageName: account.stageName,
        title,
        platform,
        contentUrl,
        songOrCampaign,
        notes,
        status: 'pending_review',
        baseViews: 0,
        liveRatePerSec: 0,
        earningPer1kViewsUsd: 1.5,
        bonusEarningsUsd: 0,
        createdAt: new Date().toISOString(),
      };
      db.creator_posts.push(post);
      await writeStore(env, db);

      return json(
        {
          ok: true,
          post: { ...post, liveViews: 0, earningsUsd: 0 },
          message:
            'Post submitted to Admin for review (15 minutes to 24 hours). Live counts & earnings start once approved.',
        },
        201,
      );
    }

    if (method === 'POST' && pathname === '/api/creators/me/withdrawals') {
      const auth = await authenticateRequest(request, env, ['creator']);
      if (auth instanceof Response) return auth;
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const amountUsd = Number(body.amountUsd);
      const withdrawalMethod = cleanStr(body.method, 30) as WithdrawalMethod;
      const creatorNote = cleanStr(body.creatorNote, 500);
      const rawDetails = (body.paymentDetails || {}) as Record<string, unknown>;

      if (!['mpesa', 'wire_transfer', 'paypal'].includes(withdrawalMethod)) {
        return json({ error: 'Select M-Pesa, Wire Transfer, or PayPal.' }, 400);
      }

      const paymentDetails: WithdrawalPaymentDetails = {};
      if (withdrawalMethod === 'mpesa') {
        paymentDetails.mpesaFullName = cleanStr(rawDetails.mpesaFullName, 120);
        paymentDetails.mpesaPhone = cleanStr(rawDetails.mpesaPhone, 60);
        paymentDetails.mpesaNetwork = cleanStr(rawDetails.mpesaNetwork, 80);
        if (!paymentDetails.mpesaFullName || !paymentDetails.mpesaPhone || !paymentDetails.mpesaNetwork) {
          return json({ error: 'Please complete M-Pesa registered name, phone number, and network/country.' }, 400);
        }
      } else if (withdrawalMethod === 'wire_transfer') {
        paymentDetails.bankAccountName = cleanStr(rawDetails.bankAccountName, 140);
        paymentDetails.bankName = cleanStr(rawDetails.bankName, 140);
        paymentDetails.bankAccountNumber = cleanStr(rawDetails.bankAccountNumber, 100);
        paymentDetails.bankSwiftCode = cleanStr(rawDetails.bankSwiftCode, 60);
        paymentDetails.bankCountry = cleanStr(rawDetails.bankCountry, 100);
        if (
          !paymentDetails.bankAccountName ||
          !paymentDetails.bankName ||
          !paymentDetails.bankAccountNumber ||
          !paymentDetails.bankSwiftCode ||
          !paymentDetails.bankCountry
        ) {
          return json(
            { error: 'Please complete account holder name, bank name, account number/IBAN, SWIFT/BIC code, and bank country.' },
            400,
          );
        }
      } else {
        paymentDetails.paypalEmail = cleanStr(rawDetails.paypalEmail, 160);
        paymentDetails.paypalAccountName = cleanStr(rawDetails.paypalAccountName, 120);
        if (!EMAIL_REGEX.test(paymentDetails.paypalEmail) || !paymentDetails.paypalAccountName) {
          return json({ error: 'Please enter a valid PayPal email address and account holder name.' }, 400);
        }
      }

      const db = await readStore(env);
      const account = db.creator_accounts.find((c) => c.id === auth.sub);
      if (!account) return json({ error: 'Creator account not found.' }, 404);
      if (account.accountStatus === 'suspended') {
        return json({ error: 'This creator account is currently paused. Contact VYBZ Admin for assistance.' }, 403);
      }

      const creatorPosts = db.creator_posts.filter((p) => p.creatorId === account.id);
      const balances = computeCreatorBalances(account, creatorPosts, db.withdrawal_requests);
      const roundedAmount = Number(amountUsd.toFixed(2));
      if (!Number.isFinite(roundedAmount) || roundedAmount <= 0) {
        return json({ error: 'Enter a withdrawal amount greater than $0.00.' }, 400);
      }
      if (roundedAmount > balances.availableToWithdrawUsd) {
        return json(
          {
            error: `Requested amount ($${roundedAmount.toFixed(2)}) exceeds your available balance ($${balances.availableToWithdrawUsd.toFixed(2)}).`,
          },
          400,
        );
      }

      const schedule = getNext26thPayoutInfo();
      const withdrawal: WithdrawalRequestRecord = {
        id: crypto.randomUUID(),
        referenceId: makeRef('WDR'),
        creatorId: account.id,
        creatorStageName: account.stageName,
        creatorEmail: account.email,
        amountUsd: roundedAmount,
        method: withdrawalMethod,
        paymentDetails,
        creatorNote: creatorNote || undefined,
        status: 'pending',
        payoutCycleLabel: schedule.nextPayoutLabel,
        payoutRecorded: false,
        createdAt: new Date().toISOString(),
      };
      db.withdrawal_requests.push(withdrawal);
      await writeStore(env, db);

      return json(
        {
          ok: true,
          withdrawal,
          message: `Withdrawal request (${withdrawal.referenceId}) sent to Pending Withdrawals for Admin approval ahead of the ${withdrawal.payoutCycleLabel} payout cycle.`,
        },
        201,
      );
    }

    // ==================== ARTIST ACCOUNTS ====================

    if (method === 'POST' && pathname === '/api/artists/register') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const email = cleanStr(body.email, 160).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const artistName = cleanStr(body.artistName, 120);
      const stageName = cleanStr(body.stageName, 120);
      const country = cleanStr(body.country, 100);
      const phoneOrWhatsapp = cleanStr(body.phoneOrWhatsapp, 60);
      const socialLinks = cleanStr(body.socialLinks, 600);

      if (!EMAIL_REGEX.test(email) || password.length < 6) {
        return json({ error: 'Valid email and password (minimum 6 characters) are required.' }, 400);
      }
      if (!artistName || !stageName || !country || !phoneOrWhatsapp) {
        return json({ error: 'Please complete all required artist name, stage name, country, and phone/WhatsApp fields.' }, 400);
      }

      const db = await readStore(env);
      if (db.artist_accounts.some((a) => a.email.toLowerCase() === email)) {
        return json({ error: 'An artist account with this email already exists. Please sign in.' }, 400);
      }

      const { hash, salt } = await hashPassword(password);
      const record: ArtistAccountRecord = {
        id: crypto.randomUUID(),
        referenceId: makeRef('ART'),
        email,
        passwordHash: hash,
        passwordSalt: salt,
        artistName,
        stageName,
        country,
        phoneOrWhatsapp,
        socialLinks,
        createdAt: new Date().toISOString(),
      };
      db.artist_accounts.push(record);
      await writeStore(env, db);

      const profile = sanitizeArtistProfile(record);
      const token = await signSessionToken(
        { sub: profile.id, role: 'artist', email: profile.email, name: profile.stageName },
        env,
      );
      return json({ ok: true, token, profile }, 201);
    }

    if (method === 'POST' && pathname === '/api/artists/login') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const email = cleanStr(body.email, 160).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      const db = await readStore(env);
      const account = db.artist_accounts.find((a) => a.email.toLowerCase() === email);
      if (!account || !(await verifyPassword(password, account.passwordHash, account.passwordSalt))) {
        return json({ error: 'Invalid artist email or password.' }, 401);
      }
      const profile = sanitizeArtistProfile(account);
      const token = await signSessionToken(
        { sub: profile.id, role: 'artist', email: profile.email, name: profile.stageName },
        env,
      );
      return json({ ok: true, token, profile });
    }

    if (method === 'GET' && pathname === '/api/artists/me/dashboard') {
      const auth = await authenticateRequest(request, env, ['artist']);
      if (auth instanceof Response) return auth;
      const db = await readStore(env);
      const artist = db.artist_accounts.find((a) => a.id === auth.sub);
      if (!artist) return json({ error: 'Artist account not found.' }, 404);

      const submissions = db.artist_submissions
        .filter((s) => s.artistId === artist.id)
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((s) => ({ ...s, liveViews: computeLiveViews(s) }));

      return json({
        profile: sanitizeArtistProfile(artist),
        submissions,
        stats: {
          totalSubmissions: submissions.length,
          approvedSubmissions: submissions.filter((s) => s.status === 'approved').length,
          pendingSubmissions: submissions.filter((s) => s.status === 'pending_review').length,
          totalLiveViews: submissions.reduce((acc, s) => acc + s.liveViews, 0),
        },
      });
    }

    if (method === 'POST' && pathname === '/api/artists/me/submissions') {
      const auth = await authenticateRequest(request, env, ['artist']);
      if (auth instanceof Response) return auth;
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const songTitle = cleanStr(body.songTitle, 160);
      const contentLink = cleanStr(body.contentLink, 400);
      const platform = cleanStr(body.platform, 80);
      const objective = cleanStr(body.objective, 160);
      const notes = cleanStr(body.notes, 1000);

      if (!songTitle || !isValidHttpUrl(contentLink) || !platform || !objective) {
        return json(
          { error: 'Please enter a song/content title, valid http(s) content link, platform, and objective.' },
          400,
        );
      }

      const db = await readStore(env);
      const artist = db.artist_accounts.find((a) => a.id === auth.sub);
      if (!artist) return json({ error: 'Artist account not found.' }, 404);

      const submission: ArtistSubmissionRecord = {
        id: crypto.randomUUID(),
        referenceId: makeRef('LNK'),
        artistId: artist.id,
        artistStageName: artist.stageName,
        artistEmail: artist.email,
        songTitle,
        contentLink,
        platform,
        objective,
        notes,
        status: 'pending_review',
        baseViews: 0,
        liveRatePerSec: 0,
        createdAt: new Date().toISOString(),
      };
      db.artist_submissions.push(submission);
      await writeStore(env, db);

      return json(
        {
          ok: true,
          submission: { ...submission, liveViews: 0 },
          message:
            'Link sent directly to Admin. Review takes 15 minutes up to 24 hours. Live counts start immediately after Admin approval.',
        },
        201,
      );
    }

    // ==================== ADMIN AUTH & OVERSIGHT ====================

    if (method === 'GET' && pathname === '/api/admin/setup-status') {
      const db = await readStore(env);
      if (db.adminCredential) {
        return json({ configured: true, usesEnvSecret: false });
      }
      const envPass = (env.ADMIN_PASSCODE || '').trim();
      if (envPass) {
        return json({ configured: true, usesEnvSecret: true });
      }
      return json({ configured: false, usesEnvSecret: false });
    }

    if (method === 'POST' && pathname === '/api/admin/claim') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      if (passcode.length < 6) {
        return json({ error: 'Admin password must be at least 6 characters.' }, 400);
      }
      const db = await readStore(env);
      if (db.adminCredential || (env.ADMIN_PASSCODE || '').trim()) {
        return json({ error: 'Admin password is already configured. Please sign in.' }, 400);
      }
      const { hash, salt } = await hashPassword(passcode);
      db.adminCredential = { hash, salt, claimedAt: new Date().toISOString() };
      await writeStore(env, db);

      const token = await signSessionToken(
        { sub: 'admin', role: 'admin', email: 'admin@vybz.local', name: 'VYBZ Admin' },
        env,
      );
      return json({ ok: true, token }, 201);
    }

    if (method === 'POST' && pathname === '/api/admin/login') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const passcode = typeof body.passcode === 'string' ? body.passcode.trim() : '';
      const envPass = (env.ADMIN_PASSCODE || '').trim();
      const db = await readStore(env);

      let valid = false;
      if (db.adminCredential) {
        valid = await verifyPassword(passcode, db.adminCredential.hash, db.adminCredential.salt);
      } else if (envPass) {
        valid = constantTimeEqual(passcode, envPass);
      } else {
        return json({ error: 'Admin password is not configured yet. Set it up first.' }, 400);
      }

      if (!valid) return json({ error: 'Invalid admin password.' }, 401);
      const token = await signSessionToken(
        { sub: 'admin', role: 'admin', email: 'admin@vybz.local', name: 'VYBZ Admin' },
        env,
      );
      return json({ ok: true, token });
    }

    if (method === 'POST' && pathname === '/api/admin/change-password') {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
      if (newPassword.length < 6) {
        return json({ error: 'New admin password must be at least 6 characters.' }, 400);
      }

      const db = await readStore(env);
      const envPass = (env.ADMIN_PASSCODE || '').trim();
      let currentValid = false;
      if (db.adminCredential) {
        currentValid = await verifyPassword(
          currentPassword,
          db.adminCredential.hash,
          db.adminCredential.salt,
        );
      } else if (envPass) {
        currentValid = constantTimeEqual(currentPassword, envPass);
      }

      if (!currentValid) {
        return json({ error: 'Current admin password is incorrect.' }, 400);
      }

      const { hash, salt } = await hashPassword(newPassword);
      db.adminCredential = { hash, salt, claimedAt: new Date().toISOString() };
      await writeStore(env, db);

      const token = await signSessionToken(
        { sub: 'admin', role: 'admin', email: 'admin@vybz.local', name: 'VYBZ Admin' },
        env,
      );
      return json({ ok: true, token, message: 'Admin password changed successfully.' });
    }

    if (method === 'POST' && pathname === '/api/admin/upload-image') {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
      const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        return json({ error: 'Invalid image format. Upload JPEG, PNG, or WebP.' }, 400);
      }
      if (match[2].length > 2.7 * 1024 * 1024) {
        return json({ error: 'Uploaded image exceeds the 2 MB maximum size.' }, 400);
      }
      const ext = match[1] === 'image/png' ? 'png' : match[1] === 'image/webp' ? 'webp' : 'jpg';
      const photoId = `${crypto.randomUUID().replace(/-/g, '')}.${ext}`;
      const db = await readStore(env);
      db.photos[photoId] = { mime: match[1], base64: match[2] };
      await writeStore(env, db);
      return json({ ok: true, imageUrl: `/api/uploads/${photoId}` }, 201);
    }

    if (method === 'GET' && pathname === '/api/admin/overview') {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const db = await readStore(env);

      const artistSubmissions = db.artist_submissions
        .slice()
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((s) => ({ ...s, liveViews: computeLiveViews(s) }));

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
          const rawPosts = db.creator_posts.filter((p) => p.creatorId === c.id);
          const posts = creatorPosts.filter((p) => p.creatorId === c.id);
          const liveViews = posts.reduce((acc, p) => acc + p.liveViews, 0);
          const balances = computeCreatorBalances(c, rawPosts, db.withdrawal_requests);
          return {
            ...sanitizeCreatorProfile(c),
            postCount: posts.length,
            liveViews,
            grossEarningsUsd: balances.grossEarningsUsd,
            pendingBalanceUsd: balances.pendingBalanceUsd,
            pendingWithdrawalsUsd: balances.pendingWithdrawalsUsd,
            availableToWithdrawUsd: balances.availableToWithdrawUsd,
          };
        });

      const artists = db.artist_accounts
        .slice()
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((a) => {
          const subs = artistSubmissions.filter((s) => s.artistId === a.id);
          return {
            ...sanitizeArtistProfile(a),
            submissionCount: subs.length,
            liveViews: subs.reduce((acc, s) => acc + s.liveViews, 0),
          };
        });

      const withdrawalRequests = db.withdrawal_requests
        .slice()
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      const pendingWithdrawalsCount = withdrawalRequests.filter(
        (w) => w.status === 'pending' || w.status === 'approved',
      ).length;
      const pendingWithdrawalsTotalUsd = Number(
        withdrawalRequests
          .filter((w) => w.status === 'pending' || w.status === 'approved')
          .reduce((acc, w) => acc + w.amountUsd, 0)
          .toFixed(2),
      );

      return json({
        siteConfig: db.siteConfig,
        featuredCreators: db.featured_creators,
        sectionPosts: db.section_posts.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
        payoutSchedule: getNext26thPayoutInfo(),
        summary: {
          totalCreators: creators.length,
          totalArtists: artists.length,
          pendingArtistLinks: artistSubmissions.filter((s) => s.status === 'pending_review').length,
          approvedArtistLinks: artistSubmissions.filter((s) => s.status === 'approved').length,
          pendingCreatorPosts: creatorPosts.filter((p) => p.status === 'pending_review').length,
          approvedCreatorPosts: creatorPosts.filter((p) => p.status === 'approved').length,
          pendingWithdrawals: pendingWithdrawalsCount,
          pendingWithdrawalsTotalUsd,
          collaborationRequests: db.collaboration_requests.length,
          partnerInquiries: db.industry_partners.length,
          sponsorInquiries: db.sponsorship_inquiries.length,
          contactMessages: db.contact_messages.length,
          unreadContactMessages: db.contact_messages.filter((m) => m.status === 'received').length,
          newsletterSubscribers: db.newsletter_subscribers.length,
        },
        artistSubmissions,
        creatorPosts,
        creators,
        artists,
        payouts: db.payouts.slice().sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
        withdrawalRequests,
        collaborationRequests: db.collaboration_requests.slice().reverse(),
        industryPartners: db.industry_partners.slice().reverse(),
        sponsorshipInquiries: db.sponsorship_inquiries.slice().reverse(),
        contactMessages: db.contact_messages.slice().reverse(),
        newsletterSubscribers: db.newsletter_subscribers.slice().reverse(),
      });
    }

    if (method === 'PATCH' && pathname === '/api/admin/site-config') {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const allowedPaths = new Set([
        '/',
        '/artists',
        '/creator-network',
        '/featured-creators',
        '/industry-partners',
        '/sponsorship',
        '/support-african-creators',
        '/about',
        '/contact',
      ]);
      const db = await readStore(env);
      const stringFields: Array<keyof SiteContentConfig> = [
        'heroEyebrow',
        'heroTitle',
        'heroSubtitle',
        'heroImageUrl',
        'heroPrimaryBtn',
        'heroSecondaryBtn',
        'heroTertiaryBtn',
        'heroBadgeLeft',
        'heroBadgeRight',
        'featuredSectionEyebrow',
        'featuredSectionTitle',
        'officialShowcaseEyebrow',
        'officialShowcaseTitle',
        'officialShowcaseBody',
        'officialShowcaseImageUrl',
        'finalCtaTitle',
        'finalCtaSubtitle',
        'finalCtaPrimaryBtn',
        'finalCtaSecondaryBtn',
        'footerTagline',
        'footerSubtext',
        'sponsorshipHeroImageUrl',
      ];
      for (const key of stringFields) {
        if (typeof body[key] === 'string') {
          const val = cleanStr(body[key], 500);
          if (
            (key === 'heroImageUrl' ||
              key === 'sponsorshipHeroImageUrl' ||
              key === 'officialShowcaseImageUrl') &&
            !isValidImageUrl(val)
          ) {
            return json({ error: 'Image URL must be an uploaded path, asset path, or http(s) URL.' }, 400);
          }
          (db.siteConfig as unknown as Record<string, unknown>)[key] = val;
        }
      }
      if (Array.isArray(body.cards)) {
        db.siteConfig.cards = body.cards.slice(0, 6).map((c: unknown, idx: number) => {
          const item = (c || {}) as Record<string, unknown>;
          const rawPath = cleanStr(item.path, 80);
          return {
            id: cleanStr(item.id, 60) || `card-${idx + 1}`,
            eyebrow: cleanStr(item.eyebrow, 80),
            title: cleanStr(item.title, 120),
            description: cleanStr(item.description, 400),
            ctaLabel: cleanStr(item.ctaLabel, 80),
            path: allowedPaths.has(rawPath) ? rawPath : '/creator-network',
          };
        });
      }
      if (body.pages && typeof body.pages === 'object') {
        const p = body.pages as Record<string, Record<string, unknown>>;
        const pageKeys = [
          'artists',
          'creatorNetwork',
          'featuredCreators',
          'industryPartners',
          'sponsorship',
          'supportCreators',
          'about',
          'contact',
        ] as const;
        for (const pk of pageKeys) {
          const incomingPage = p[pk];
          if (incomingPage && typeof incomingPage === 'object') {
            const target = db.siteConfig.pages[pk] as unknown as Record<string, unknown>;
            if (typeof incomingPage.eyebrow === 'string') target.eyebrow = cleanStr(incomingPage.eyebrow, 160);
            if (typeof incomingPage.title === 'string') target.title = cleanStr(incomingPage.title, 260);
            if (typeof incomingPage.subtitle === 'string') target.subtitle = cleanStr(incomingPage.subtitle, 800);
            if (typeof incomingPage.imageUrl === 'string') {
              const img = cleanStr(incomingPage.imageUrl, 500);
              if (img && !isValidImageUrl(img)) {
                return json({ error: `Invalid image URL for ${pk}.` }, 400);
              }
              target.imageUrl = img;
            }
            if (pk === 'about') {
              if (typeof incomingPage.visionTitle === 'string') target.visionTitle = cleanStr(incomingPage.visionTitle, 120);
              if (typeof incomingPage.visionBody === 'string') target.visionBody = cleanStr(incomingPage.visionBody, 600);
              if (typeof incomingPage.missionTitle === 'string') target.missionTitle = cleanStr(incomingPage.missionTitle, 120);
              if (typeof incomingPage.missionBody === 'string') target.missionBody = cleanStr(incomingPage.missionBody, 600);
            }
            if (pk === 'contact' && typeof incomingPage.contactEmail === 'string') {
              target.contactEmail = cleanStr(incomingPage.contactEmail, 160);
            }
          }
        }
      }
      await writeStore(env, db);
      return json({ ok: true, siteConfig: db.siteConfig });
    }

    if (method === 'POST' && pathname === '/api/admin/featured-creators') {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const name = cleanStr(body.name, 120);
      const primaryRole = cleanStr(body.primaryRole, 120);
      const categories = cleanStrArray(body.categories, 8, 60);
      const imageUrl = cleanStr(body.imageUrl, 500);
      const portraitTone = (cleanStr(body.portraitTone, 20) || 'gold') as 'gold' | 'cobalt' | 'ember' | 'stone';
      const portfolioSummary = cleanStr(body.portfolioSummary, 800);
      const availableFormats = cleanStrArray(body.availableFormats, 8, 120);

      if (!name || !primaryRole || !portfolioSummary) {
        return json({ error: 'Name, primary role, and profile description are required.' }, 400);
      }
      if (imageUrl && !isValidImageUrl(imageUrl)) {
        return json({ error: 'Image URL must be valid.' }, 400);
      }

      const db = await readStore(env);
      const slugBase =
        name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'creator';
      const profile: PublicCreatorProfileRecord = {
        id: `featured-${crypto.randomUUID().slice(0, 8)}`,
        slug: `${slugBase}-${toHex(crypto.getRandomValues(new Uint8Array(2)))}`,
        name,
        primaryRole,
        categories: categories.length > 0 ? categories : [primaryRole.split('/')[0].trim() || 'Entertainment'],
        isIllustrativeSample: true,
        imageUrl: imageUrl || undefined,
        portraitTone: ['gold', 'cobalt', 'ember', 'stone'].includes(portraitTone) ? portraitTone : 'gold',
        countryLabel: 'Verified upon official onboarding',
        audienceStatsLabel: 'Verified analytics pending profile confirmation',
        languagesLabel: 'Provided upon profile verification',
        previousCampaignsLabel: 'Curated VYBZ showcase profile',
        portfolioSummary,
        availableFormats:
          availableFormats.length > 0
            ? availableFormats
            : ['Custom Campaign Integration', 'Music Release Spotlight'],
        safeguardingNote: 'Managed directly through VYBZ NETWORK verification & collaboration team.',
        disclaimer:
          'Showcase profile managed by VYBZ NETWORK Admin. Collaboration inquiries reviewed individually.',
      };
      db.featured_creators.push(profile);
      await writeStore(env, db);
      return json({ ok: true, profile }, 201);
    }

    if ((method === 'PATCH' || method === 'DELETE') && pathname.startsWith('/api/admin/featured-creators/')) {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const id = pathname.slice('/api/admin/featured-creators/'.length);
      const db = await readStore(env);

      if (method === 'DELETE') {
        const before = db.featured_creators.length;
        db.featured_creators = db.featured_creators.filter((c) => c.id !== id);
        if (db.featured_creators.length === before) return json({ error: 'Featured creator not found.' }, 404);
        await writeStore(env, db);
        return json({ ok: true });
      }

      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const target = db.featured_creators.find((c) => c.id === id);
      if (!target) return json({ error: 'Featured creator not found.' }, 404);

      if (typeof body.name === 'string' && cleanStr(body.name, 120)) target.name = cleanStr(body.name, 120);
      if (typeof body.primaryRole === 'string' && cleanStr(body.primaryRole, 120)) {
        target.primaryRole = cleanStr(body.primaryRole, 120);
      }
      if (Array.isArray(body.categories)) {
        const cats = cleanStrArray(body.categories, 8, 60);
        if (cats.length > 0) target.categories = cats;
      }
      if (typeof body.imageUrl === 'string') {
        const img = cleanStr(body.imageUrl, 500);
        if (img && !isValidImageUrl(img)) return json({ error: 'Invalid image URL.' }, 400);
        target.imageUrl = img || undefined;
      }
      if (typeof body.portfolioSummary === 'string') {
        target.portfolioSummary = cleanStr(body.portfolioSummary, 800);
      }
      if (Array.isArray(body.availableFormats)) {
        const fmts = cleanStrArray(body.availableFormats, 8, 120);
        if (fmts.length > 0) target.availableFormats = fmts;
      }
      await writeStore(env, db);
      return json({ ok: true, profile: target });
    }

    if (method === 'POST' && pathname === '/api/admin/section-posts') {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const validSections = new Set<SectionTarget>([
        'home',
        'artists',
        'creator-network',
        'featured-creators',
        'industry-partners',
        'sponsorship',
        'support-african-creators',
        'about',
        'contact',
      ]);
      const section = cleanStr(body.section, 50) as SectionTarget;
      const badge = cleanStr(body.badge, 80) || 'Official Update';
      const title = cleanStr(body.title, 160);
      const description = cleanStr(body.description, 1200);
      const imageUrl = cleanStr(body.imageUrl, 500);
      const linkLabel = cleanStr(body.linkLabel, 80);
      const linkUrl = cleanStr(body.linkUrl, 400);
      const isActive = body.isActive !== false;

      if (!validSections.has(section) || !title || !description) {
        return json({ error: 'Valid section, title, and description are required.' }, 400);
      }
      if (imageUrl && !isValidImageUrl(imageUrl)) {
        return json({ error: 'Optional image URL must be valid.' }, 400);
      }
      if (linkUrl && !linkUrl.startsWith('/') && !isValidHttpUrl(linkUrl)) {
        return json({ error: 'Optional link must be a site path (/...) or http(s) URL.' }, 400);
      }

      const db = await readStore(env);
      const post: AdminSectionPost = {
        id: crypto.randomUUID(),
        section,
        badge,
        title,
        description,
        imageUrl: imageUrl || undefined,
        linkLabel: linkLabel || undefined,
        linkUrl: linkUrl || undefined,
        isActive,
        createdAt: new Date().toISOString(),
      };
      db.section_posts.push(post);
      await writeStore(env, db);
      return json({ ok: true, post }, 201);
    }

    if ((method === 'PATCH' || method === 'DELETE') && pathname.startsWith('/api/admin/section-posts/')) {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const id = pathname.slice('/api/admin/section-posts/'.length);
      const db = await readStore(env);

      if (method === 'DELETE') {
        const before = db.section_posts.length;
        db.section_posts = db.section_posts.filter((p) => p.id !== id);
        if (db.section_posts.length === before) return json({ error: 'Section post not found.' }, 404);
        await writeStore(env, db);
        return json({ ok: true });
      }

      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const target = db.section_posts.find((p) => p.id === id);
      if (!target) return json({ error: 'Section post not found.' }, 404);

      const validSections = new Set<SectionTarget>([
        'home',
        'artists',
        'creator-network',
        'featured-creators',
        'industry-partners',
        'sponsorship',
        'support-african-creators',
        'about',
        'contact',
      ]);
      const section = cleanStr(body.section, 50) as SectionTarget;
      if (section && validSections.has(section)) target.section = section;
      if (typeof body.badge === 'string') target.badge = cleanStr(body.badge, 80);
      if (typeof body.title === 'string') target.title = cleanStr(body.title, 160);
      if (typeof body.description === 'string') target.description = cleanStr(body.description, 1200);
      if (typeof body.imageUrl === 'string') {
        const imageUrl = cleanStr(body.imageUrl, 500);
        if (imageUrl && !isValidImageUrl(imageUrl)) return json({ error: 'Optional image URL must be valid.' }, 400);
        target.imageUrl = imageUrl || undefined;
      }
      if (typeof body.linkLabel === 'string') target.linkLabel = cleanStr(body.linkLabel, 80) || undefined;
      if (typeof body.linkUrl === 'string') {
        const linkUrl = cleanStr(body.linkUrl, 400);
        if (linkUrl && !linkUrl.startsWith('/') && !isValidHttpUrl(linkUrl)) {
          return json({ error: 'Optional link must be a site path (/...) or http(s) URL.' }, 400);
        }
        target.linkUrl = linkUrl || undefined;
      }
      if (typeof body.isActive === 'boolean') target.isActive = body.isActive;
      await writeStore(env, db);
      return json({ ok: true, post: target });
    }

    if ((method === 'PATCH' || method === 'DELETE') && pathname.startsWith('/api/admin/artist-submissions/')) {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const id = pathname.slice('/api/admin/artist-submissions/'.length);
      const db = await readStore(env);

      if (method === 'DELETE') {
        const before = db.artist_submissions.length;
        db.artist_submissions = db.artist_submissions.filter((s) => s.id !== id);
        if (db.artist_submissions.length === before) {
          return json({ error: 'Artist submission not found.' }, 404);
        }
        await writeStore(env, db);
        return json({ ok: true });
      }

      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const status = cleanStr(body.status, 30) as ReviewStatus;
      if (!['pending_review', 'approved', 'rejected'].includes(status)) {
        return json({ error: 'Invalid review status.' }, 400);
      }

      const target = db.artist_submissions.find((s) => s.id === id);
      if (!target) return json({ error: 'Artist submission not found.' }, 404);

      target.status = status;
      if (typeof body.adminNote === 'string') target.adminNote = cleanStr(body.adminNote, 400);
      if (typeof body.songTitle === 'string' && cleanStr(body.songTitle, 160)) {
        target.songTitle = cleanStr(body.songTitle, 160);
      }
      if (typeof body.platform === 'string' && cleanStr(body.platform, 80)) {
        target.platform = cleanStr(body.platform, 80);
      }
      if (typeof body.contentLink === 'string' && cleanStr(body.contentLink, 400)) {
        const link = cleanStr(body.contentLink, 400);
        if (!isValidHttpUrl(link)) return json({ error: 'Content link must begin with http:// or https://.' }, 400);
        target.contentLink = link;
      }

      if (status === 'approved') {
        if (!target.approvedAt) target.approvedAt = new Date().toISOString();
        target.baseViews =
          typeof body.baseViews === 'number' && body.baseViews >= 0
            ? body.baseViews
            : target.baseViews > 0
              ? target.baseViews
              : 1;
        target.liveRatePerSec =
          typeof body.liveRatePerSec === 'number' && body.liveRatePerSec >= 0
            ? body.liveRatePerSec
            : target.liveRatePerSec > 0
              ? target.liveRatePerSec
              : 0.4;
      } else {
        target.approvedAt = undefined;
        target.baseViews = 0;
        target.liveRatePerSec = 0;
      }

      await writeStore(env, db);
      return json({ ok: true, submission: { ...target, liveViews: computeLiveViews(target) } });
    }

    if ((method === 'PATCH' || method === 'DELETE') && pathname.startsWith('/api/admin/creator-posts/')) {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const id = pathname.slice('/api/admin/creator-posts/'.length);
      const db = await readStore(env);

      if (method === 'DELETE') {
        const before = db.creator_posts.length;
        db.creator_posts = db.creator_posts.filter((p) => p.id !== id);
        if (db.creator_posts.length === before) {
          return json({ error: 'Creator post not found.' }, 404);
        }
        await writeStore(env, db);
        return json({ ok: true });
      }

      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const status = cleanStr(body.status, 30) as ReviewStatus;
      if (!['pending_review', 'approved', 'rejected'].includes(status)) {
        return json({ error: 'Invalid review status.' }, 400);
      }

      const target = db.creator_posts.find((p) => p.id === id);
      if (!target) return json({ error: 'Creator post not found.' }, 404);

      target.status = status;
      if (typeof body.adminNote === 'string') target.adminNote = cleanStr(body.adminNote, 400);
      if (typeof body.title === 'string' && cleanStr(body.title, 160)) {
        target.title = cleanStr(body.title, 160);
      }
      if (typeof body.platform === 'string' && cleanStr(body.platform, 60)) {
        target.platform = cleanStr(body.platform, 60);
      }
      if (typeof body.contentUrl === 'string' && cleanStr(body.contentUrl, 400)) {
        const link = cleanStr(body.contentUrl, 400);
        if (!isValidHttpUrl(link)) return json({ error: 'Content URL must begin with http:// or https://.' }, 400);
        target.contentUrl = link;
      }

      if (status === 'approved') {
        if (!target.approvedAt) target.approvedAt = new Date().toISOString();
        target.baseViews =
          typeof body.baseViews === 'number' && body.baseViews >= 0
            ? body.baseViews
            : target.baseViews > 0
              ? target.baseViews
              : 1;
        target.liveRatePerSec =
          typeof body.liveRatePerSec === 'number' && body.liveRatePerSec >= 0
            ? body.liveRatePerSec
            : target.liveRatePerSec > 0
              ? target.liveRatePerSec
              : 0.5;
        if (typeof body.bonusEarningsUsd === 'number' && body.bonusEarningsUsd >= 0) {
          target.bonusEarningsUsd = body.bonusEarningsUsd;
        } else if (target.bonusEarningsUsd === 0) {
          target.bonusEarningsUsd = 3.0;
        }
        if (typeof body.earningPer1kViewsUsd === 'number' && body.earningPer1kViewsUsd >= 0) {
          target.earningPer1kViewsUsd = body.earningPer1kViewsUsd;
        }
      } else {
        target.approvedAt = undefined;
        target.baseViews = 0;
        target.liveRatePerSec = 0;
        target.bonusEarningsUsd = 0;
      }

      await writeStore(env, db);
      return json({
        ok: true,
        post: {
          ...target,
          liveViews: computeLiveViews(target),
          earningsUsd: computePostEarningsUsd(target),
        },
      });
    }

    if ((method === 'PATCH' || method === 'DELETE') && pathname.startsWith('/api/admin/creators/')) {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const id = pathname.slice('/api/admin/creators/'.length);
      const db = await readStore(env);
      if (method === 'DELETE') {
        const before = db.creator_accounts.length;
        db.creator_accounts = db.creator_accounts.filter((c) => c.id !== id);
        if (db.creator_accounts.length === before) return json({ error: 'Creator account not found.' }, 404);
        db.creator_posts = db.creator_posts.filter((p) => p.creatorId !== id);
        await writeStore(env, db);
        return json({ ok: true });
      }
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const creator = db.creator_accounts.find((c) => c.id === id);
      if (!creator) return json({ error: 'Creator account not found.' }, 404);
      if (typeof body.manualAdjustmentUsd === 'number' && Number.isFinite(body.manualAdjustmentUsd)) {
        creator.manualAdjustmentUsd = Number(body.manualAdjustmentUsd.toFixed(2));
      }
      if (body.accountStatus === 'active' || body.accountStatus === 'suspended') {
        creator.accountStatus = body.accountStatus;
      }
      if (typeof body.adminDashboardNote === 'string') {
        creator.adminDashboardNote = cleanStr(body.adminDashboardNote, 500) || undefined;
      }
      if (typeof body.stageName === 'string' && cleanStr(body.stageName, 120)) {
        creator.stageName = cleanStr(body.stageName, 120);
      }
      if (typeof body.payoutMethod === 'string') creator.payoutMethod = cleanStr(body.payoutMethod, 80);
      if (typeof body.payoutDetails === 'string') creator.payoutDetails = cleanStr(body.payoutDetails, 160);
      await writeStore(env, db);
      return json({ ok: true, creator: sanitizeCreatorProfile(creator) });
    }

    if ((method === 'PATCH' || method === 'DELETE') && pathname.startsWith('/api/admin/artists/')) {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const id = pathname.slice('/api/admin/artists/'.length);
      const db = await readStore(env);
      if (method === 'DELETE') {
        const before = db.artist_accounts.length;
        db.artist_accounts = db.artist_accounts.filter((a) => a.id !== id);
        if (db.artist_accounts.length === before) return json({ error: 'Artist account not found.' }, 404);
        db.artist_submissions = db.artist_submissions.filter((s) => s.artistId !== id);
        await writeStore(env, db);
        return json({ ok: true });
      }
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const artist = db.artist_accounts.find((a) => a.id === id);
      if (!artist) return json({ error: 'Artist account not found.' }, 404);
      if (body.accountStatus === 'active' || body.accountStatus === 'suspended') {
        artist.accountStatus = body.accountStatus;
      }
      if (typeof body.adminDashboardNote === 'string') {
        artist.adminDashboardNote = cleanStr(body.adminDashboardNote, 500) || undefined;
      }
      if (typeof body.stageName === 'string' && cleanStr(body.stageName, 120)) {
        artist.stageName = cleanStr(body.stageName, 120);
      }
      await writeStore(env, db);
      return json({ ok: true, artist: sanitizeArtistProfile(artist) });
    }

    if (method === 'PATCH' && pathname.startsWith('/api/admin/withdrawals/')) {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const id = pathname.slice('/api/admin/withdrawals/'.length);
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const status = cleanStr(body.status, 30) as WithdrawalStatus;
      if (!['pending', 'approved', 'completed', 'declined'].includes(status)) {
        return json({ error: 'Invalid withdrawal status.' }, 400);
      }
      const db = await readStore(env);
      const target = db.withdrawal_requests.find((w) => w.id === id);
      if (!target) return json({ error: 'Withdrawal request not found.' }, 404);
      const creator = db.creator_accounts.find((c) => c.id === target.creatorId);

      target.status = status;
      if (typeof body.adminNote === 'string') target.adminNote = cleanStr(body.adminNote, 400) || undefined;
      if (typeof body.transactionRef === 'string') target.transactionRef = cleanStr(body.transactionRef, 120) || undefined;
      target.updatedAt = new Date().toISOString();

      if (status === 'completed' && !target.payoutRecorded && creator) {
        creator.paidOutUsd = Number((creator.paidOutUsd + target.amountUsd).toFixed(2));
        db.payouts.push({
          id: crypto.randomUUID(),
          referenceId: target.referenceId,
          creatorId: creator.id,
          creatorStageName: creator.stageName,
          amountUsd: target.amountUsd,
          payoutDateLabel: target.payoutCycleLabel || getNext26thPayoutInfo().nextPayoutLabel,
          method: formatWithdrawalMethodSummary(target),
          status: 'paid',
          createdAt: new Date().toISOString(),
        });
        target.payoutRecorded = true;
      } else if (status !== 'completed' && target.payoutRecorded && creator) {
        creator.paidOutUsd = Number(Math.max(0, creator.paidOutUsd - target.amountUsd).toFixed(2));
        db.payouts = db.payouts.filter((p) => p.referenceId !== target.referenceId);
        target.payoutRecorded = false;
      }

      await writeStore(env, db);
      return json({ ok: true, withdrawal: target });
    }

    if ((method === 'PATCH' || method === 'DELETE') && pathname.startsWith('/api/admin/contact-messages/')) {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const id = pathname.slice('/api/admin/contact-messages/'.length);
      const db = await readStore(env);
      if (method === 'DELETE') {
        const before = db.contact_messages.length;
        db.contact_messages = db.contact_messages.filter((m) => m.id !== id);
        if (db.contact_messages.length === before) return json({ error: 'Contact message not found.' }, 404);
        await writeStore(env, db);
        return json({ ok: true });
      }
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const target = db.contact_messages.find((m) => m.id === id);
      if (!target) return json({ error: 'Contact message not found.' }, 404);
      const status = typeof body.status === 'string' ? cleanStr(body.status, 30) : undefined;
      if (status && !['received', 'replied', 'archived'].includes(status)) {
        return json({ error: 'Invalid contact message status.' }, 400);
      }
      if (status) {
        target.status = status as 'received' | 'replied' | 'archived';
        if (status === 'replied') target.repliedAt = new Date().toISOString();
      }
      if (typeof body.adminNote === 'string') target.adminNote = cleanStr(body.adminNote, 500) || undefined;
      await writeStore(env, db);
      return json({ ok: true, message: target });
    }

    if ((method === 'PATCH' || method === 'DELETE') && pathname.startsWith('/api/admin/newsletter/')) {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const id = pathname.slice('/api/admin/newsletter/'.length);
      const db = await readStore(env);
      if (method === 'DELETE') {
        const before = db.newsletter_subscribers.length;
        db.newsletter_subscribers = db.newsletter_subscribers.filter((s) => s.id !== id);
        if (db.newsletter_subscribers.length === before) return json({ error: 'Subscriber not found.' }, 404);
        await writeStore(env, db);
        return json({ ok: true });
      }
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const target = db.newsletter_subscribers.find((s) => s.id === id);
      if (!target) return json({ error: 'Subscriber not found.' }, 404);
      const status = typeof body.status === 'string' ? cleanStr(body.status, 30) : undefined;
      if (status && !['subscribed', 'replied'].includes(status)) {
        return json({ error: 'Invalid subscriber status.' }, 400);
      }
      if (status) target.status = status as 'subscribed' | 'replied';
      if (typeof body.adminNote === 'string') target.adminNote = cleanStr(body.adminNote, 500) || undefined;
      await writeStore(env, db);
      return json({ ok: true, subscriber: target });
    }

    if ((method === 'PATCH' || method === 'DELETE') && pathname.startsWith('/api/admin/inquiries/')) {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const rest = pathname.slice('/api/admin/inquiries/'.length).split('/');
      const kind = rest[0] as 'collaboration' | 'partner' | 'sponsor';
      const id = rest[1] || '';
      if (!['collaboration', 'partner', 'sponsor'].includes(kind) || !id) {
        return json({ error: 'Invalid inquiry path.' }, 400);
      }
      const db = await readStore(env);
      if (method === 'DELETE') {
        let deleted = false;
        if (kind === 'collaboration') {
          const b = db.collaboration_requests.length;
          db.collaboration_requests = db.collaboration_requests.filter((i) => i.id !== id);
          deleted = db.collaboration_requests.length < b;
        } else if (kind === 'partner') {
          const b = db.industry_partners.length;
          db.industry_partners = db.industry_partners.filter((i) => i.id !== id);
          deleted = db.industry_partners.length < b;
        } else {
          const b = db.sponsorship_inquiries.length;
          db.sponsorship_inquiries = db.sponsorship_inquiries.filter((i) => i.id !== id);
          deleted = db.sponsorship_inquiries.length < b;
        }
        if (!deleted) return json({ error: 'Inquiry not found.' }, 404);
        await writeStore(env, db);
        return json({ ok: true });
      }
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const status = cleanStr(body.status, 30) as ReviewStatus;
      if (!['pending_review', 'approved', 'rejected'].includes(status)) {
        return json({ error: 'Invalid status.' }, 400);
      }
      const list =
        kind === 'collaboration'
          ? db.collaboration_requests
          : kind === 'partner'
            ? db.industry_partners
            : db.sponsorship_inquiries;
      const target = list.find((item) => item.id === id);
      if (!target) return json({ error: 'Inquiry not found.' }, 404);
      target.status = status;
      if (typeof body.adminNote === 'string') target.adminNote = cleanStr(body.adminNote, 400);
      await writeStore(env, db);
      return json({ ok: true, inquiry: target });
    }

    if (method === 'POST' && pathname.startsWith('/api/admin/payouts/')) {
      const auth = await authenticateRequest(request, env, ['admin']);
      if (auth instanceof Response) return auth;
      const creatorId = pathname.slice('/api/admin/payouts/'.length);

      const db = await readStore(env);
      const creator = db.creator_accounts.find((c) => c.id === creatorId);
      if (!creator) return json({ error: 'Creator account not found.' }, 404);

      const creatorPosts = db.creator_posts.filter((p) => p.creatorId === creatorId);
      const balances = computeCreatorBalances(creator, creatorPosts, db.withdrawal_requests);
      const amountDue = balances.availableToWithdrawUsd;
      if (amountDue <= 0) {
        return json({ error: 'No available unpaid balance due for this creator.' }, 400);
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
      await writeStore(env, db);

      return json({ ok: true, payout }, 201);
    }

    // ==================== PUBLIC INQUIRIES ====================

    if (method === 'POST' && pathname === '/api/collaborations') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const creatorId = cleanStr(body.creatorId, 100);
      const creatorName = cleanStr(body.creatorName, 120);
      const requesterName = cleanStr(body.requesterName, 120);
      const requesterEmail = cleanStr(body.requesterEmail, 160);
      const requesterOrganization = cleanStr(body.requesterOrganization, 160);
      const country = cleanStr(body.country, 100);
      const collaborationFormat = cleanStr(body.collaborationFormat, 160);
      const campaignBrief = cleanStr(body.campaignBrief, 2000);
      const proposedTimeline = cleanStr(body.proposedTimeline, 160);
      const proposedBudget = cleanStr(body.proposedBudget, 120);

      if (!creatorId || !creatorName || !requesterName || !EMAIL_REGEX.test(requesterEmail) || !campaignBrief) {
        return json({ error: 'Please complete your name, valid email, selected profile, and campaign brief.' }, 400);
      }

      const db = await readStore(env);
      const referenceId = makeRef('COL');
      const createdAt = new Date().toISOString();
      db.collaboration_requests.push({
        id: crypto.randomUUID(),
        referenceId,
        creatorId,
        creatorName,
        requesterName,
        requesterEmail,
        requesterOrganization,
        country,
        collaborationFormat,
        campaignBrief,
        proposedTimeline,
        proposedBudget,
        status: 'pending_review',
        createdAt,
      });
      await writeStore(env, db);
      return json(
        {
          ok: true,
          referenceId,
          createdAt,
          status: 'pending_review',
          message:
            'Collaboration inquiry submitted for manual review. VYBZ will verify availability, deliverables, agreement, and negotiated rate before any confirmation.',
        },
        201,
      );
    }

    if (method === 'POST' && pathname === '/api/partners') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const organizationName = cleanStr(body.organizationName, 160);
      const website = cleanStr(body.website, 300);
      const contactPerson = cleanStr(body.contactPerson, 120);
      const email = cleanStr(body.email, 160);
      const country = cleanStr(body.country, 100);
      const organizationType = cleanStr(body.organizationType, 120);
      const proposedCollaboration = cleanStr(body.proposedCollaboration, 2000);
      const additionalInfo = cleanStr(body.additionalInfo, 2000);

      if (!organizationName || !contactPerson || !EMAIL_REGEX.test(email) || !country || !organizationType || !proposedCollaboration) {
        return json({ error: 'Please complete all required organization, contact, and collaboration proposal fields.' }, 400);
      }
      if (website && !isValidHttpUrl(website)) {
        return json({ error: 'If provided, website URL must begin with http:// or https://.' }, 400);
      }

      const db = await readStore(env);
      const referenceId = makeRef('PRT');
      const createdAt = new Date().toISOString();
      db.industry_partners.push({
        id: crypto.randomUUID(),
        referenceId,
        organizationName,
        website,
        contactPerson,
        email,
        country,
        organizationType,
        proposedCollaboration,
        additionalInfo,
        status: 'pending_review',
        createdAt,
      });
      await writeStore(env, db);
      return json(
        { ok: true, referenceId, createdAt, status: 'pending_review', message: 'Industry partnership inquiry recorded for review.' },
        201,
      );
    }

    if (method === 'POST' && pathname === '/api/sponsors') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const companyName = cleanStr(body.companyName, 160);
      const contactPerson = cleanStr(body.contactPerson, 120);
      const email = cleanStr(body.email, 160);
      const country = cleanStr(body.country, 100);
      const programme = cleanStr(body.programme, 160);
      const proposedBudget = cleanStr(body.proposedBudget, 120);
      const message = cleanStr(body.message, 2000);

      if (!companyName || !contactPerson || !EMAIL_REGEX.test(email) || !country || !programme || !message) {
        return json({ error: 'Please complete all required brand, contact, programme, and message fields.' }, 400);
      }

      const db = await readStore(env);
      const referenceId = makeRef('SPN');
      const createdAt = new Date().toISOString();
      db.sponsorship_inquiries.push({
        id: crypto.randomUUID(),
        referenceId,
        companyName,
        contactPerson,
        email,
        country,
        programme,
        proposedBudget,
        message,
        status: 'pending_review',
        createdAt,
      });
      await writeStore(env, db);
      return json(
        { ok: true, referenceId, createdAt, status: 'pending_review', message: 'Sponsorship inquiry recorded for partnership team review.' },
        201,
      );
    }

    if (method === 'POST' && pathname === '/api/contact') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);

      const inquiryType = cleanStr(body.inquiryType, 100);
      const fullName = cleanStr(body.fullName, 120);
      const email = cleanStr(body.email, 160);
      const organizationOrRole = cleanStr(body.organizationOrRole, 160);
      const whatsapp = cleanStr(body.whatsapp, 60);
      const subject = cleanStr(body.subject, 200);
      const message = cleanStr(body.message, 2500);

      if (!inquiryType || !fullName || !EMAIL_REGEX.test(email) || !subject || !message) {
        return json({ error: 'Please select an inquiry category and complete your name, valid email, subject, and message.' }, 400);
      }

      const db = await readStore(env);
      const referenceId = makeRef('MSG');
      const createdAt = new Date().toISOString();
      db.contact_messages.push({
        id: crypto.randomUUID(),
        referenceId,
        inquiryType,
        fullName,
        email,
        organizationOrRole,
        whatsapp: whatsapp || undefined,
        subject,
        message,
        status: 'received',
        createdAt,
      });
      await writeStore(env, db);
      return json(
        {
          ok: true,
          referenceId,
          createdAt,
          status: 'received',
          message: 'Your inquiry has been recorded. Our team will respond via your provided email.',
        },
        201,
      );
    }

    if (method === 'POST' && pathname === '/api/newsletter') {
      const body = await readJsonBody(request);
      if (!body) return json({ error: 'Invalid JSON request.' }, 400);
      const email = cleanStr(body.email, 160).toLowerCase();
      const name = cleanStr(body.name, 120);
      const source = cleanStr(body.source, 60) || 'footer';
      if (!EMAIL_REGEX.test(email)) {
        return json({ error: 'Please enter a valid email address.' }, 400);
      }

      const db = await readStore(env);
      const existing = db.newsletter_subscribers.find((s) => s.email.toLowerCase() === email);
      if (existing) {
        if (name && !existing.name) {
          existing.name = name;
          await writeStore(env, db);
        }
        return json(
          {
            ok: true,
            referenceId: existing.referenceId,
            createdAt: existing.createdAt,
            message: 'You are already subscribed to VYBZ NETWORK updates.',
          },
          201,
        );
      }
      const createdAt = new Date().toISOString();
      const referenceId = makeRef('NWS');
      db.newsletter_subscribers.push({
        id: crypto.randomUUID(),
        referenceId,
        email,
        name: name || undefined,
        source,
        status: 'subscribed',
        createdAt,
      });
      await writeStore(env, db);
      return json(
        {
          ok: true,
          referenceId,
          createdAt,
          message: 'Subscribed! Welcome to VYBZ NETWORK updates.',
        },
        201,
      );
    }

    return json({ error: 'API route not found.' }, 404);
  },
};
