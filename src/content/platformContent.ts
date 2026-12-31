import { RoutePath, SiteContentConfig } from '../types/platform';

export interface PageMeta {
  title: string;
  description: string;
}

export const DEFAULT_SITE_CONFIG: SiteContentConfig = {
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
  featuredSectionTitle: 'Featured Creator Showcase',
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

export const ROUTE_META: Record<RoutePath | '404', PageMeta> = {
  '/': {
    title: 'VYBZ NETWORK – We Make Music Travel | African Creator Economy',
    description:
      'Connecting African music, creators, brands and opportunities. Create your Creator or Artist account, verify links, and track live counts.',
  },
  '/artists': {
    title: 'For Artists – Submit Content Links & Live Counts | VYBZ NETWORK',
    description:
      'Create your Artist account, submit your music or content link for 15-minute to 24-hour Admin review, and track live counts once approved.',
  },
  '/creator-network': {
    title: 'Creator Network – Account, Profile & Live Earnings | VYBZ NETWORK',
    description:
      'Create your VYBZ Creator account, view your profile dashboard, post content links, track live counts and earnings, and get paid every 26th of the month.',
  },
  '/featured-creators': {
    title: 'Featured Creators Marketplace – Request Collaborations | VYBZ NETWORK',
    description:
      'Discover illustrative featured creator profiles and submit collaboration requests for manual availability, scope, and rate review.',
  },
  '/industry-partners': {
    title: 'Industry Partners – Labels, Distributors & Publishers | VYBZ NETWORK',
    description:
      'Partner with VYBZ NETWORK across creator discovery, release promotion, talent development, and industry music campaigns.',
  },
  '/sponsorship': {
    title: 'Sponsor the Next Generation – Brand Programmes | VYBZ NETWORK',
    description:
      'Sponsor African creators and emerging music through five structured brand and institutional programmes with transparent reporting.',
  },
  '/support-african-creators': {
    title: 'Support African Creators – Creator Opportunity Fund | VYBZ NETWORK',
    description:
      'Learn about the VYBZ Creator Opportunity Fund, voluntary community support areas, and transparent pre-launch financial governance.',
  },
  '/about': {
    title: 'About Us – African Creator & Music Network | VYBZ NETWORK',
    description:
      'Discover VYBZ NETWORK’s mission to help African artists grow, help creators earn fairly, and connect the music industry across borders.',
  },
  '/contact': {
    title: 'Contact – Artists, Creators, Partners & Sponsors | VYBZ NETWORK',
    description:
      'Reach VYBZ NETWORK for business, artist, creator, partnership, or sponsorship inquiries.',
  },
  '/admin': {
    title: 'Admin Console – Review Links, Live Counts & Payouts | VYBZ NETWORK',
    description:
      'VYBZ NETWORK Admin dashboard to review Artist and Creator links, approve live counting, inspect accounts, and process 26th-of-month payouts.',
  },
  '/app': {
    title: 'VYBZ Social – Connect, Share Music & Grow | VYBZ NETWORK',
    description:
      'Official VYBZ NETWORK social networking app for African artists, creators, groups, stories, messaging, and live music opportunities.',
  },
  '404': {
    title: 'Page Not Found – VYBZ NETWORK',
    description: 'The requested VYBZ NETWORK page could not be found.',
  },
};

export const SPONSORSHIP_PROGRAMMES = [
  {
    id: 'creator-opportunity-fund',
    number: '01',
    title: 'Creator Opportunity Fund',
    summary: 'Supports direct payment for approved creator campaign work across the network.',
    beneficiaries: 'Vetted emerging and mid-tier African digital creators.',
    activities: 'Funded campaign briefs, verified deliverables, and fair transparent stipends.',
  },
  {
    id: 'emerging-artist-campaign',
    number: '02',
    title: 'Emerging Artist Campaign',
    summary: 'Helps independent artists access structured creator promotion for their music releases.',
    beneficiaries: 'Independent African recording artists without major label marketing budgets.',
    activities: 'Subsidized campaign coordination, creative briefing, and rollout reporting.',
  },
  {
    id: 'dance-challenge-sponsor',
    number: '03',
    title: 'Dance Challenge Sponsor',
    summary: 'Supports music movement challenges and transparent creator rewards.',
    beneficiaries: 'Choreographers, dancers, and participating music communities.',
    activities: 'Coordinated challenge launches, clear eligibility rules, and milestone rewards.',
  },
  {
    id: 'creator-development',
    number: '04',
    title: 'Creator Development',
    summary: 'Supports practical training, production equipment access, and professional readiness.',
    beneficiaries: 'Aspiring digital storytellers, video editors, and creative youth.',
    activities: 'Skills workshops, lighting/audio starter kits, and portfolio mentorship.',
  },
  {
    id: 'country-campaign-sponsor',
    number: '05',
    title: 'Country Campaign Sponsor',
    summary: 'Supports creators and music promotion initiatives in a targeted African country.',
    beneficiaries: 'Local creative ecosystems within a sponsor-designated country.',
    activities: 'Country-focused creator onboarding, regional music campaigns, and impact summaries.',
  },
];

export const PLATFORM_ARCHITECTURE_PHASES = [
  {
    phase: 'Phase 1',
    status: 'Completed',
    title: 'Foundation & Public Platform',
    items: [
      'Public platform experience across core stakeholder portals',
      'Featured Creator showcase and collaboration review requests',
      'Industry partner, sponsorship, and routed contact workflows',
    ],
  },
  {
    phase: 'Phase 2',
    status: 'Current release',
    title: 'Accounts, Review & Live Counts',
    items: [
      'Creator & Artist accounts with personal profile dashboards',
      '15-minute to 24-hour Admin review queue before live counting starts',
      'Admin oversight across posts, links, live view counts & 26th-of-month payouts',
    ],
  },
  {
    phase: 'Phase 3',
    status: 'Planned',
    title: 'Country Networks & API Sync',
    items: [
      'Country-based creator hubs across Africa',
      'Automated platform analytics webhook integrations',
      'Multi-territory release tracking dashboards',
    ],
  },
  {
    phase: 'Phase 4',
    status: 'Planned',
    title: 'Opportunity Fund & Governance',
    items: [
      'Audited financial reporting for the Creator Opportunity Fund',
      'Dedicated sponsor reporting portals and verified impact ledgers',
      'Compliant philanthropic & community contribution rails once legally established',
    ],
  },
];

export const CONTACT_PLACEHOLDERS = {
  email: 'hello@vybznetwork.com',
  partnershipsEmail: 'partners@vybznetwork.com',
  whatsapp: '+[Country Code] [Official WhatsApp Number Placeholder]',
  socials: [
    { platform: 'Instagram', handle: '@[vybznetwork_handle_placeholder]' },
    { platform: 'TikTok', handle: '@[vybznetwork_handle_placeholder]' },
    { platform: 'YouTube', handle: '@[vybznetwork_handle_placeholder]' },
    { platform: 'X (Twitter)', handle: '@[vybznetwork_handle_placeholder]' },
    { platform: 'LinkedIn', handle: 'VYBZ NETWORK [Official Page Placeholder]' },
  ],
};

export const AFRICAN_COUNTRIES = [
  'Tanzania',
  'Kenya',
  'Uganda',
  'Nigeria',
  'Ghana',
  'South Africa',
  'Rwanda',
  'Cameroon',
  'Côte d’Ivoire',
  'Senegal',
  'Ethiopia',
  'Democratic Republic of the Congo',
  'Zambia',
  'Zimbabwe',
  'Morocco',
  'Egypt',
  'Angola',
  'Mozambique',
  'Botswana',
  'Namibia',
  'Malawi',
  'Other African Country',
  'Diaspora / International',
];

export const SAMPLE_FEATURED_CREATORS = [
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
