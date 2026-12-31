import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Calculator,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  Database,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Mail,
  MessageSquare,
  Music2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Shield,
  Star,
  Trash2,
  Trophy,
  Upload,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { AdminSocialModerationPanel } from '../components/admin/AdminSocialModerationPanel';
import {
  AdminSectionPost,
  AffiliationWithdrawalItem,
  ArtistProfile,
  ArtistSubmissionItem,
  CategoryItem,
  ChatUnlockRequestItem,
  CreatorPostItem,
  CreatorProfile,
  HomepageBannerItem,
  MediaAssetItem,
  NewsletterSubscriberItem,
  PackageAccentTone,
  PackageChatOverrideMode,
  PackageOrderItem,
  PackageOrderStatus,
  PackagePaymentMethodConfig,
  PackagePlanItem,
  PackageTierId,
  PayoutItem,
  PayoutScheduleInfo,
  PostPublishStatus,
  PostQualityRating,
  PublicCreatorProfile,
  ReviewStatus,
  RoutePath,
  SectionTarget,
  SecurityAuditLogItem,
  SiteContentConfig,
  SitePagesConfig,
  SlideVerificationStatus,
  SoundCampaignItem,
  SoundCampaignStatus,
  WinnerPostItem,
  WithdrawalRequestItem,
  WithdrawalStatus,
} from '../types/platform';
import { DEFAULT_SITE_CONFIG } from '../content/platformContent';
import { VerifiedBadge } from '../components/VerifiedBadge';

interface AdminPageProps {
  token: string | null;
  onAuthToken: (token: string | null) => void;
  onSiteContentUpdated?: () => void;
}

interface AdminOverviewData {
  persistence?: {
    mode: 'supabase' | 'local_fallback';
    supabaseConfigured: boolean;
    supabaseSchemaReady?: boolean;
    diagnosticReason?: string;
    hasSupabaseUrl: boolean;
    hasSupabaseAnonKey: boolean;
    hasSupabaseServiceRoleKey: boolean;
    mediaBucket: string;
  };
  siteConfig: SiteContentConfig;
  categories?: CategoryItem[];
  mediaAssets?: MediaAssetItem[];
  homepageBanners?: HomepageBannerItem[];
  sectionPosts: AdminSectionPost[];
  featuredCreators?: PublicCreatorProfile[];
  securityLogs?: SecurityAuditLogItem[];
  payoutSchedule: PayoutScheduleInfo;
  summary: {
    totalCreators: number;
    pendingCreatorVerifications?: number;
    verifiedCreatorsCount?: number;
    totalArtists: number;
    pendingArtistLinks: number;
    approvedArtistLinks: number;
    pendingCreatorPosts: number;
    approvedCreatorPosts: number;
    pendingWithdrawals: number;
    pendingWithdrawalsTotalUsd: number;
    collaborationRequests: number;
    partnerInquiries: number;
    sponsorInquiries: number;
    contactMessages: number;
    unreadContactMessages: number;
    newsletterSubscribers: number;
    totalReferrals?: number;
    pendingAffiliationWithdrawals?: number;
    pendingChatUnlocks?: number;
    pendingPackageOrders?: number;
    paidPackageMembersCount?: number;
    activeSoundCampaigns?: number;
    pendingSoundCampaigns?: number;
    publishedWinners?: number;
  };
  soundCampaigns?: SoundCampaignItem[];
  winners?: WinnerPostItem[];
  artistSubmissions: ArtistSubmissionItem[];
  creatorPosts: CreatorPostItem[];
  creators: (CreatorProfile & {
    postCount: number;
    liveViews: number;
    postEarningsUsd: number;
    grossBeforeFeeUsd?: number;
    platformFeePercent?: number;
    platformFeeUsd?: number;
    grossEarningsUsd: number;
    pendingBalanceUsd: number;
    pendingWithdrawalsUsd: number;
    availableToWithdrawUsd: number;
  })[];
  artists: (ArtistProfile & {
    submissionCount: number;
    liveViews: number;
  })[];
  payouts: PayoutItem[];
  withdrawalRequests: WithdrawalRequestItem[];
  affiliationWithdrawals?: AffiliationWithdrawalItem[];
  chatUnlockRequests?: ChatUnlockRequestItem[];
  chatPaymentInstructions?: string;
  packagePlans?: PackagePlanItem[];
  packageOrders?: PackageOrderItem[];
  packagePaymentInstructions?: string;
  packagePaymentMethods?: PackagePaymentMethodConfig[];
  newsletterSubscribers: NewsletterSubscriberItem[];
  collaborationRequests: Array<{
    id: string;
    referenceId: string;
    creatorName: string;
    requesterName: string;
    requesterEmail: string;
    requesterOrganization: string;
    collaborationFormat: string;
    campaignBrief: string;
    status: ReviewStatus;
    adminNote?: string;
    createdAt: string;
  }>;
  industryPartners: Array<{
    id: string;
    referenceId: string;
    organizationName: string;
    contactPerson: string;
    email: string;
    organizationType: string;
    proposedCollaboration: string;
    status: ReviewStatus;
    adminNote?: string;
    createdAt: string;
  }>;
  sponsorshipInquiries: Array<{
    id: string;
    referenceId: string;
    companyName: string;
    contactPerson: string;
    email: string;
    programme: string;
    proposedBudget: string;
    message: string;
    status: ReviewStatus;
    adminNote?: string;
    createdAt: string;
  }>;
  contactMessages: Array<{
    id: string;
    referenceId: string;
    inquiryType: string;
    fullName: string;
    email: string;
    organizationOrRole?: string;
    whatsapp?: string;
    subject: string;
    message: string;
    status: 'received' | 'replied' | 'archived';
    adminNote?: string;
    repliedAt?: string;
    createdAt: string;
  }>;
}

interface LinkMetricsResult {
  ok: boolean;
  url: string;
  normalizedUrl: string;
  platform: string;
  videoId?: string;
  title?: string;
  authorName?: string;
  thumbnailUrl?: string;
  viewCount: number | null;
  viewsAvailable: boolean;
  source: string;
  fetchedAt: string;
  message: string;
}

type AdminTab =
  | 'sounds_winners'
  | 'artist_links'
  | 'creator_posts'
  | 'withdrawals'
  | 'packages'
  | 'site_cms'
  | 'creators'
  | 'artists'
  | 'inquiries'
  | 'security';

type InspectorCollectionKey =
  | 'artistSubmissions'
  | 'creatorPosts'
  | 'creators'
  | 'artists'
  | 'withdrawalRequests'
  | 'payouts'
  | 'sectionPosts'
  | 'homepageBanners'
  | 'featuredCreators'
  | 'categories'
  | 'mediaAssets'
  | 'contactMessages'
  | 'newsletterSubscribers'
  | 'sponsorshipInquiries'
  | 'industryPartners'
  | 'collaborationRequests'
  | 'securityLogs';

type PageEditorKey = keyof SitePagesConfig;

const SECTION_LABELS: { value: SectionTarget; label: string }[] = [
  { value: 'home', label: 'Home Page' },
  { value: 'artists', label: 'For Artists' },
  { value: 'creator-network', label: 'Creator Network' },
  { value: 'featured-creators', label: 'Featured Creators' },
  { value: 'industry-partners', label: 'Industry Partners' },
  { value: 'sponsorship', label: 'Sponsorship' },
  { value: 'support-african-creators', label: 'Support African Creators' },
  { value: 'about', label: 'About Us' },
  { value: 'contact', label: 'Contact' },
];

const PAGE_EDITOR_LABELS: { key: PageEditorKey; label: string }[] = [
  { key: 'artists', label: 'For Artists' },
  { key: 'creatorNetwork', label: 'Creator Network' },
  { key: 'featuredCreators', label: 'Featured Creators' },
  { key: 'industryPartners', label: 'Industry Partners' },
  { key: 'sponsorship', label: 'Sponsorship' },
  { key: 'supportCreators', label: 'Support Creators' },
  { key: 'about', label: 'About Us' },
  { key: 'contact', label: 'Contact' },
];

const CARD_ROUTE_OPTIONS: { value: RoutePath; label: string }[] = [
  { value: '/creator-network', label: '/creator-network' },
  { value: '/artists', label: '/artists' },
  { value: '/featured-creators', label: '/featured-creators' },
  { value: '/industry-partners', label: '/industry-partners' },
  { value: '/sponsorship', label: '/sponsorship' },
  { value: '/support-african-creators', label: '/support-african-creators' },
  { value: '/about', label: '/about' },
  { value: '/contact', label: '/contact' },
];

function mergeLocalSiteConfig(incoming?: Partial<SiteContentConfig>): SiteContentConfig {
  const base = DEFAULT_SITE_CONFIG;
  if (!incoming) return base;
  const incPages = incoming.pages || ({} as Partial<SitePagesConfig>);
  return {
    ...base,
    ...incoming,
    cards: Array.isArray(incoming.cards) && incoming.cards.length > 0 ? incoming.cards : base.cards,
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

function StatusBadge({ status }: { status: ReviewStatus }) {
  if (status === 'approved') {
    return <span className="font-semibold text-[#25F4EE]">Approved</span>;
  }
  if (status === 'rejected') {
    return <span className="font-semibold text-[#FE2C55]">Declined</span>;
  }
  return <span className="font-semibold text-amber-300">Pending Review</span>;
}

export function AdminPage({ token, onAuthToken, onSiteContentUpdated }: AdminPageProps) {
  const [setupStatus, setSetupStatus] = useState<{ configured: boolean; usesEnvSecret: boolean } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('artist_links');
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});
  const [chatInstructionsDraft, setChatInstructionsDraft] = useState('');
  const [chatInstructionsDirty, setChatInstructionsDirty] = useState(false);
  const [savingChatInstructions, setSavingChatInstructions] = useState(false);

  const showSuccess = useCallback((text: string) => {
    setStatusBanner({ type: 'ok', text });
  }, []);

  const showError = useCallback((text: string) => {
    setStatusBanner({ type: 'err', text });
  }, []);

  // Inline editors for Artist Links & Creator Posts
  const [editingArtistId, setEditingArtistId] = useState<string | null>(null);
  const [artistEditForm, setArtistEditForm] = useState({
    songTitle: '',
    platform: '',
    contentLink: '',
    baseViews: '0',
    liveRatePerSec: '0.4',
    objective: '',
    notes: '',
    adminNote: '',
  });

  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postEditForm, setPostEditForm] = useState({
    title: '',
    platform: '',
    contentUrl: '',
    baseViews: '0',
    bonusEarningsUsd: '3',
    liveRatePerSec: '0.5',
    earningPer1kViewsUsd: '1.5',
    songOrCampaign: '',
    notes: '',
    adminNote: '',
    qualityRating: '' as '' | PostQualityRating,
    qualityFeedback: '',
    prizeAwardedUsd: '0',
  });

  // Sound Campaigns & Winners Manager state
  const [newCampaignForm, setNewCampaignForm] = useState({
    title: '',
    artistName: '',
    soundTitle: '',
    tiktokSoundUrl: '',
    coverImageUrl: '',
    accentColor: '#3d281f',
    prizePoolUsd: '600',
    deadlineDays: '14',
    soundsCount: '1',
    brief: '',
    inspirationGuidelines: '',
    isFeatured: true,
    status: 'active' as SoundCampaignStatus,
  });
  const [savingCampaign, setSavingCampaign] = useState(false);

  const [newWinnerForm, setNewWinnerForm] = useState({
    creatorName: '',
    handle: '',
    country: '',
    photoUrl: '',
    campaignTitle: '',
    soundTitle: '',
    videoUrl: '',
    amountWonUsd: '250',
    viewsCount: '50000',
    quote: '',
    isVerified: true,
    isPublished: true,
  });
  const [savingWinner, setSavingWinner] = useState(false);

  // Live Video Link View Checker & Auto-Sync
  const [linkCheckUrl, setLinkCheckUrl] = useState('');
  const [checkingLink, setCheckingLink] = useState(false);
  const [checkedMetrics, setCheckedMetrics] = useState<LinkMetricsResult | null>(null);
  const [applyTarget, setApplyTarget] = useState('');
  const [applyingMetrics, setApplyingMetrics] = useState(false);
  const [syncingRowId, setSyncingRowId] = useState<string | null>(null);
  const [batchSyncing, setBatchSyncing] = useState(false);
  const [autoSyncLive, setAutoSyncLive] = useState(false);
  const [batchSyncSummary, setBatchSyncSummary] = useState<{
    syncedCount: number;
    skippedCount: number;
    failedCount: number;
    results: Array<{
      targetType: string;
      id: string;
      title: string;
      platform: string;
      status: string;
      viewCount: number | null;
      message: string;
    }>;
  } | null>(null);

  // CMS Site Config Editor State
  const [siteForm, setSiteForm] = useState<SiteContentConfig>(DEFAULT_SITE_CONFIG);
  const [siteConfigDirty, setSiteConfigDirty] = useState(false);
  const [savingSiteConfig, setSavingSiteConfig] = useState(false);
  const [activePageKey, setActivePageKey] = useState<PageEditorKey>('artists');
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  // CMS Section Post Creator + Inline Editor State
  const [newPost, setNewPost] = useState<{
    section: SectionTarget;
    badge: string;
    title: string;
    description: string;
    body: string;
    categoryId: string;
    tagsText: string;
    imageUrl: string;
    videoUrl: string;
    linkLabel: string;
    linkUrl: string;
    status: PostPublishStatus;
    isFeatured: boolean;
  }>({
    section: 'home',
    badge: 'Featured Update',
    title: '',
    description: '',
    body: '',
    categoryId: '',
    tagsText: '',
    imageUrl: '',
    videoUrl: '',
    linkLabel: '',
    linkUrl: '',
    status: 'published',
    isFeatured: false,
  });
  const [creatingPost, setCreatingPost] = useState(false);
  const [showPostPreview, setShowPostPreview] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingSectionPostId, setEditingSectionPostId] = useState<string | null>(null);
  const [sectionPostEditForm, setSectionPostEditForm] = useState<{
    section: SectionTarget;
    badge: string;
    title: string;
    description: string;
    body: string;
    categoryId: string;
    tagsText: string;
    imageUrl: string;
    videoUrl: string;
    linkLabel: string;
    linkUrl: string;
    status: PostPublishStatus;
    isFeatured: boolean;
  }>({
    section: 'home',
    badge: '',
    title: '',
    description: '',
    body: '',
    categoryId: '',
    tagsText: '',
    imageUrl: '',
    videoUrl: '',
    linkLabel: '',
    linkUrl: '',
    status: 'published',
    isFeatured: false,
  });

  // Homepage Banners & Media Library State
  const [newBanner, setNewBanner] = useState({
    bannerKey: '',
    eyebrow: '',
    title: '',
    subtitle: '',
    ctaLabel: '',
    ctaUrl: '',
    imageUrl: '',
    videoUrl: '',
    isActive: true,
  });
  const [savingBanner, setSavingBanner] = useState(false);
  const [mediaFilter, setMediaFilter] = useState<'all' | 'image' | 'video'>('all');

  const [editingMediaId, setEditingMediaId] = useState<string | null>(null);
  const [mediaMetaForm, setMediaMetaForm] = useState({ originalFilename: '', altText: '' });

  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [categoryEditForm, setCategoryEditForm] = useState({ name: '', description: '' });

  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bannerEditForm, setBannerEditForm] = useState({
    bannerKey: '',
    eyebrow: '',
    title: '',
    subtitle: '',
    imageUrl: '',
    videoUrl: '',
    ctaLabel: '',
    ctaUrl: '',
    sortOrder: '0',
    isActive: true,
  });

  // Featured Creators Manager State
  const [newFeaturedCreator, setNewFeaturedCreator] = useState({
    name: '',
    primaryRole: 'Dance / Entertainment',
    portraitTone: 'gold' as 'gold' | 'cobalt' | 'ember' | 'stone',
    imageUrl: '',
    portfolioSummary: '',
    categoriesText: '',
    availableFormatsText: '',
    isVerified: true,
  });
  const [creatingFeatured, setCreatingFeatured] = useState(false);
  const [savingFeaturedId, setSavingFeaturedId] = useState<string | null>(null);
  const [removingAllSamples, setRemovingAllSamples] = useState(false);
  const [expandedFeaturedId, setExpandedFeaturedId] = useState<string | null>(null);
  const [featuredDrafts, setFeaturedDrafts] = useState<
    Record<
      string,
      {
        name: string;
        primaryRole: string;
        portraitTone: 'gold' | 'cobalt' | 'ember' | 'stone';
        imageUrl: string;
        isIllustrativeSample: boolean;
        isVerified: boolean;
        portfolioSummary: string;
        categoriesText: string;
        availableFormatsText: string;
        countryLabel: string;
        audienceStatsLabel: string;
        languagesLabel: string;
        previousCampaignsLabel: string;
        safeguardingNote: string;
      }
    >
  >({});

  // Creator Slide Verification State
  const [creatorVerificationFilter, setCreatorVerificationFilter] = useState<
    'all' | SlideVerificationStatus
  >('all');
  const [reviewingVerificationId, setReviewingVerificationId] = useState<string | null>(null);
  const [creatorVerifyNoteDrafts, setCreatorVerifyNoteDrafts] = useState<Record<string, string>>({});

  // 3D Packages & Orders Admin State
  const [packagePlansDraft, setPackagePlansDraft] = useState<PackagePlanItem[]>([]);
  const [packagePlansDirty, setPackagePlansDirty] = useState(false);
  const [packageInstructionsDraft, setPackageInstructionsDraft] = useState('');
  const [packageMethodsDraft, setPackageMethodsDraft] = useState<PackagePaymentMethodConfig[]>([]);
  const [savingPackages, setSavingPackages] = useState(false);
  const [reviewingPackageOrderId, setReviewingPackageOrderId] = useState<string | null>(null);
  const [userPackageDrafts, setUserPackageDrafts] = useState<
    Record<
      string,
      {
        packageId: PackageTierId | '';
        chatOverrideMode: PackageChatOverrideMode;
        platformFeeOverridePercent: string;
      }
    >
  >({});
  const [savingUserPackageKey, setSavingUserPackageKey] = useState<string | null>(null);

  // Admin Password Change State
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [changingPassword, setChangingPassword] = useState(false);

  // Withdrawals Review State
  const [withdrawalFilter, setWithdrawalFilter] = useState<'all' | WithdrawalStatus>('all');
  const [withdrawalTxInputs, setWithdrawalTxInputs] = useState<Record<string, string>>({});
  const [userPasswordDrafts, setUserPasswordDrafts] = useState<Record<string, string>>({});

  // Creator & Artist Control Panel Drafts + Earnings Calculator
  const [creatorDrafts, setCreatorDrafts] = useState<
    Record<
      string,
      {
        manualAdjustmentUsd: string;
        accountStatus: 'active' | 'suspended';
        adminDashboardNote: string;
        payoutMethod: string;
        payoutDetails: string;
      }
    >
  >({});
  const [artistDrafts, setArtistDrafts] = useState<
    Record<
      string,
      {
        accountStatus: 'active' | 'suspended';
        adminDashboardNote: string;
      }
    >
  >({});
  const [editingCreatorProfileId, setEditingCreatorProfileId] = useState<string | null>(null);
  const [creatorProfileForm, setCreatorProfileForm] = useState({
    stageName: '',
    fullName: '',
    email: '',
    country: '',
    city: '',
    whatsapp: '',
    languages: '',
    platformsText: '',
    categoriesText: '',
    bio: '',
    profileLinks: '',
  });
  const [editingArtistProfileId, setEditingArtistProfileId] = useState<string | null>(null);
  const [artistProfileForm, setArtistProfileForm] = useState({
    stageName: '',
    artistName: '',
    email: '',
    country: '',
    phoneOrWhatsapp: '',
    socialLinks: '',
  });
  const [calcForm, setCalcForm] = useState({
    creatorId: '',
    views: '10000',
    ratePer1k: '1.50',
    bonusUsd: '0',
  });

  // Unified Inbox Filter & Search
  const [inboxFilter, setInboxFilter] = useState<
    'all' | 'contact' | 'newsletter' | 'sponsor' | 'partner' | 'collaboration'
  >('all');
  const [inboxSearch, setInboxSearch] = useState('');

  // Security Audit Trail & Full Platform Inspector State
  const [auditSearch, setAuditSearch] = useState('');
  const [auditEventFilter, setAuditEventFilter] = useState('all');
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);
  const [inspectorCollection, setInspectorCollection] =
    useState<InspectorCollectionKey>('artistSubmissions');
  const [inspectorSearch, setInspectorSearch] = useState('');
  const [expandedInspectorId, setExpandedInspectorId] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/admin/setup-status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setSetupStatus(data);
      })
      .catch(() => {
        setSetupStatus({ configured: false, usesEnvSecret: false });
      });
  }, []);

  const fetchOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (res.status === 401 || res.status === 403) {
        onAuthToken(null);
        setOverview(null);
        return;
      }
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        showError((errData as { error?: string }).error || 'Unable to load admin dashboard data.');
        return;
      }
      const data = (await res.json()) as AdminOverviewData;
      setOverview(data);
      if (!siteConfigDirty && data.siteConfig) {
        setSiteForm(mergeLocalSiteConfig(data.siteConfig));
      }
      if (!chatInstructionsDirty && typeof data.chatPaymentInstructions === 'string') {
        setChatInstructionsDraft(data.chatPaymentInstructions);
      }
      if (!packagePlansDirty) {
        if (Array.isArray(data.packagePlans)) {
          setPackagePlansDraft(data.packagePlans);
        }
        if (typeof data.packagePaymentInstructions === 'string') {
          setPackageInstructionsDraft(data.packagePaymentInstructions);
        }
        if (Array.isArray(data.packagePaymentMethods)) {
          setPackageMethodsDraft(data.packagePaymentMethods);
        }
      }
    } catch {
      showError('Network error while refreshing Admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token, onAuthToken, siteConfigDirty, chatInstructionsDirty, packagePlansDirty, showError]);

  useEffect(() => {
    if (!token) {
      setOverview(null);
      return;
    }
    fetchOverview();
    const timer = window.setInterval(fetchOverview, 8000);
    return () => window.clearInterval(timer);
  }, [token, fetchOverview]);

  const uploadAdminMedia = async (
    file: File | undefined,
    uploadKey: string,
    onUrlReady: (url: string) => Promise<void> | void,
    kind: 'image' | 'video' = 'image',
    options?: { skipDefaultToast?: boolean },
  ) => {
    if (!file || !token) return;
    const rawType = (file.type || '').toLowerCase().trim();
    const normalizedType =
      rawType === 'image/jpg' || rawType === 'image/pjpeg'
        ? 'image/jpeg'
        : rawType === 'image/x-png'
          ? 'image/png'
          : rawType;
    const allowedImages = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    const allowedVideos = ['video/mp4', 'video/webm', 'video/quicktime'];
    const allowed = kind === 'video' ? allowedVideos : allowedImages;
    const extAllowed =
      kind === 'video'
        ? /\.(mp4|webm|mov)$/i.test(file.name)
        : /\.(jpe?g|png|webp|gif|jfif)$/i.test(file.name);

    if (normalizedType ? !allowed.includes(normalizedType) && !extAllowed : !extAllowed) {
      showError(
        kind === 'video'
          ? 'Please select an MP4, WebM, or MOV video file.'
          : 'Please select a JPEG, PNG, WebP, or GIF image file.',
      );
      return;
    }
    const maxBytes = kind === 'video' ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
    if (file.size > maxBytes) {
      showError(
        kind === 'video'
          ? 'Video must be 50 MB or smaller.'
          : 'Image must be 10 MB or smaller.',
      );
      return;
    }

    setUploadingKey(uploadKey);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('hint', uploadKey);
      formData.append('kind', kind);

      const data = await new Promise<{
        ok?: boolean;
        imageUrl?: string;
        mediaUrl?: string;
        storageProvider?: string;
        error?: string;
      }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/admin/upload-media');
        xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.upload.onprogress = (evt) => {
          if (evt.lengthComputable && evt.total > 0) {
            setUploadProgress(Math.round((evt.loaded / evt.total) * 100));
          }
        };
        xhr.onload = () => {
          try {
            const parsed = JSON.parse(xhr.responseText || '{}');
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(parsed);
            } else {
              reject(new Error(parsed.error || `Upload failed (${xhr.status}).`));
            }
          } catch {
            reject(new Error('Unexpected server response during upload.'));
          }
        };
        xhr.onerror = () => reject(new Error('Network error while uploading file.'));
        xhr.send(formData);
      });

      const resolvedUrl = data.mediaUrl || data.imageUrl;
      if (!resolvedUrl) {
        throw new Error(data.error || 'Upload did not return a permanent URL.');
      }
      await onUrlReady(resolvedUrl);
      if (!options?.skipDefaultToast) {
        const storageLabel =
          data.storageProvider === 'supabase' ? 'Supabase Storage' : 'persistent server storage';
        showSuccess(
          `Success: ${kind === 'video' ? 'Video' : 'Photo'} uploaded to ${storageLabel}!`,
        );
      }
      fetchOverview();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to upload media file.');
    } finally {
      setUploadingKey(null);
      setUploadProgress(0);
    }
  };

  const uploadAdminImage = (
    file: File | undefined,
    uploadKey: string,
    onUrlReady: (url: string) => Promise<void> | void,
    options?: { skipDefaultToast?: boolean },
  ) => uploadAdminMedia(file, uploadKey, onUrlReady, 'image', options);

  const persistSiteImagePatch = async (patch: Record<string, unknown>, label: string) => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/site-config', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((data as { error?: string }).error || `Unable to save ${label}.`);
      }
      showSuccess(`Success: ${label} uploaded and saved live!`);
      onSiteContentUpdated?.();
      fetchOverview();
    } catch (err) {
      showError(err instanceof Error ? err.message : `Uploaded, but failed to save ${label}.`);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcode.trim().length < 8) {
      setAuthError('Choose an admin password of at least 8 characters.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to set admin password.');
      setSetupStatus({ configured: true, usesEnvSecret: false });
      onAuthToken(data.token);
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to claim admin access.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!passcode.trim()) {
      setAuthError('Enter your admin password.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Invalid admin password.');
      onAuthToken(data.token);
      setPasscode('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!passwordForm.currentPassword.trim()) {
      showError('Enter your current admin password.');
      return;
    }
    if (passwordForm.newPassword.trim().length < 8) {
      showError('New admin password must be at least 8 characters.');
      return;
    }
    if (passwordForm.newPassword.trim() !== passwordForm.confirmPassword.trim()) {
      showError('New password and confirmation do not match.');
      return;
    }
    setChangingPassword(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword.trim(),
          newPassword: passwordForm.newPassword.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update admin password.');
      if (data.token) onAuthToken(data.token);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showSuccess('Success: Admin password changed successfully! Use your new password next time.');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to change admin password.');
    } finally {
      setChangingPassword(false);
    }
  };

  const handleCheckLinkMetrics = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!token || !linkCheckUrl.trim()) {
      showError('Paste a video link (YouTube, Vimeo, Dailymotion, TikTok, etc.) first.');
      return;
    }
    setCheckingLink(true);
    try {
      const res = await fetch('/api/admin/fetch-link-metrics', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: linkCheckUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to inspect video link.');
      setCheckedMetrics(data.metrics);
      if (data.metrics?.viewsAvailable && typeof data.metrics.viewCount === 'number') {
        showSuccess(
          `Live views fetched from ${data.metrics.platform}: ${data.metrics.viewCount.toLocaleString()} views.`,
        );
      } else {
        showSuccess(
          data.metrics?.message || 'Link verified. Platform blocks public automated view counts.',
        );
      }
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to check video link.');
    } finally {
      setCheckingLink(false);
    }
  };

  const handleApplyCheckedMetricsToRow = async () => {
    if (!token || !overview || !checkedMetrics || !applyTarget) return;
    const [kind, rowId] = applyTarget.split(':');
    setApplyingMetrics(true);
    try {
      if (kind === 'artist') {
        const sub = overview.artistSubmissions.find((s) => s.id === rowId);
        if (!sub) throw new Error('Selected artist submission not found.');
        const res = await fetch(`/api/admin/artist-submissions/${sub.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: sub.status === 'pending_review' ? 'approved' : sub.status,
            contentLink: checkedMetrics.normalizedUrl || sub.contentLink,
            platform: checkedMetrics.platform || sub.platform,
            ...(checkedMetrics.viewsAvailable && checkedMetrics.viewCount !== null
              ? { baseViews: checkedMetrics.viewCount, liveRatePerSec: 0 }
              : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to apply live link metrics.');
        showSuccess(
          checkedMetrics.viewsAvailable && checkedMetrics.viewCount !== null
            ? `Applied ${checkedMetrics.viewCount.toLocaleString()} live views to "${sub.songTitle}".`
            : `Updated link for "${sub.songTitle}" (${checkedMetrics.platform}).`,
        );
      } else if (kind === 'post') {
        const post = overview.creatorPosts.find((p) => p.id === rowId);
        if (!post) throw new Error('Selected creator post not found.');
        const res = await fetch(`/api/admin/creator-posts/${post.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            status: post.status === 'pending_review' ? 'approved' : post.status,
            contentUrl: checkedMetrics.normalizedUrl || post.contentUrl,
            platform: checkedMetrics.platform || post.platform,
            ...(checkedMetrics.viewsAvailable && checkedMetrics.viewCount !== null
              ? { baseViews: checkedMetrics.viewCount, liveRatePerSec: 0 }
              : {}),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to apply live link metrics.');
        showSuccess(
          checkedMetrics.viewsAvailable && checkedMetrics.viewCount !== null
            ? `Applied ${checkedMetrics.viewCount.toLocaleString()} live views to "${post.title}".`
            : `Updated link for "${post.title}" (${checkedMetrics.platform}).`,
        );
      }
      fetchOverview();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to apply metrics.');
    } finally {
      setApplyingMetrics(false);
    }
  };

  const handleSyncSingleLink = async (
    targetType: 'artist_submission' | 'creator_post',
    id: string,
    approveIfPending: boolean,
  ) => {
    if (!token) return;
    setSyncingRowId(id);
    try {
      const res = await fetch('/api/admin/sync-link-views', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          targetType,
          id,
          keepLiveRate: false,
          approveIfPending,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.synced) {
        showError(data.error || data.metrics?.message || 'Live view sync unavailable for this link.');
        return;
      }
      const views = typeof data.metrics?.viewCount === 'number' ? data.metrics.viewCount.toLocaleString() : 'updated';
      showSuccess(`Synced live count (${views} views) from ${data.metrics?.platform || 'source'}.`);
      fetchOverview();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Failed to sync link views.');
    } finally {
      setSyncingRowId(null);
    }
  };

  const handleBatchSyncLinks = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (!silent) setBatchSyncing(true);
      try {
        const res = await fetch('/api/admin/sync-link-views', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ targetType: 'all', keepLiveRate: false }),
        });
        const data = await res.json();
        if (!res.ok) {
          if (!silent) showError(data.error || 'Batch link sync failed.');
          return;
        }
        setBatchSyncSummary({
          syncedCount: data.syncedCount ?? 0,
          skippedCount: data.skippedCount ?? 0,
          failedCount: data.failedCount ?? 0,
          results: Array.isArray(data.results) ? data.results : [],
        });
        if (!silent) {
          showSuccess(
            `Live sync complete: ${data.syncedCount ?? 0} synced, ${data.skippedCount ?? 0} skipped (platform blocks auto-count), ${data.failedCount ?? 0} failed.`,
          );
        }
        fetchOverview();
      } catch (err) {
        if (!silent) {
          showError(err instanceof Error ? err.message : 'Batch live sync failed.');
        }
      } finally {
        if (!silent) setBatchSyncing(false);
      }
    },
    [token, fetchOverview, showError, showSuccess],
  );

  useEffect(() => {
    if (!token || !autoSyncLive) return;
    handleBatchSyncLinks(true);
    const intervalId = window.setInterval(() => {
      handleBatchSyncLinks(true);
    }, 30000);
    return () => window.clearInterval(intervalId);
  }, [token, autoSyncLive, handleBatchSyncLinks]);

  const handleReviewArtistLink = async (
    id: string,
    status: ReviewStatus,
    extra?: {
      songTitle?: string;
      platform?: string;
      contentLink?: string;
      baseViews?: number;
      liveRatePerSec?: number;
      objective?: string;
      notes?: string;
      adminNote?: string;
    },
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/artist-submissions/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status,
        adminNote: extra?.adminNote !== undefined ? extra.adminNote : noteInputs[id] || undefined,
        ...extra,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      showSuccess(
        status === 'approved'
          ? 'Success: Artist link updated & live counting active.'
          : status === 'rejected'
            ? 'Success: Artist link declined.'
            : 'Success: Artist link moved to Pending Review.',
      );
      setEditingArtistId(null);
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update artist link.');
    }
  };

  const handleDeleteArtistSubmission = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/artist-submissions/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showSuccess('Success: Artist submission deleted.');
      fetchOverview();
    } else {
      showError('Unable to delete artist submission.');
    }
  };

  const handleReviewCreatorPost = async (
    id: string,
    status: ReviewStatus,
    extra?: {
      title?: string;
      platform?: string;
      contentUrl?: string;
      baseViews?: number;
      bonusEarningsUsd?: number;
      liveRatePerSec?: number;
      earningPer1kViewsUsd?: number;
      songOrCampaign?: string;
      notes?: string;
      adminNote?: string;
      qualityRating?: PostQualityRating;
      qualityFeedback?: string;
      prizeAwardedUsd?: number;
    },
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/creator-posts/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status,
        adminNote: extra?.adminNote !== undefined ? extra.adminNote : noteInputs[id] || undefined,
        ...extra,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      showSuccess(
        status === 'approved'
          ? 'Success: Creator post approved & quality review saved.'
          : status === 'rejected'
            ? 'Success: Creator post declined.'
            : 'Success: Creator post set to Pending Review.',
      );
      setEditingPostId(null);
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update creator post.');
    }
  };

  const handlePromotePostToWinner = async (post: CreatorPostItem) => {
    if (!token) return;
    const amountNum =
      post.prizeAwardedUsd && post.prizeAwardedUsd > 0
        ? post.prizeAwardedUsd
        : Math.max(10, Math.round(post.earningsUsd || 25));
    const res = await fetch(`/api/admin/creator-posts/${post.id}/promote-winner`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        amountWonUsd: amountNum,
        campaignTitle: post.songOrCampaign || post.title,
        soundTitle: post.soundTitle || post.songOrCampaign || 'Featured Sound',
        quote: post.qualityFeedback || '',
      }),
    });
    const data = await res.json();
    if (res.ok) {
      showSuccess(`Published ${post.creatorStageName} as a Paid Sound Winner ($${amountNum})!`);
      fetchOverview();
    } else {
      showError(data.error || 'Could not publish winner post.');
    }
  };

  const handleCreateSoundCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingCampaign(true);
    try {
      const res = await fetch('/api/admin/sound-campaigns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newCampaignForm.title.trim(),
          artistStageName: newCampaignForm.artistName.trim(),
          soundTitle: newCampaignForm.soundTitle.trim(),
          soundUrl: newCampaignForm.tiktokSoundUrl.trim(),
          coverImageUrl: newCampaignForm.coverImageUrl.trim(),
          accentColor: newCampaignForm.accentColor,
          prizePoolUsd: Number(newCampaignForm.prizePoolUsd || 0),
          durationDays: Number(newCampaignForm.deadlineDays || 14),
          soundsCount: Number(newCampaignForm.soundsCount || 1),
          requirements: newCampaignForm.brief.trim(),
          inspirationNotes: newCampaignForm.inspirationGuidelines.trim(),
          isFeatured: newCampaignForm.isFeatured,
          status: newCampaignForm.status,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showSuccess('Sound campaign saved and updated live.');
        setNewCampaignForm({
          title: '',
          artistName: '',
          soundTitle: '',
          tiktokSoundUrl: '',
          coverImageUrl: '',
          accentColor: '#3d281f',
          prizePoolUsd: '600',
          deadlineDays: '14',
          soundsCount: '1',
          brief: '',
          inspirationGuidelines: '',
          isFeatured: true,
          status: 'active',
        });
        fetchOverview();
      } else {
        showError(data.error || 'Could not create sound campaign.');
      }
    } finally {
      setSavingCampaign(false);
    }
  };

  const handleUpdateSoundCampaign = async (
    id: string,
    patch: { status?: SoundCampaignStatus; isFeatured?: boolean; deadlineDays?: number },
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/sound-campaigns/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      showSuccess('Sound campaign updated.');
      fetchOverview();
    } else {
      showError('Unable to update sound campaign.');
    }
  };

  const handleDeleteSoundCampaign = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/sound-campaigns/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showSuccess('Sound campaign deleted.');
      fetchOverview();
    } else {
      showError('Unable to delete sound campaign.');
    }
  };

  const handleCreateWinner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingWinner(true);
    try {
      const res = await fetch('/api/admin/winners', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...newWinnerForm,
          amountWonUsd: Number(newWinnerForm.amountWonUsd || 0),
          viewsCount: Number(newWinnerForm.viewsCount || 0),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        showSuccess('Winner post published to the Winners showcase.');
        setNewWinnerForm({
          creatorName: '',
          handle: '',
          country: '',
          photoUrl: '',
          campaignTitle: '',
          soundTitle: '',
          videoUrl: '',
          amountWonUsd: '250',
          viewsCount: '50000',
          quote: '',
          isVerified: true,
          isPublished: true,
        });
        fetchOverview();
      } else {
        showError(data.error || 'Could not create winner post.');
      }
    } finally {
      setSavingWinner(false);
    }
  };

  const handleToggleWinnerPublish = async (id: string, isPublished: boolean) => {
    if (!token) return;
    const res = await fetch(`/api/admin/winners/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isPublished }),
    });
    if (res.ok) {
      showSuccess(isPublished ? 'Winner published live.' : 'Winner hidden from public feed.');
      fetchOverview();
    } else {
      showError('Unable to update winner visibility.');
    }
  };

  const handleDeleteWinner = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/winners/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showSuccess('Winner post removed.');
      fetchOverview();
    } else {
      showError('Unable to remove winner post.');
    }
  };

  const handleDeleteCreatorPost = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/creator-posts/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showSuccess('Success: Creator post deleted.');
      fetchOverview();
    } else {
      showError('Unable to delete creator post.');
    }
  };

  const handleDeleteAccount = async (type: 'creators' | 'artists', id: string, label: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/${type}/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showSuccess(`Success: Removed account ${label}.`);
      if (type === 'creators') {
        onSiteContentUpdated?.();
      }
      fetchOverview();
    } else {
      showError(`Unable to remove account ${label}.`);
    }
  };

  const handleReviewInquiry = async (
    kind: 'collaboration' | 'partner' | 'sponsor',
    id: string,
    status: ReviewStatus,
    adminNote?: string,
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/inquiries/${kind}/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status,
        adminNote: adminNote !== undefined ? adminNote : noteInputs[`inq-${id}`],
      }),
    });
    if (res.ok) {
      showSuccess(
        `Success: Inquiry saved (${status === 'approved' ? 'Approved' : status === 'rejected' ? 'Declined' : 'Pending Review'}).`,
      );
      fetchOverview();
    } else {
      showError('Unable to update inquiry status.');
    }
  };

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingSiteConfig(true);
    try {
      const payload: SiteContentConfig = {
        ...siteForm,
        sponsorshipHeroImageUrl:
          siteForm.pages?.sponsorship?.imageUrl || siteForm.sponsorshipHeroImageUrl,
      };
      const res = await fetch('/api/admin/site-config', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to save site edits.');
      setSiteForm(mergeLocalSiteConfig(data.siteConfig));
      setSiteConfigDirty(false);
      showSuccess('Success: All website photos, titles, pages, buttons, and copy saved live!');
      onSiteContentUpdated?.();
      fetchOverview();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to save site changes.');
    } finally {
      setSavingSiteConfig(false);
    }
  };

  const handleCreateSectionPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCreatingPost(true);
    try {
      const res = await fetch('/api/admin/section-posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          section: newPost.section,
          badge: newPost.badge,
          title: newPost.title,
          description: newPost.description,
          body: newPost.body,
          categoryId: newPost.categoryId || undefined,
          tags: newPost.tagsText,
          imageUrl: newPost.imageUrl,
          videoUrl: newPost.videoUrl,
          linkLabel: newPost.linkLabel,
          linkUrl: newPost.linkUrl,
          status: newPost.status,
          isActive: newPost.status === 'published',
          isFeatured: newPost.isFeatured,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to save post.');
      const targetSection = newPost.section;
      const savedStatus = newPost.status;
      setNewPost({
        section: 'home',
        badge: 'Featured Update',
        title: '',
        description: '',
        body: '',
        categoryId: '',
        tagsText: '',
        imageUrl: '',
        videoUrl: '',
        linkLabel: '',
        linkUrl: '',
        status: 'published',
        isFeatured: false,
      });
      setShowPostPreview(false);
      showSuccess(
        savedStatus === 'published'
          ? `Success: Post published live to ${targetSection}.`
          : `Success: Post saved as ${savedStatus}.`,
      );
      onSiteContentUpdated?.();
      fetchOverview();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to publish post.');
    } finally {
      setCreatingPost(false);
    }
  };

  const handleSaveSectionPostEdits = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/section-posts/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        section: sectionPostEditForm.section,
        badge: sectionPostEditForm.badge,
        title: sectionPostEditForm.title,
        description: sectionPostEditForm.description,
        body: sectionPostEditForm.body,
        categoryId: sectionPostEditForm.categoryId,
        tags: sectionPostEditForm.tagsText,
        imageUrl: sectionPostEditForm.imageUrl,
        videoUrl: sectionPostEditForm.videoUrl,
        linkLabel: sectionPostEditForm.linkLabel,
        linkUrl: sectionPostEditForm.linkUrl,
        status: sectionPostEditForm.status,
        isActive: sectionPostEditForm.status === 'published',
        isFeatured: sectionPostEditForm.isFeatured,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingSectionPostId(null);
      showSuccess('Success: Section post updated.');
      onSiteContentUpdated?.();
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update section post.');
    }
  };

  const handleToggleSectionPost = async (post: AdminSectionPost) => {
    if (!token) return;
    const nextStatus: PostPublishStatus = post.status === 'published' && post.isActive ? 'draft' : 'published';
    const res = await fetch(`/api/admin/section-posts/${post.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: nextStatus, isActive: nextStatus === 'published' }),
    });
    if (res.ok) {
      showSuccess(
        nextStatus === 'published'
          ? 'Success: Feature published live.'
          : 'Success: Feature moved to Draft (hidden from public site).',
      );
      onSiteContentUpdated?.();
      fetchOverview();
    } else {
      showError('Unable to update post visibility.');
    }
  };

  const handleDeleteSectionPost = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/section-posts/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showSuccess('Success: Post removed (uploaded media assets preserved in Media Library).');
      onSiteContentUpdated?.();
      fetchOverview();
    } else {
      showError('Unable to delete section post.');
    }
  };

  const handleCreateCategory = async () => {
    if (!token || !newCategoryName.trim()) return;
    const res = await fetch('/api/admin/categories', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ name: newCategoryName.trim() }),
    });
    const data = await res.json();
    if (res.ok && data.category) {
      setNewCategoryName('');
      setNewPost((prev) => ({ ...prev, categoryId: data.category.id }));
      showSuccess(`Success: Category "${data.category.name}" created.`);
      fetchOverview();
    } else {
      showError(data.error || 'Unable to create category.');
    }
  };

  const handleSaveCategoryEdits = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/categories/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: categoryEditForm.name,
        description: categoryEditForm.description,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingCategoryId(null);
      showSuccess(`Success: Updated category "${data.category?.name || categoryEditForm.name}".`);
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update category.');
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/categories/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showSuccess('Success: Category deleted.');
      fetchOverview();
    } else {
      showError('Unable to delete category.');
    }
  };

  const handleSaveBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingBanner(true);
    try {
      const res = await fetch('/api/admin/banners', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(newBanner),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to save homepage banner.');
      setNewBanner({
        bannerKey: '',
        eyebrow: '',
        title: '',
        subtitle: '',
        ctaLabel: '',
        ctaUrl: '',
        imageUrl: '',
        videoUrl: '',
        isActive: true,
      });
      showSuccess('Success: Homepage banner saved.');
      onSiteContentUpdated?.();
      fetchOverview();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to save banner.');
    } finally {
      setSavingBanner(false);
    }
  };

  const handleSaveBannerEdits = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/banners/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        bannerKey: bannerEditForm.bannerKey,
        eyebrow: bannerEditForm.eyebrow,
        title: bannerEditForm.title,
        subtitle: bannerEditForm.subtitle,
        imageUrl: bannerEditForm.imageUrl,
        videoUrl: bannerEditForm.videoUrl,
        ctaLabel: bannerEditForm.ctaLabel,
        ctaUrl: bannerEditForm.ctaUrl,
        sortOrder: Number(bannerEditForm.sortOrder) || 0,
        isActive: bannerEditForm.isActive,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingBannerId(null);
      showSuccess('Success: Homepage banner updated.');
      onSiteContentUpdated?.();
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update homepage banner.');
    }
  };

  const handleToggleBanner = async (banner: HomepageBannerItem) => {
    if (!token) return;
    const res = await fetch('/api/admin/banners', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ ...banner, isActive: !banner.isActive }),
    });
    if (res.ok) {
      showSuccess(banner.isActive ? 'Banner paused.' : 'Banner activated live.');
      onSiteContentUpdated?.();
      fetchOverview();
    } else {
      showError('Unable to update banner.');
    }
  };

  const handleDeleteBanner = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/banners/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showSuccess('Banner deleted.');
      onSiteContentUpdated?.();
      fetchOverview();
    } else {
      showError('Unable to delete banner.');
    }
  };

  const handleSaveMediaMeta = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/media/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(mediaMetaForm),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingMediaId(null);
      showSuccess('Success: Media asset details updated.');
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update media metadata.');
    }
  };

  const handleDeleteMediaAsset = async (asset: MediaAssetItem, force = false) => {
    if (!token) return;
    const res = await fetch(`/api/admin/media/${asset.id}${force ? '?force=true' : ''}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      showSuccess('Media asset deleted from storage.');
      fetchOverview();
    } else {
      showError(data.error || 'Cannot delete media asset.');
    }
  };

  const handleCreateFeaturedCreator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCreatingFeatured(true);
    try {
      const categories = newFeaturedCreator.categoriesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const availableFormats = newFeaturedCreator.availableFormatsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const res = await fetch('/api/admin/featured-creators', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newFeaturedCreator.name,
          primaryRole: newFeaturedCreator.primaryRole,
          portraitTone: newFeaturedCreator.portraitTone,
          imageUrl: newFeaturedCreator.imageUrl,
          portfolioSummary: newFeaturedCreator.portfolioSummary,
          isVerified: newFeaturedCreator.isVerified,
          ...(categories.length > 0 ? { categories } : {}),
          ...(availableFormats.length > 0 ? { availableFormats } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to add featured creator.');
      setNewFeaturedCreator({
        name: '',
        primaryRole: 'Dance / Entertainment',
        portraitTone: 'gold',
        imageUrl: '',
        portfolioSummary: '',
        categoriesText: '',
        availableFormatsText: '',
        isVerified: true,
      });
      showSuccess('Success: Featured creator added with photo & description live!');
      onSiteContentUpdated?.();
      fetchOverview();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to add featured creator.');
    } finally {
      setCreatingFeatured(false);
    }
  };

  const handleSaveFeaturedCreator = async (
    creator: PublicCreatorProfile,
    overrideDraft?: {
      name: string;
      primaryRole: string;
      portraitTone: 'gold' | 'cobalt' | 'ember' | 'stone';
      imageUrl: string;
      isIllustrativeSample?: boolean;
      isVerified?: boolean;
      portfolioSummary: string;
      categoriesText: string;
      availableFormatsText: string;
      countryLabel: string;
      audienceStatsLabel: string;
      languagesLabel: string;
      previousCampaignsLabel: string;
      safeguardingNote: string;
    },
  ) => {
    if (!token) return;
    const draft = overrideDraft || featuredDrafts[creator.id] || {
      name: creator.name,
      primaryRole: creator.primaryRole,
      portraitTone: creator.portraitTone || 'gold',
      imageUrl: creator.imageUrl || '',
      isIllustrativeSample: false,
      isVerified: Boolean(creator.isVerified),
      portfolioSummary: creator.portfolioSummary,
      categoriesText: (creator.categories || []).join(', '),
      availableFormatsText: (creator.availableFormats || []).join(', '),
      countryLabel: creator.countryLabel || '',
      audienceStatsLabel: creator.audienceStatsLabel || '',
      languagesLabel: creator.languagesLabel || '',
      previousCampaignsLabel: creator.previousCampaignsLabel || '',
      safeguardingNote: creator.safeguardingNote || '',
    };
    const categories = draft.categoriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const availableFormats = draft.availableFormatsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    setSavingFeaturedId(creator.id);
    try {
      const res = await fetch(`/api/admin/featured-creators/${creator.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: draft.name,
          primaryRole: draft.primaryRole,
          portraitTone: draft.portraitTone,
          imageUrl: draft.imageUrl,
          isIllustrativeSample: Boolean(draft.isIllustrativeSample),
          isVerified: Boolean(draft.isVerified),
          portfolioSummary: draft.portfolioSummary,
          categories,
          availableFormats,
          countryLabel: draft.countryLabel,
          audienceStatsLabel: draft.audienceStatsLabel,
          languagesLabel: draft.languagesLabel,
          previousCampaignsLabel: draft.previousCampaignsLabel,
          safeguardingNote: draft.safeguardingNote,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error((data as { error?: string }).error || 'Unable to update featured creator.');
      }
      setFeaturedDrafts((prev) => {
        const next = { ...prev };
        delete next[creator.id];
        return next;
      });
      showSuccess(`Success: "${draft.name}" saved & live on Homepage Slider and Featured Creators!`);
      onSiteContentUpdated?.();
      fetchOverview();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to update featured creator.');
    } finally {
      setSavingFeaturedId(null);
    }
  };

  const handleDeleteFeaturedCreator = async (creator: PublicCreatorProfile) => {
    if (!token) return;
    const res = await fetch(`/api/admin/featured-creators/${creator.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setFeaturedDrafts((prev) => {
        const next = { ...prev };
        delete next[creator.id];
        return next;
      });
      showSuccess(`Success: Removed ${creator.name} from Featured Creators.`);
      onSiteContentUpdated?.();
      fetchOverview();
    } else {
      showError('Unable to remove featured creator.');
    }
  };

  const handleRemoveAllSampleCreators = async () => {
    if (!token) return;
    const samples = featuredCreatorsList.filter((c) => c.isIllustrativeSample);
    if (samples.length === 0) return;
    setRemovingAllSamples(true);
    try {
      for (const s of samples) {
        await fetch(`/api/admin/featured-creators/${s.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
      }
      setFeaturedDrafts({});
      showSuccess(`Success: Removed ${samples.length} AI sample profile(s).`);
      onSiteContentUpdated?.();
      fetchOverview();
    } catch {
      showError('Unable to remove all AI sample profiles.');
    } finally {
      setRemovingAllSamples(false);
    }
  };

  const handleSettlePayout = async (creatorId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/payouts/${creatorId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      showSuccess(
        `Success: Recorded 26th payout (${data.payout.referenceId}) for $${data.payout.amountUsd.toFixed(2)}.`,
      );
      fetchOverview();
    } else {
      showError(data.error || 'Unable to process payout.');
    }
  };

  const copyToClipboard = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      showSuccess(`Copied ${label}: ${value}`);
    } catch {
      showError(`Copy failed. Please select and copy manually: ${value}`);
    }
  };

  const buildMailtoHref = (email: string, subject: string, body?: string) => {
    const params = new URLSearchParams();
    params.set('subject', subject);
    if (body) params.set('body', body);
    return `mailto:${email}?${params.toString()}`;
  };

  const handleReviewWithdrawal = async (id: string, status: WithdrawalStatus) => {
    if (!token) return;
    const res = await fetch(`/api/admin/withdrawals/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status,
        adminNote: noteInputs[`wd-${id}`] ?? undefined,
        transactionRef: withdrawalTxInputs[id] ?? undefined,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      const label =
        status === 'completed'
          ? 'Completed & Paid (balance updated)'
          : status === 'approved'
            ? 'Approved for 26th payout'
            : status === 'declined'
              ? 'Declined (balance returned to creator)'
              : 'Moved to Pending';
      showSuccess(`Success: Withdrawal ${data.withdrawal?.referenceId || ''} ${label}.`);
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update withdrawal request.');
    }
  };

  const handleReviewAffiliationWithdrawal = async (id: string, status: WithdrawalStatus) => {
    if (!token) return;
    const res = await fetch(`/api/admin/affiliation-withdrawals/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status,
        adminNote: noteInputs[`aff-${id}`] ?? undefined,
        transactionRef: withdrawalTxInputs[`aff-${id}`] ?? undefined,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      showSuccess(
        `Success: Affiliate withdrawal ${data.withdrawal?.referenceId || ''} marked ${status}.`,
      );
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update affiliate withdrawal.');
    }
  };

  const handleReviewChatUnlock = async (
    id: string,
    status: 'pending_admin' | 'approved' | 'declined',
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/chat-unlocks/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status,
        adminNote: noteInputs[`chat-${id}`] ?? undefined,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      showSuccess(
        status === 'approved'
          ? `Approved & unlocked 2-way Paid Chat (${data.request?.referenceId || ''}).`
          : `Updated Paid Chat request (${data.request?.referenceId || ''}) to ${status}.`,
      );
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update Paid Chat unlock request.');
    }
  };

  const handleSaveChatPaymentInstructions = async () => {
    if (!token) return;
    setSavingChatInstructions(true);
    try {
      const res = await fetch('/api/admin/chat-payment-instructions', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ instructions: chatInstructionsDraft }),
      });
      const data = await res.json();
      if (res.ok) {
        setChatInstructionsDirty(false);
        showSuccess('Saved official VYBZ Admin Escrow Chat Payment Instructions.');
        fetchOverview();
      } else {
        showError(data.error || 'Unable to save chat escrow instructions.');
      }
    } finally {
      setSavingChatInstructions(false);
    }
  };

  const handleSavePackageConfig = async () => {
    if (!token) return;
    setSavingPackages(true);
    try {
      const res = await fetch('/api/admin/packages', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          plans: packagePlansDraft,
          paymentInstructions: packageInstructionsDraft,
          paymentMethods: packageMethodsDraft,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPackagePlansDirty(false);
        showSuccess('Saved all 5 Packages, prices, payout splits, features & payment methods!');
        onSiteContentUpdated?.();
        fetchOverview();
      } else {
        showError((data as { error?: string }).error || 'Unable to save package configuration.');
      }
    } finally {
      setSavingPackages(false);
    }
  };

  const handleReviewPackageOrder = async (
    orderId: string,
    status: PackageOrderStatus,
    requesterName: string,
    packageName: string,
  ) => {
    if (!token) return;
    setReviewingPackageOrderId(orderId);
    try {
      const res = await fetch(`/api/admin/package-orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          adminNote: noteInputs[`pkg-${orderId}`] ?? undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError((data as { error?: string }).error || 'Unable to update package order.');
        return;
      }
      if (status === 'approved') {
        showSuccess(
          `Approved ${packageName} for ${requesterName}! Membership & payout split are now LIVE.`,
        );
      } else if (status === 'declined') {
        showSuccess(`Declined package order for ${requesterName}.`);
      } else {
        showSuccess(`Moved package order for ${requesterName} to pending.`);
      }
      fetchOverview();
    } finally {
      setReviewingPackageOrderId(null);
    }
  };

  const handleSaveUserPackageControl = async (
    role: 'creator' | 'artist',
    userId: string,
    stageName: string,
    currentSummary?: CreatorProfile['packageSummary'],
  ) => {
    if (!token) return;
    const key = `${role}:${userId}`;
    const draft = userPackageDrafts[key] || {
      packageId: currentSummary?.hasSelectedPackage ? currentSummary.packageId : '',
      chatOverrideMode: currentSummary?.chatOverrideMode || 'auto',
      platformFeeOverridePercent:
        typeof currentSummary?.platformFeeOverridePercent === 'number'
          ? String(currentSummary.platformFeeOverridePercent)
          : '',
    };
    setSavingUserPackageKey(key);
    try {
      const feeOverrideParsed =
        draft.platformFeeOverridePercent.trim() === ''
          ? null
          : Number(draft.platformFeeOverridePercent);
      const res = await fetch(
        `/api/admin/users/${encodeURIComponent(role)}/${encodeURIComponent(userId)}/package`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            packageId: draft.packageId || null,
            chatOverrideMode: draft.chatOverrideMode,
            platformFeeOverridePercent: Number.isFinite(feeOverrideParsed as number)
              ? feeOverrideParsed
              : null,
          }),
        },
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError((data as { error?: string }).error || 'Unable to update user package control.');
        return;
      }
      showSuccess(`Updated 3D Package & Chat control for ${stageName}.`);
      fetchOverview();
    } finally {
      setSavingUserPackageKey(null);
    }
  };

  const handleAdminResetUserPassword = async (
    role: 'creator' | 'artist',
    id: string,
    label: string,
  ) => {
    if (!token) return;
    const key = `${role}:${id}`;
    const newPassword = (userPasswordDrafts[key] || '').trim();
    if (newPassword.length < 6) {
      showError('New password must be at least 6 characters.');
      return;
    }
    const res = await fetch(`/api/admin/users/${role}/${id}/reset-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ newPassword }),
    });
    const data = await res.json();
    if (res.ok) {
      setUserPasswordDrafts((prev) => ({ ...prev, [key]: '' }));
      showSuccess(`Success: Updated password for ${label}.`);
    } else {
      showError(data.error || 'Unable to reset user password.');
    }
  };

  const handleSaveCreatorControl = async (
    creatorId: string,
    overrideAdjustmentUsd?: number,
  ) => {
    if (!token || !overview) return;
    const base = overview.creators.find((c) => c.id === creatorId);
    if (!base) return;
    const draft = creatorDrafts[creatorId];
    const manualAdjustmentUsd =
      typeof overrideAdjustmentUsd === 'number'
        ? overrideAdjustmentUsd
        : Number(draft?.manualAdjustmentUsd ?? base.manualAdjustmentUsd ?? 0);

    const res = await fetch(`/api/admin/creators/${creatorId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        manualAdjustmentUsd: Number.isFinite(manualAdjustmentUsd) ? manualAdjustmentUsd : 0,
        accountStatus: draft?.accountStatus || base.accountStatus || 'active',
        adminDashboardNote: draft?.adminDashboardNote ?? base.adminDashboardNote ?? '',
        payoutMethod: draft?.payoutMethod ?? base.payoutMethod,
        payoutDetails: draft?.payoutDetails ?? base.payoutDetails,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      showSuccess(`Success: Saved dashboard & earnings control for ${base.stageName}.`);
      onSiteContentUpdated?.();
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update creator account.');
    }
  };

  const handleReviewCreatorVerification = async (
    creatorId: string,
    status: SlideVerificationStatus,
    stageName: string,
  ) => {
    if (!token) return;
    setReviewingVerificationId(creatorId);
    try {
      const note = creatorVerifyNoteDrafts[creatorId];
      const res = await fetch(`/api/admin/creators/${creatorId}/verification`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          ...(note !== undefined ? { note } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showError((data as { error?: string }).error || 'Unable to update creator verification status.');
        return;
      }
      const updatedCreator = (data as { creator?: { verificationNote?: string } }).creator;
      setOverview((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          creators: prev.creators.map((c) =>
            c.id === creatorId
              ? {
                  ...c,
                  isVerified: status === 'approved',
                  slideVerificationStatus: status,
                  accountStatus: status === 'approved' ? 'active' : c.accountStatus,
                  verificationNote:
                    updatedCreator?.verificationNote ??
                    (note !== undefined ? note || undefined : c.verificationNote),
                }
              : c,
          ),
        };
      });
      if (status === 'approved') {
        showSuccess(
          `Verified with Blue Tick! "${stageName}" is now LIVE on the Homepage Slide & Featured Creators.`,
        );
      } else if (status === 'rejected') {
        showSuccess(`"${stageName}" was hidden and marked as Declined.`);
      } else {
        showSuccess(`"${stageName}" is now hidden from the slide (Pending verification).`);
      }
      onSiteContentUpdated?.();
      fetchOverview();
    } catch {
      showError('Unable to update creator verification status right now.');
    } finally {
      setReviewingVerificationId(null);
    }
  };

  const handleSaveArtistControl = async (artistId: string) => {
    if (!token || !overview) return;
    const base = overview.artists.find((a) => a.id === artistId);
    if (!base) return;
    const draft = artistDrafts[artistId];
    const res = await fetch(`/api/admin/artists/${artistId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        accountStatus: draft?.accountStatus || base.accountStatus || 'active',
        adminDashboardNote: draft?.adminDashboardNote ?? base.adminDashboardNote ?? '',
      }),
    });
    const data = await res.json();
    if (res.ok) {
      showSuccess(`Success: Updated dashboard access & message for ${base.stageName}.`);
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update artist account.');
    }
  };

  const handleSaveCreatorProfile = async (creatorId: string) => {
    if (!token) return;
    const platforms = creatorProfileForm.platformsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const categories = creatorProfileForm.categoriesText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await fetch(`/api/admin/creators/${creatorId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        stageName: creatorProfileForm.stageName,
        fullName: creatorProfileForm.fullName,
        email: creatorProfileForm.email,
        country: creatorProfileForm.country,
        city: creatorProfileForm.city,
        whatsapp: creatorProfileForm.whatsapp,
        languages: creatorProfileForm.languages,
        platforms,
        categories,
        bio: creatorProfileForm.bio,
        profileLinks: creatorProfileForm.profileLinks,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingCreatorProfileId(null);
      showSuccess(`Success: Updated creator profile for ${creatorProfileForm.stageName}.`);
      onSiteContentUpdated?.();
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update creator profile.');
    }
  };

  const handleSaveArtistProfile = async (artistId: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/artists/${artistId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        stageName: artistProfileForm.stageName,
        artistName: artistProfileForm.artistName,
        email: artistProfileForm.email,
        country: artistProfileForm.country,
        phoneOrWhatsapp: artistProfileForm.phoneOrWhatsapp,
        socialLinks: artistProfileForm.socialLinks,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setEditingArtistProfileId(null);
      showSuccess(`Success: Updated artist profile for ${artistProfileForm.stageName}.`);
      fetchOverview();
    } else {
      showError(data.error || 'Unable to update artist profile.');
    }
  };

  const handleUpdateContactMessage = async (
    id: string,
    payload: { status?: 'received' | 'replied' | 'archived'; adminNote?: string },
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/contact-messages/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      showSuccess('Success: Contact message updated.');
      fetchOverview();
    } else {
      showError('Unable to update contact message.');
    }
  };

  const handleDeleteContactMessage = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/contact-messages/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showSuccess('Success: Contact message deleted.');
      fetchOverview();
    } else {
      showError('Unable to delete contact message.');
    }
  };

  const handleUpdateNewsletter = async (
    id: string,
    payload: { status?: 'subscribed' | 'replied'; adminNote?: string },
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/newsletter/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      showSuccess('Success: Newsletter subscriber updated.');
      fetchOverview();
    } else {
      showError('Unable to update subscriber.');
    }
  };

  const handleDeleteNewsletter = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/newsletter/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showSuccess('Success: Removed newsletter subscriber.');
      fetchOverview();
    } else {
      showError('Unable to delete subscriber.');
    }
  };

  const handleDeleteInquiry = async (
    kind: 'collaboration' | 'partner' | 'sponsor',
    id: string,
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/inquiries/${kind}/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      showSuccess('Success: Inquiry deleted.');
      fetchOverview();
    } else {
      showError('Unable to delete inquiry.');
    }
  };

  // ==================== ADMIN SIGN IN / FIRST-RUN SETUP ====================
  if (!token || !overview) {
    const needsFirstRunClaim = setupStatus && !setupStatus.configured;

    return (
      <div className="bg-[#000000] text-white min-h-[75vh] py-16">
        <div className="max-w-md mx-auto px-4">
          <div className="rounded-2xl border border-white/15 bg-[#0B0C10] p-7 sm:p-8 space-y-5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#25F4EE]">
              <Shield className="w-4 h-4" aria-hidden="true" />
              <span>VYBZ Control Access</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold text-white">
              {needsFirstRunClaim ? 'Set VYBZ Admin Password' : 'VYBZ Sign In'}
            </h1>
            <p className="text-xs text-white/65 leading-relaxed">
              {needsFirstRunClaim
                ? 'Create your private admin password to manage photos, edit every page on the site, approve or decline submissions, and manage payouts.'
                : 'Enter your admin password to manage photos, edit every page on the site, approve or decline links, and manage 26th-of-month payouts.'}
            </p>

            {authError && (
              <div role="alert" className="rounded-lg border border-[#FE2C55]/45 bg-[#FE2C55]/10 px-4 py-3 text-xs text-[#FE2C55]">
                {authError}
              </div>
            )}

            <form
              onSubmit={needsFirstRunClaim ? handleClaimAdmin : handleAdminLogin}
              className="space-y-4"
            >
              <div>
                <label htmlFor="adminPasscode" className="block text-xs font-semibold text-white/80 mb-1.5">
                  {needsFirstRunClaim ? 'Choose Password (min 8 chars) *' : 'Password *'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                  <input
                    id="adminPasscode"
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] pl-10 pr-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={authLoading}
                className="w-full rounded-lg bg-[#25F4EE] px-5 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-60 transition-colors"
              >
                {authLoading
                  ? 'Verifying...'
                  : needsFirstRunClaim
                    ? 'Save Password & Enter'
                    : 'Enter Control Center'}
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const featuredCreatorsList = overview.featuredCreators || [];
  const categoriesList = overview.categories || [];
  const mediaAssetsList = overview.mediaAssets || [];
  const bannersList = overview.homepageBanners || [];
  const securityLogsList = overview.securityLogs || [];
  const filteredMediaAssets = mediaAssetsList.filter((m) =>
    mediaFilter === 'all' ? true : m.mediaType === mediaFilter,
  );

  // ==================== ADMIN CONSOLE DASHBOARD ====================
  return (
    <div className="bg-[#000000] text-white min-h-screen py-10 lg:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="text-xs font-bold text-[#FE2C55]">VYBZ · Full Platform Control</p>
              {overview.persistence && (
                <span
                  className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-mono ${
                    overview.persistence.mode === 'supabase'
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/35'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-400/35'
                  }`}
                >
                  <Database className="w-3 h-3" aria-hidden="true" />
                  {overview.persistence.mode === 'supabase'
                    ? `Supabase PostgreSQL + Storage (${overview.persistence.mediaBucket})`
                    : overview.persistence.diagnosticReason === 'schema_missing'
                      ? 'Supabase Connected — Run 001_vybz_schema.sql in Supabase SQL Editor (Local Fallback Active)'
                      : overview.persistence.diagnosticReason === 'auth_error'
                        ? 'Supabase Auth Failed — Check SUPABASE_SERVICE_ROLE_KEY (Local Fallback Active)'
                        : overview.persistence.diagnosticReason === 'network_error'
                          ? 'Supabase Unreachable — Check SUPABASE_URL (Local Fallback Active)'
                          : 'Local Fallback Storage — Set SUPABASE_* env vars for cloud persistence'}
                </span>
              )}
            </div>
            <h1 className="mt-1 font-display text-2xl sm:text-4xl font-extrabold text-white">
              VYBZ Control Center
            </h1>
            <p className="text-xs text-white/60 mt-1">
              Next monthly payout cycle: {overview.payoutSchedule.nextPayoutLabel} (every 26th)
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={fetchOverview}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => onAuthToken(null)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#FE2C55]/45 px-3.5 py-2 text-xs font-semibold text-[#FE2C55] hover:bg-[#FE2C55]/10 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {statusBanner && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-3.5 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3 ${
              statusBanner.type === 'ok'
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-300'
                : 'border-[#FE2C55]/50 bg-[#FE2C55]/15 text-[#FE2C55]'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {statusBanner.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" aria-hidden="true" />
              ) : (
                <XCircle className="w-4 h-4 shrink-0 text-[#FE2C55]" aria-hidden="true" />
              )}
              <span>{statusBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusBanner(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Summary KPI Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-5">
            <p className="text-xs text-white/55">Pending Artist Links</p>
            <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-amber-300">
              {overview.summary.pendingArtistLinks}
            </p>
            <p className="text-xs text-white/45 mt-1">
              {overview.summary.approvedArtistLinks} approved
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-5">
            <p className="text-xs text-white/55">Pending Creator Posts</p>
            <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-amber-300">
              {overview.summary.pendingCreatorPosts}
            </p>
            <p className="text-xs text-white/45 mt-1">
              {overview.summary.approvedCreatorPosts} approved
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('withdrawals')}
            className="text-left rounded-2xl border border-[#FE2C55]/40 bg-[#120E14] p-5 hover:border-[#FE2C55] transition-colors"
          >
            <p className="text-xs text-[#FE2C55]">Withdrawals &amp; Chat Escrow</p>
            <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-white">
              {(overview.summary.pendingWithdrawals ?? 0) + (overview.summary.pendingChatUnlocks ?? 0)}
            </p>
            <p className="text-xs text-white/60 mt-1 tabular-nums">
              ${(overview.summary.pendingWithdrawalsTotalUsd ?? 0).toFixed(2)} queued ·{' '}
              {overview.summary.pendingChatUnlocks ?? 0} chat unlocks
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('creators');
              if ((overview.summary.pendingCreatorVerifications ?? 0) > 0) {
                setCreatorVerificationFilter('pending');
              } else {
                setCreatorVerificationFilter('all');
              }
            }}
            className="text-left rounded-2xl border border-[#1D9BF0]/40 bg-[#0B0C10] p-5 hover:border-[#1D9BF0] transition-colors"
          >
            <p className="text-xs text-[#1D9BF0] inline-flex items-center gap-1.5 font-semibold">
              <span>Slide Verification &amp; Accounts</span>
            </p>
            <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-[#25F4EE]">
              {overview.summary.totalCreators + overview.summary.totalArtists}
            </p>
            <p className="text-xs text-white/60 mt-1">
              {overview.summary.verifiedCreatorsCount ?? 0} Blue Tick ·{' '}
              <span className="text-amber-300 font-semibold">
                {overview.summary.pendingCreatorVerifications ?? 0} pending slide
              </span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inquiries')}
            className="text-left rounded-2xl border border-white/10 bg-[#0B0C10] p-5 hover:border-[#25F4EE]/50 transition-colors"
          >
            <p className="text-xs text-white/55">Messages &amp; Subscribers</p>
            <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-[#25F4EE]">
              {(overview.summary.contactMessages ?? 0) +
                (overview.summary.newsletterSubscribers ?? 0) +
                overview.summary.sponsorInquiries +
                overview.summary.partnerInquiries +
                overview.summary.collaborationRequests}
            </p>
            <p className="text-xs text-white/45 mt-1 tabular-nums">
              {overview.summary.unreadContactMessages ?? 0} unread ·{' '}
              {overview.summary.newsletterSubscribers ?? 0} newsletter
            </p>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0B0C10] border border-white/10 rounded-xl w-fit">
          {(
            [
              [
                'sounds_winners',
                `Sounds & Winners (${(overview.soundCampaigns || []).length}${(overview.summary.pendingSoundCampaigns ?? 0) > 0 ? ` · ${overview.summary.pendingSoundCampaigns} pending` : ''})`,
              ],
              ['artist_links', `Artist Links (${overview.artistSubmissions.length})`],
              ['creator_posts', `Creator Videos (${overview.creatorPosts.length})`],
              [
                'withdrawals',
                `Withdrawals (${(overview.withdrawalRequests || []).filter((w) => w.status === 'pending' || w.status === 'approved').length})`,
              ],
              [
                'packages',
                `Packages (${(overview.summary.pendingPackageOrders ?? 0) > 0 ? `${overview.summary.pendingPackageOrders} orders` : '5 tiers'})`,
              ],
              ['site_cms', 'Edit Site, Photos & Creators'],
              [
                'creators',
                `Creators & Slide Verify (${overview.creators.length}${(overview.summary.pendingCreatorVerifications ?? 0) > 0 ? ` · ${overview.summary.pendingCreatorVerifications} pending` : ''})`,
              ],
              ['artists', `Artists (${overview.artists.length})`],
              [
                'inquiries',
                `Messages & Sponsors (${overview.contactMessages.length + (overview.newsletterSubscribers?.length || 0) + overview.sponsorshipInquiries.length + overview.industryPartners.length + overview.collaborationRequests.length})`,
              ],
              ['security', 'Inspector & Security'],
            ] as [AdminTab, string][]
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              className={`px-3.5 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tabKey
                  ? 'bg-[#25F4EE] text-black'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* TAB 1: ARTIST LINKS REVIEW & LIVE LINK SYNC */}
        {activeTab === 'artist_links' && (
          <div className="space-y-6">
            {/* Live Video Link Counter & Auto-Sync Bar */}
            <div className="rounded-2xl border border-[#25F4EE]/30 bg-[#0B0C10] p-6 space-y-4 text-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#25F4EE] inline-flex items-center gap-1.5">
                    <Link2 className="w-4 h-4" aria-hidden="true" />
                    <span>Live Video Link View Counter &amp; Auto-Sync</span>
                  </p>
                  <p className="text-white/65 mt-1">
                    Paste any public YouTube, Shorts, Vimeo, or Dailymotion video link to read real live
                    views automatically, or sync all approved links with one click.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={batchSyncing}
                    onClick={() => handleBatchSyncLinks(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#25F4EE] px-3.5 py-2 font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${batchSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>{batchSyncing ? 'Syncing Approved...' : 'Sync All Approved Links Live'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoSyncLive((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-bold transition-colors ${
                      autoSyncLive
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/15 bg-[#12141A] text-white/75 hover:text-white'
                    }`}
                  >
                    <Activity className={`w-3.5 h-3.5 ${autoSyncLive ? 'animate-pulse' : ''}`} aria-hidden="true" />
                    <span>{autoSyncLive ? 'Auto-Sync ON (30s)' : 'Auto-Sync Live (30s)'}</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleCheckLinkMetrics} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={linkCheckUrl}
                  onChange={(e) => setLinkCheckUrl(e.target.value)}
                  placeholder="Paste video URL (e.g. https://www.youtube.com/watch?v=... or https://vimeo.com/...)"
                  className="flex-1 rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-white focus:border-[#25F4EE] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={checkingLink}
                  className="rounded-lg bg-white px-4 py-2.5 font-extrabold text-black hover:bg-[#25F4EE] disabled:opacity-50 shrink-0"
                >
                  {checkingLink ? 'Checking Live Views...' : 'Check Live Views'}
                </button>
              </form>

              {checkedMetrics && (
                <div className="rounded-xl border border-white/15 bg-[#12141A] p-4 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {checkedMetrics.thumbnailUrl && (
                        <img
                          src={checkedMetrics.thumbnailUrl}
                          alt={checkedMetrics.title || 'Video thumbnail'}
                          className="w-24 h-16 rounded-lg object-cover border border-white/15 shrink-0"
                        />
                      )}
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#25F4EE]/15 border border-[#25F4EE]/40 px-2 py-0.5 font-bold text-[#25F4EE]">
                            {checkedMetrics.platform}
                          </span>
                          <span className="font-mono text-white/50">{checkedMetrics.source}</span>
                        </div>
                        <p className="font-bold text-white text-sm truncate">
                          {checkedMetrics.title || checkedMetrics.normalizedUrl}
                        </p>
                        <p className="text-white/65">
                          {checkedMetrics.authorName ? `${checkedMetrics.authorName} · ` : ''}
                          {checkedMetrics.message}
                        </p>
                      </div>
                    </div>

                    <div className="text-left md:text-right shrink-0">
                      <p className="text-[11px] text-white/50">Live View Count</p>
                      <p
                        className={`font-mono text-2xl font-extrabold tabular-nums ${
                          checkedMetrics.viewsAvailable ? 'text-[#25F4EE]' : 'text-amber-300'
                        }`}
                      >
                        {checkedMetrics.viewsAvailable && checkedMetrics.viewCount !== null
                          ? checkedMetrics.viewCount.toLocaleString()
                          : 'Blocked / N/A'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-white/10">
                    <select
                      value={applyTarget}
                      onChange={(e) => setApplyTarget(e.target.value)}
                      className="flex-1 rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                    >
                      <option value="">Select Artist Link or Creator Post to apply views &amp; link...</option>
                      {overview.artistSubmissions.map((s) => (
                        <option key={`artist:${s.id}`} value={`artist:${s.id}`}>
                          Artist Link: {s.songTitle} ({s.artistStageName}) — {s.liveViews.toLocaleString()} views
                        </option>
                      ))}
                      {overview.creatorPosts.map((p) => (
                        <option key={`post:${p.id}`} value={`post:${p.id}`}>
                          Creator Post: {p.title} ({p.creatorStageName}) — {p.liveViews.toLocaleString()} views
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!applyTarget || applyingMetrics}
                      onClick={handleApplyCheckedMetricsToRow}
                      className="rounded-lg bg-[#25F4EE] px-4 py-2 font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-40 shrink-0"
                    >
                      {applyingMetrics ? 'Applying...' : 'Apply Live Count & Link'}
                    </button>
                  </div>
                </div>
              )}

              {batchSyncSummary && (
                <div className="rounded-xl border border-white/10 bg-[#12141A] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-bold text-white">
                      Last Sync Result: <span className="text-emerald-400">{batchSyncSummary.syncedCount} synced</span> ·{' '}
                      <span className="text-amber-300">{batchSyncSummary.skippedCount} skipped</span> ·{' '}
                      <span className="text-[#FE2C55]">{batchSyncSummary.failedCount} failed</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setBatchSyncSummary(null)}
                      className="text-white/50 hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  {batchSyncSummary.results.length > 0 && (
                    <div className="max-h-36 overflow-y-auto divide-y divide-white/10">
                      {batchSyncSummary.results.map((r) => (
                        <div key={`${r.targetType}-${r.id}`} className="py-1.5 flex items-center justify-between gap-3">
                          <span className="text-white/80 truncate">
                            [{r.platform}] {r.title}
                          </span>
                          <span
                            className={`font-mono shrink-0 ${
                              r.status === 'synced'
                                ? 'text-[#25F4EE]'
                                : r.status === 'skipped'
                                  ? 'text-amber-300'
                                  : 'text-[#FE2C55]'
                            }`}
                          >
                            {r.status === 'synced' && r.viewCount !== null
                              ? `${r.viewCount.toLocaleString()} views`
                              : r.message}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
              <h2 className="font-display text-xl font-bold">Artist Content Links Queue</h2>
              {overview.artistSubmissions.length === 0 ? (
                <p className="text-sm text-white/60 py-8 text-center">No artist links submitted yet.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {overview.artistSubmissions.map((sub) => {
                    const isEditing = editingArtistId === sub.id;
                    const isSyncing = syncingRowId === sub.id;
                    return (
                      <div key={sub.id} className="py-5 space-y-3">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono text-white/50">{sub.referenceId}</span>
                              <span>·</span>
                              <span className="font-semibold text-white">{sub.artistStageName}</span>
                              <span>·</span>
                              <span className="text-white/65">{sub.platform}</span>
                              <span>·</span>
                              <span
                                className={`font-semibold ${
                                  sub.status === 'approved'
                                    ? 'text-[#25F4EE]'
                                    : sub.status === 'rejected'
                                      ? 'text-[#FE2C55]'
                                      : 'text-amber-300'
                                }`}
                              >
                                {sub.status === 'approved'
                                  ? `Approved · ${sub.liveViews.toLocaleString()} live views`
                                  : sub.status === 'rejected'
                                    ? 'Declined'
                                    : 'Pending Review (15m–24h)'}
                              </span>
                            </div>
                            <h3 className="font-display text-lg font-bold text-white">{sub.songTitle}</h3>
                            <a
                              href={sub.contentLink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-[#25F4EE] hover:underline break-all"
                            >
                              <span>{sub.contentLink}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                            <p className="text-xs text-white/60">
                              Objective: {sub.objective}
                              {sub.notes ? ` · Notes: ${sub.notes}` : ''}
                              {sub.adminNote ? ` · Admin Note: ${sub.adminNote}` : ''}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <input
                              type="text"
                              placeholder="Optional review note"
                              value={noteInputs[sub.id] ?? sub.adminNote ?? ''}
                              onChange={(e) =>
                                setNoteInputs({ ...noteInputs, [sub.id]: e.target.value })
                              }
                              className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-xs text-white w-40"
                            />
                            {sub.status !== 'rejected' && (
                              <button
                                type="button"
                                disabled={isSyncing}
                                onClick={() =>
                                  handleSyncSingleLink(
                                    'artist_submission',
                                    sub.id,
                                    sub.status === 'pending_review',
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#25F4EE]/55 px-3 py-2 text-xs font-bold text-[#25F4EE] hover:bg-[#25F4EE]/10 disabled:opacity-50"
                              >
                                <RefreshCw
                                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                                  aria-hidden="true"
                                />
                                <span>
                                  {isSyncing
                                    ? 'Syncing...'
                                    : sub.status === 'pending_review'
                                      ? 'Approve & Sync'
                                      : 'Sync Live'}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleReviewArtistLink(sub.id, 'approved')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#25F4EE] px-3 py-2 text-xs font-extrabold text-black hover:bg-[#52F7F2]"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewArtistLink(sub.id, 'pending_review')}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-400/10"
                            >
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Pending</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewArtistLink(sub.id, 'rejected')}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#FE2C55]/50 px-3 py-2 text-xs font-bold text-[#FE2C55] hover:bg-[#FE2C55]/10"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Decline</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setEditingArtistId(null);
                                } else {
                                  setEditingArtistId(sub.id);
                                  setArtistEditForm({
                                    songTitle: sub.songTitle,
                                    platform: sub.platform,
                                    contentLink: sub.contentLink,
                                    baseViews: String(sub.baseViews ?? 0),
                                    liveRatePerSec: String(sub.liveRatePerSec ?? 0.4),
                                    objective: sub.objective || '',
                                    notes: sub.notes || '',
                                    adminNote: sub.adminNote || '',
                                  });
                                }
                              }}
                              aria-label="Edit submission"
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-2 text-xs text-white/80 hover:bg-white/10"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteArtistSubmission(sub.id)}
                              aria-label="Delete submission"
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-2 text-xs text-white/60 hover:text-[#FE2C55] hover:border-[#FE2C55]/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="rounded-xl border border-white/15 bg-[#12141A] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                            <div>
                              <label className="block text-white/60 mb-1">Song Title</label>
                              <input
                                type="text"
                                value={artistEditForm.songTitle}
                                onChange={(e) => setArtistEditForm({ ...artistEditForm, songTitle: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Platform</label>
                              <input
                                type="text"
                                value={artistEditForm.platform}
                                onChange={(e) => setArtistEditForm({ ...artistEditForm, platform: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-white/60 mb-1">Content Link URL</label>
                              <input
                                type="url"
                                value={artistEditForm.contentLink}
                                onChange={(e) => setArtistEditForm({ ...artistEditForm, contentLink: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Base Views</label>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                value={artistEditForm.baseViews}
                                onChange={(e) => setArtistEditForm({ ...artistEditForm, baseViews: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Live Views / sec</label>
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                value={artistEditForm.liveRatePerSec}
                                onChange={(e) =>
                                  setArtistEditForm({ ...artistEditForm, liveRatePerSec: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Campaign Objective</label>
                              <input
                                type="text"
                                value={artistEditForm.objective}
                                onChange={(e) => setArtistEditForm({ ...artistEditForm, objective: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Artist Notes</label>
                              <input
                                type="text"
                                value={artistEditForm.notes}
                                onChange={(e) => setArtistEditForm({ ...artistEditForm, notes: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="block text-white/60 mb-1">Admin Review Note</label>
                              <input
                                type="text"
                                value={artistEditForm.adminNote}
                                onChange={(e) => setArtistEditForm({ ...artistEditForm, adminNote: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div className="flex items-end">
                              <button
                                type="button"
                                onClick={() =>
                                  handleReviewArtistLink(sub.id, sub.status, {
                                    songTitle: artistEditForm.songTitle,
                                    platform: artistEditForm.platform,
                                    contentLink: artistEditForm.contentLink,
                                    baseViews: Math.max(0, Number(artistEditForm.baseViews) || 0),
                                    liveRatePerSec: Math.max(0, Number(artistEditForm.liveRatePerSec) || 0),
                                    objective: artistEditForm.objective,
                                    notes: artistEditForm.notes,
                                    adminNote: artistEditForm.adminNote,
                                  })
                                }
                                className="w-full rounded-lg bg-[#25F4EE] px-4 py-2 font-extrabold text-black hover:bg-[#52F7F2]"
                              >
                                Save All Edits
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: CREATOR POSTS REVIEW & LIVE LINK SYNC */}
        {activeTab === 'creator_posts' && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#25F4EE]/30 bg-[#0B0C10] p-6 space-y-4 text-xs">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#25F4EE] inline-flex items-center gap-1.5">
                    <Link2 className="w-4 h-4" aria-hidden="true" />
                    <span>Live Video Link View Counter &amp; Auto-Sync</span>
                  </p>
                  <p className="text-white/65 mt-1">
                    Check any public video link live view count or sync creator posts directly to update
                    real views &amp; earnings.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={batchSyncing}
                    onClick={() => handleBatchSyncLinks(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#25F4EE] px-3.5 py-2 font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${batchSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>{batchSyncing ? 'Syncing Approved...' : 'Sync All Approved Links Live'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoSyncLive((prev) => !prev)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-bold transition-colors ${
                      autoSyncLive
                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-300'
                        : 'border-white/15 bg-[#12141A] text-white/75 hover:text-white'
                    }`}
                  >
                    <Activity className={`w-3.5 h-3.5 ${autoSyncLive ? 'animate-pulse' : ''}`} aria-hidden="true" />
                    <span>{autoSyncLive ? 'Auto-Sync ON (30s)' : 'Auto-Sync Live (30s)'}</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleCheckLinkMetrics} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={linkCheckUrl}
                  onChange={(e) => setLinkCheckUrl(e.target.value)}
                  placeholder="Paste creator video URL (YouTube, Vimeo, Dailymotion, TikTok, SoundCloud...)"
                  className="flex-1 rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-white focus:border-[#25F4EE] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={checkingLink}
                  className="rounded-lg bg-white px-4 py-2.5 font-extrabold text-black hover:bg-[#25F4EE] disabled:opacity-50 shrink-0"
                >
                  {checkingLink ? 'Checking Live Views...' : 'Check Live Views'}
                </button>
              </form>

              {checkedMetrics && (
                <div className="rounded-xl border border-white/15 bg-[#12141A] p-4 space-y-3">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {checkedMetrics.thumbnailUrl && (
                        <img
                          src={checkedMetrics.thumbnailUrl}
                          alt={checkedMetrics.title || 'Video thumbnail'}
                          className="w-24 h-16 rounded-lg object-cover border border-white/15 shrink-0"
                        />
                      )}
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded bg-[#25F4EE]/15 border border-[#25F4EE]/40 px-2 py-0.5 font-bold text-[#25F4EE]">
                            {checkedMetrics.platform}
                          </span>
                          <span className="font-mono text-white/50">{checkedMetrics.source}</span>
                        </div>
                        <p className="font-bold text-white text-sm truncate">
                          {checkedMetrics.title || checkedMetrics.normalizedUrl}
                        </p>
                        <p className="text-white/65">{checkedMetrics.message}</p>
                      </div>
                    </div>
                    <div className="text-left md:text-right shrink-0">
                      <p className="text-[11px] text-white/50">Live View Count</p>
                      <p
                        className={`font-mono text-2xl font-extrabold tabular-nums ${
                          checkedMetrics.viewsAvailable ? 'text-[#25F4EE]' : 'text-amber-300'
                        }`}
                      >
                        {checkedMetrics.viewsAvailable && checkedMetrics.viewCount !== null
                          ? checkedMetrics.viewCount.toLocaleString()
                          : 'Blocked / N/A'}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-2 border-t border-white/10">
                    <select
                      value={applyTarget}
                      onChange={(e) => setApplyTarget(e.target.value)}
                      className="flex-1 rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                    >
                      <option value="">Select Creator Post or Artist Link to apply views &amp; link...</option>
                      {overview.creatorPosts.map((p) => (
                        <option key={`post:${p.id}`} value={`post:${p.id}`}>
                          Creator Post: {p.title} ({p.creatorStageName}) — {p.liveViews.toLocaleString()} views
                        </option>
                      ))}
                      {overview.artistSubmissions.map((s) => (
                        <option key={`artist:${s.id}`} value={`artist:${s.id}`}>
                          Artist Link: {s.songTitle} ({s.artistStageName}) — {s.liveViews.toLocaleString()} views
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!applyTarget || applyingMetrics}
                      onClick={handleApplyCheckedMetricsToRow}
                      className="rounded-lg bg-[#25F4EE] px-4 py-2 font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-40 shrink-0"
                    >
                      {applyingMetrics ? 'Applying...' : 'Apply Live Count & Link'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
              <h2 className="font-display text-xl font-bold">Creator Posts Queue</h2>
              {overview.creatorPosts.length === 0 ? (
                <p className="text-sm text-white/60 py-8 text-center">No creator posts submitted yet.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {overview.creatorPosts.map((post) => {
                    const isEditing = editingPostId === post.id;
                    const isSyncing = syncingRowId === post.id;
                    return (
                      <div key={post.id} className="py-5 space-y-3">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono text-white/50">{post.referenceId}</span>
                              <span>·</span>
                              <span className="font-semibold text-white">{post.creatorStageName}</span>
                              <span>·</span>
                              <span className="text-white/65">{post.platform}</span>
                              <span>·</span>
                              <span
                                className={`font-semibold ${
                                  post.status === 'approved'
                                    ? 'text-[#25F4EE]'
                                    : post.status === 'rejected'
                                      ? 'text-[#FE2C55]'
                                      : 'text-amber-300'
                                }`}
                              >
                                {post.status === 'approved'
                                  ? `Approved · ${post.liveViews.toLocaleString()} views · $${post.earningsUsd.toFixed(2)}`
                                  : post.status === 'rejected'
                                    ? 'Declined'
                                    : 'Pending Review'}
                              </span>
                            </div>
                            <h3 className="font-display text-lg font-bold text-white">{post.title}</h3>
                            <a
                              href={post.contentUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-xs text-[#25F4EE] hover:underline break-all"
                            >
                              <span>{post.contentUrl}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            </a>
                            <p className="text-xs text-white/60">
                              Sound / Campaign: {post.soundTitle || post.songOrCampaign || 'General'}
                              {post.qualityRating ? ` · Quality: ${post.qualityRating.toUpperCase()}` : ''}
                              {post.prizeAwardedUsd && post.prizeAwardedUsd > 0
                                ? ` · Prize: $${post.prizeAwardedUsd.toFixed(2)}`
                                : ''}
                              {post.notes ? ` · Notes: ${post.notes}` : ''}
                              {post.adminNote ? ` · Admin Note: ${post.adminNote}` : ''}
                            </p>
                            {post.qualityFeedback && (
                              <p className="text-xs text-[#25F4EE]/90">
                                Quality Feedback: {post.qualityFeedback}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <input
                              type="text"
                              placeholder="Optional review note"
                              value={noteInputs[post.id] ?? post.adminNote ?? ''}
                              onChange={(e) =>
                                setNoteInputs({ ...noteInputs, [post.id]: e.target.value })
                              }
                              className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-xs text-white w-40"
                            />
                            {post.status !== 'rejected' && (
                              <button
                                type="button"
                                disabled={isSyncing}
                                onClick={() =>
                                  handleSyncSingleLink(
                                    'creator_post',
                                    post.id,
                                    post.status === 'pending_review',
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-[#25F4EE]/55 px-3 py-2 text-xs font-bold text-[#25F4EE] hover:bg-[#25F4EE]/10 disabled:opacity-50"
                              >
                                <RefreshCw
                                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                                  aria-hidden="true"
                                />
                                <span>
                                  {isSyncing
                                    ? 'Syncing...'
                                    : post.status === 'pending_review'
                                      ? 'Approve & Sync'
                                      : 'Sync Live'}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleReviewCreatorPost(post.id, 'approved')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#25F4EE] px-3 py-2 text-xs font-extrabold text-black hover:bg-[#52F7F2]"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewCreatorPost(post.id, 'pending_review')}
                              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 px-3 py-2 text-xs font-bold text-amber-300 hover:bg-amber-400/10"
                            >
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Pending</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewCreatorPost(post.id, 'rejected')}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#FE2C55]/50 px-3 py-2 text-xs font-bold text-[#FE2C55] hover:bg-[#FE2C55]/10"
                            >
                              <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Decline</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePromotePostToWinner(post)}
                              title="Publish this creator as a Paid Sound Winner"
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-3 py-2 text-xs font-extrabold text-black hover:bg-amber-300"
                            >
                              <Award className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Post as Winner</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setEditingPostId(null);
                                } else {
                                  setEditingPostId(post.id);
                                  setPostEditForm({
                                    title: post.title,
                                    platform: post.platform,
                                    contentUrl: post.contentUrl,
                                    baseViews: String(post.baseViews ?? 0),
                                    bonusEarningsUsd: String(post.bonusEarningsUsd ?? 3),
                                    liveRatePerSec: String(post.liveRatePerSec ?? 0.5),
                                    earningPer1kViewsUsd: String(post.earningPer1kViewsUsd ?? 1.5),
                                    songOrCampaign: post.songOrCampaign || '',
                                    notes: post.notes || '',
                                    adminNote: post.adminNote || '',
                                    qualityRating: post.qualityRating || '',
                                    qualityFeedback: post.qualityFeedback || '',
                                    prizeAwardedUsd: String(post.prizeAwardedUsd ?? 0),
                                  });
                                }
                              }}
                              aria-label="Edit creator post"
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-2 text-xs text-white/80 hover:bg-white/10"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCreatorPost(post.id)}
                              aria-label="Delete creator post"
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-2 text-xs text-white/60 hover:text-[#FE2C55] hover:border-[#FE2C55]/40"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="rounded-xl border border-white/15 bg-[#12141A] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                            <div>
                              <label className="block text-white/60 mb-1">Post Title</label>
                              <input
                                type="text"
                                value={postEditForm.title}
                                onChange={(e) => setPostEditForm({ ...postEditForm, title: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Platform</label>
                              <input
                                type="text"
                                value={postEditForm.platform}
                                onChange={(e) => setPostEditForm({ ...postEditForm, platform: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-white/60 mb-1">Content URL</label>
                              <input
                                type="url"
                                value={postEditForm.contentUrl}
                                onChange={(e) => setPostEditForm({ ...postEditForm, contentUrl: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Base Views</label>
                              <input
                                type="number"
                                step="1"
                                min="0"
                                value={postEditForm.baseViews}
                                onChange={(e) => setPostEditForm({ ...postEditForm, baseViews: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Bonus USD</label>
                              <input
                                type="number"
                                step="0.5"
                                min="0"
                                value={postEditForm.bonusEarningsUsd}
                                onChange={(e) =>
                                  setPostEditForm({ ...postEditForm, bonusEarningsUsd: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">USD / 1K Views</label>
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                value={postEditForm.earningPer1kViewsUsd}
                                onChange={(e) =>
                                  setPostEditForm({ ...postEditForm, earningPer1kViewsUsd: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Live Views / sec</label>
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                value={postEditForm.liveRatePerSec}
                                onChange={(e) =>
                                  setPostEditForm({ ...postEditForm, liveRatePerSec: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Song / Campaign</label>
                              <input
                                type="text"
                                value={postEditForm.songOrCampaign}
                                onChange={(e) =>
                                  setPostEditForm({ ...postEditForm, songOrCampaign: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Creator Notes</label>
                              <input
                                type="text"
                                value={postEditForm.notes}
                                onChange={(e) => setPostEditForm({ ...postEditForm, notes: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Video Quality Rating</label>
                              <select
                                value={postEditForm.qualityRating}
                                onChange={(e) =>
                                  setPostEditForm({
                                    ...postEditForm,
                                    qualityRating: e.target.value as '' | PostQualityRating,
                                  })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              >
                                <option value="">Not rated yet</option>
                                <option value="excellent">Excellent</option>
                                <option value="good">Good</option>
                                <option value="needs_work">Needs Work</option>
                                <option value="poor">Poor / Low Quality</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Prize Awarded (USD)</label>
                              <input
                                type="number"
                                min="0"
                                step="1"
                                value={postEditForm.prizeAwardedUsd}
                                onChange={(e) =>
                                  setPostEditForm({ ...postEditForm, prizeAwardedUsd: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-white/60 mb-1">Quality Feedback (shown to creator)</label>
                              <input
                                type="text"
                                placeholder="Great energy and sound sync / Improve lighting & hook..."
                                value={postEditForm.qualityFeedback}
                                onChange={(e) =>
                                  setPostEditForm({ ...postEditForm, qualityFeedback: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Admin Review Note</label>
                              <input
                                type="text"
                                value={postEditForm.adminNote}
                                onChange={(e) => setPostEditForm({ ...postEditForm, adminNote: e.target.value })}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div className="flex items-end">
                              <button
                                type="button"
                                onClick={() =>
                                  handleReviewCreatorPost(post.id, post.status, {
                                    title: postEditForm.title,
                                    platform: postEditForm.platform,
                                    contentUrl: postEditForm.contentUrl,
                                    baseViews: Math.max(0, Number(postEditForm.baseViews) || 0),
                                    bonusEarningsUsd: Math.max(0, Number(postEditForm.bonusEarningsUsd) || 0),
                                    liveRatePerSec: Math.max(0, Number(postEditForm.liveRatePerSec) || 0),
                                    earningPer1kViewsUsd: Math.max(
                                      0,
                                      Number(postEditForm.earningPer1kViewsUsd) || 0,
                                    ),
                                    songOrCampaign: postEditForm.songOrCampaign,
                                    notes: postEditForm.notes,
                                    adminNote: postEditForm.adminNote,
                                    qualityRating: postEditForm.qualityRating || undefined,
                                    qualityFeedback: postEditForm.qualityFeedback || undefined,
                                    prizeAwardedUsd: Math.max(0, Number(postEditForm.prizeAwardedUsd) || 0),
                                  })
                                }
                                className="w-full rounded-lg bg-[#25F4EE] px-4 py-2 font-extrabold text-black hover:bg-[#52F7F2]"
                              >
                                Save All Edits &amp; Quality
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: FULL SITE CMS — MEDIA LIBRARY, POSTS, BANNERS, FEATURED CREATORS & EVERY PAGE */}
        {activeTab === 'site_cms' && (
          <div className="space-y-8">
            {/* 0. PERSISTENT MEDIA LIBRARY (IMAGES & VIDEOS) */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#25F4EE] inline-flex items-center gap-1.5">
                    <FolderOpen className="w-4 h-4" aria-hidden="true" />
                    <span>Persistent Media Library ({mediaAssetsList.length})</span>
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold text-white">
                    Upload &amp; Reuse Images (10 MB) and Videos (50 MB)
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(['all', 'image', 'video'] as const).map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setMediaFilter(kind)}
                      className={`rounded-lg px-3 py-1.5 font-bold capitalize ${
                        mediaFilter === kind
                          ? 'bg-[#25F4EE] text-black'
                          : 'border border-white/15 text-white/75 hover:text-white'
                      }`}
                    >
                      {kind}
                    </button>
                  ))}
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 font-semibold text-white cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                    <span>
                      {uploadingKey === 'library-img'
                        ? `Uploading ${uploadProgress}%`
                        : 'Upload Image'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="sr-only"
                      onChange={(e) =>
                        uploadAdminMedia(e.target.files?.[0], 'library-img', () => undefined, 'image')
                      }
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 font-semibold text-white cursor-pointer">
                    <Film className="w-3.5 h-3.5 text-[#FE2C55]" aria-hidden="true" />
                    <span>
                      {uploadingKey === 'library-vid'
                        ? `Uploading ${uploadProgress}%`
                        : 'Upload Video'}
                    </span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      className="sr-only"
                      onChange={(e) =>
                        uploadAdminMedia(e.target.files?.[0], 'library-vid', () => undefined, 'video')
                      }
                    />
                  </label>
                </div>
              </div>

              {filteredMediaAssets.length === 0 ? (
                <p className="text-white/55 py-4">
                  No uploaded media assets yet. Files uploaded anywhere in Admin appear here for reuse.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 max-h-[380px] overflow-y-auto pr-1">
                  {filteredMediaAssets.map((asset) => (
                    <div
                      key={asset.id}
                      className="rounded-xl border border-white/15 bg-[#12141A] p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="aspect-[16/10] w-full rounded-lg overflow-hidden bg-black border border-white/10">
                        {asset.mediaType === 'video' ? (
                          <video
                            src={asset.publicUrl}
                            controls
                            preload="metadata"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <img
                            src={asset.publicUrl}
                            alt={asset.altText || asset.originalFilename || 'Media asset'}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </div>
                        <div className="space-y-1">
                          <p className="font-mono text-[11px] text-white truncate">
                            {asset.originalFilename || asset.storagePath}
                          </p>
                          {asset.altText && (
                            <p className="text-[11px] text-[#25F4EE] truncate">Alt: {asset.altText}</p>
                          )}
                          <p className="text-[11px] text-white/50">
                            {asset.mimeType} · {(asset.sizeBytes / 1024).toFixed(0)} KB
                          </p>
                          {(asset.usedIn?.length ?? 0) > 0 && (
                            <p className="text-[11px] text-emerald-300 truncate" title={(asset.usedIn ?? []).join(', ')}>
                              In use: {(asset.usedIn ?? []).join(', ')}
                            </p>
                          )}
                        </div>
                        {editingMediaId === asset.id && (
                          <div className="space-y-1.5 pt-2 border-t border-white/10">
                            <input
                              type="text"
                              value={mediaMetaForm.originalFilename}
                              onChange={(e) =>
                                setMediaMetaForm({ ...mediaMetaForm, originalFilename: e.target.value })
                              }
                              placeholder="Filename label"
                              className="w-full rounded border border-white/15 bg-black px-2 py-1 text-[11px] text-white"
                            />
                            <input
                              type="text"
                              value={mediaMetaForm.altText}
                              onChange={(e) =>
                                setMediaMetaForm({ ...mediaMetaForm, altText: e.target.value })
                              }
                              placeholder="Alt text / caption"
                              className="w-full rounded border border-white/15 bg-black px-2 py-1 text-[11px] text-white"
                            />
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleSaveMediaMeta(asset.id)}
                                className="rounded bg-[#25F4EE] px-2.5 py-1 text-[11px] font-extrabold text-black"
                              >
                                Save Meta
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMediaId(null)}
                                className="rounded border border-white/15 px-2 py-1 text-[11px] text-white/70"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyToClipboard(asset.publicUrl, 'media URL')}
                            className="rounded border border-white/15 px-2 py-1 text-[11px] text-white hover:border-[#25F4EE]"
                          >
                            Copy URL
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setNewPost((prev) =>
                                asset.mediaType === 'video'
                                  ? { ...prev, videoUrl: asset.publicUrl }
                                  : { ...prev, imageUrl: asset.publicUrl },
                              )
                            }
                            className="rounded border border-[#25F4EE]/40 px-2 py-1 text-[11px] text-[#25F4EE] hover:bg-[#25F4EE]/10"
                          >
                            Use in Post
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingMediaId === asset.id) {
                                setEditingMediaId(null);
                              } else {
                                setEditingMediaId(asset.id);
                                setMediaMetaForm({
                                  originalFilename: asset.originalFilename || '',
                                  altText: asset.altText || '',
                                });
                              }
                            }}
                            aria-label="Edit media metadata"
                            className="rounded border border-white/15 px-2 py-1 text-[11px] text-white/80 hover:border-[#25F4EE]"
                          >
                            Edit Meta
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMediaAsset(asset, false)}
                            aria-label="Delete media asset"
                            className="ml-auto rounded border border-[#FE2C55]/40 p-1 text-[#FE2C55] hover:bg-[#FE2C55]/10"
                          >
                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                          </button>
                        </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 1. ADD PHOTO / VIDEO / ARTICLE POST TO ANY SECTION */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#25F4EE]">
                    Articles, Media &amp; Section Features
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold">
                    Create, Draft, Preview &amp; Publish Posts to Any Page
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPostPreview((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 px-3.5 py-2 text-xs font-bold text-white hover:border-[#25F4EE]"
                >
                  <Eye className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                  <span>{showPostPreview ? 'Hide Preview' : 'Preview Before Publishing'}</span>
                </button>
              </div>

              {showPostPreview && (
                <div className="rounded-2xl border border-[#25F4EE]/45 bg-[#050608] p-5 space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[#25F4EE]">
                      LIVE PREVIEW · Target: {newPost.section} · Status: {newPost.status.toUpperCase()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPostPreview(false)}
                      className="text-white/60 hover:text-white"
                    >
                      Close
                    </button>
                  </div>
                  <div className="max-w-md rounded-2xl border border-white/15 bg-[#0E1016] overflow-hidden">
                    {newPost.imageUrl && (
                      <img
                        src={newPost.imageUrl}
                        alt={newPost.title || 'Preview'}
                        className="aspect-[16/10] w-full object-cover"
                      />
                    )}
                    {newPost.videoUrl && (
                      <video
                        src={newPost.videoUrl}
                        controls
                        className="aspect-video w-full bg-black"
                      />
                    )}
                    <div className="p-5 space-y-2">
                      <p className="font-mono text-xs text-[#FE2C55] font-semibold">
                        {newPost.badge || 'Official Update'}
                      </p>
                      <h3 className="font-display text-lg font-bold text-white">
                        {newPost.title || 'Untitled Post Preview'}
                      </h3>
                      <p className="text-sm text-white/75 whitespace-pre-line">
                        {newPost.description || 'Post summary will appear here.'}
                      </p>
                      {newPost.body && (
                        <p className="text-xs text-white/60 border-t border-white/10 pt-2 whitespace-pre-line">
                          {newPost.body.slice(0, 260)}
                          {newPost.body.length > 260 ? '...' : ''}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <form onSubmit={handleCreateSectionPost} className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-white/75 mb-1.5">Target Page *</label>
                  <select
                    value={newPost.section}
                    onChange={(e) => setNewPost({ ...newPost, section: e.target.value as SectionTarget })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  >
                    {SECTION_LABELS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-white/75 mb-1.5">Badge / Label</label>
                  <input
                    type="text"
                    value={newPost.badge}
                    onChange={(e) => setNewPost({ ...newPost, badge: e.target.value })}
                    placeholder="e.g. Featured Campaign"
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-white/75 mb-1.5">Publish Status</label>
                  <select
                    value={newPost.status}
                    onChange={(e) =>
                      setNewPost({ ...newPost, status: e.target.value as PostPublishStatus })
                    }
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  >
                    <option value="published">Published (Live on Website)</option>
                    <option value="draft">Draft (Saved Privately)</option>
                    <option value="archived">Archived (Hidden)</option>
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block font-semibold text-white/75 mb-1.5">Post / Article Title *</label>
                  <input
                    type="text"
                    required
                    value={newPost.title}
                    onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
                    placeholder="Headline for this feature, release, or article"
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-white/75 mb-1.5">Category</label>
                  <select
                    value={newPost.categoryId}
                    onChange={(e) => setNewPost({ ...newPost, categoryId: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  >
                    <option value="">Uncategorized</option>
                    {categoriesList.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2">
                  <label className="block font-semibold text-white/75 mb-1.5">
                    Summary / Excerpt (Shown on Page Cards) *
                  </label>
                  <textarea
                    rows={2}
                    required
                    value={newPost.description}
                    onChange={(e) => setNewPost({ ...newPost, description: e.target.value })}
                    placeholder="Short card summary visible to visitors in that section"
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-white/75 mb-1.5">
                    Quick Add Category
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="New category..."
                      className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                    />
                    <button
                      type="button"
                      onClick={handleCreateCategory}
                      className="rounded-lg border border-white/20 px-3 py-2 font-bold text-[#25F4EE] hover:bg-white/10 shrink-0"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div className="md:col-span-3">
                  <label className="block font-semibold text-white/75 mb-1.5">
                    Full Article Content (Optional — creates a dedicated /posts/... article page)
                  </label>
                  <textarea
                    rows={4}
                    value={newPost.body}
                    onChange={(e) => setNewPost({ ...newPost, body: e.target.value })}
                    placeholder="Write full article story, release details, credits, or campaign instructions..."
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-semibold text-white/75 mb-1.5">
                    Tags (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={newPost.tagsText}
                    onChange={(e) => setNewPost({ ...newPost, tagsText: e.target.value })}
                    placeholder="afrobeats, dance, creators, lagos"
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  />
                </div>

                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none text-white/85 font-semibold">
                    <input
                      type="checkbox"
                      checked={newPost.isFeatured}
                      onChange={(e) => setNewPost({ ...newPost, isFeatured: e.target.checked })}
                      className="rounded border-white/20 bg-black text-[#25F4EE]"
                    />
                    <Star className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                    <span>Pin as Featured Story</span>
                  </label>
                </div>

                {/* Image Upload Box */}
                <div className="md:col-span-3 rounded-xl border border-white/10 bg-[#12141A] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-semibold text-white/80 inline-flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-[#25F4EE]" aria-hidden="true" />
                      <span>Featured Photo (Up to 10 MB — JPEG, PNG, WebP, GIF)</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 font-semibold text-white cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                        <span>
                          {uploadingKey === 'new-post'
                            ? `Uploading ${uploadProgress}%`
                            : 'Upload Photo'}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="sr-only"
                          onChange={(e) =>
                            uploadAdminMedia(
                              e.target.files?.[0],
                              'new-post',
                              (url) => setNewPost((prev) => ({ ...prev, imageUrl: url })),
                              'image',
                            )
                          }
                        />
                      </label>
                      {newPost.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setNewPost((prev) => ({ ...prev, imageUrl: '' }))}
                          className="rounded-lg border border-white/15 px-2.5 py-1.5 text-white/70 hover:text-white"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    {newPost.imageUrl && (
                      <img
                        src={newPost.imageUrl}
                        alt="New post preview"
                        className="w-24 h-16 rounded-lg object-cover border border-white/15 shrink-0"
                      />
                    )}
                    <input
                      type="text"
                      value={newPost.imageUrl}
                      onChange={(e) => setNewPost({ ...newPost, imageUrl: e.target.value })}
                      placeholder="Permanent image URL from storage or Media Library"
                      className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                    />
                  </div>
                </div>

                {/* Video Upload Box */}
                <div className="md:col-span-3 rounded-xl border border-white/10 bg-[#12141A] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-semibold text-white/80 inline-flex items-center gap-1.5">
                      <Film className="w-4 h-4 text-[#FE2C55]" aria-hidden="true" />
                      <span>Optional Video Clip (Up to 50 MB — MP4, WebM, MOV)</span>
                    </span>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 font-semibold text-white cursor-pointer">
                        <Upload className="w-3.5 h-3.5 text-[#FE2C55]" aria-hidden="true" />
                        <span>
                          {uploadingKey === 'new-post-vid'
                            ? `Uploading ${uploadProgress}%`
                            : 'Upload Video'}
                        </span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          className="sr-only"
                          onChange={(e) =>
                            uploadAdminMedia(
                              e.target.files?.[0],
                              'new-post-vid',
                              (url) => setNewPost((prev) => ({ ...prev, videoUrl: url })),
                              'video',
                            )
                          }
                        />
                      </label>
                      {newPost.videoUrl && (
                        <button
                          type="button"
                          onClick={() => setNewPost((prev) => ({ ...prev, videoUrl: '' }))}
                          className="rounded-lg border border-white/15 px-2.5 py-1.5 text-white/70 hover:text-white"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                    {newPost.videoUrl && (
                      <video
                        src={newPost.videoUrl}
                        controls
                        preload="metadata"
                        className="w-32 h-20 rounded-lg object-cover border border-white/15 bg-black shrink-0"
                      />
                    )}
                    <input
                      type="text"
                      value={newPost.videoUrl}
                      onChange={(e) => setNewPost({ ...newPost, videoUrl: e.target.value })}
                      placeholder="Permanent video URL from storage or Media Library"
                      className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-white/75 mb-1.5">Optional Button Label</label>
                  <input
                    type="text"
                    value={newPost.linkLabel}
                    onChange={(e) => setNewPost({ ...newPost, linkLabel: e.target.value })}
                    placeholder="e.g. Join Campaign"
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-semibold text-white/75 mb-1.5">Optional Link (Path or URL)</label>
                  <input
                    type="text"
                    value={newPost.linkUrl}
                    onChange={(e) => setNewPost({ ...newPost, linkUrl: e.target.value })}
                    placeholder="/artists or https://..."
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  />
                </div>

                <div className="md:col-span-3">
                  <button
                    type="submit"
                    disabled={creatingPost}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-2.5 text-xs font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {creatingPost
                        ? 'Saving...'
                        : newPost.status === 'published'
                          ? 'Publish Feature / Article Live'
                          : 'Save Draft'}
                    </span>
                  </button>
                </div>
              </form>

              {overview.sectionPosts.length > 0 && (
                <div className="pt-4 border-t border-white/10 space-y-3">
                  <h3 className="text-xs font-bold text-white/65">
                    All Section Posts &amp; Articles ({overview.sectionPosts.length})
                  </h3>
                  <div className="divide-y divide-white/10">
                    {overview.sectionPosts.map((sp) => {
                      const isEditingSp = editingSectionPostId === sp.id;
                      const isLive = sp.status === 'published' && sp.isActive;
                      return (
                        <div key={sp.id} className="py-3.5 space-y-3 text-xs">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              {sp.imageUrl && (
                                <img
                                  src={sp.imageUrl}
                                  alt={sp.title}
                                  className="w-12 h-10 rounded-lg object-cover border border-white/15 shrink-0"
                                />
                              )}
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-[#FE2C55]">{sp.section}</span>
                                  <span>·</span>
                                  <span className="text-white/60">{sp.badge}</span>
                                  {sp.categoryName && (
                                    <>
                                      <span>·</span>
                                      <span className="text-[#25F4EE]">{sp.categoryName}</span>
                                    </>
                                  )}
                                  <span>·</span>
                                  <span className={isLive ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                                    {isLive ? 'Published Live' : sp.status === 'archived' ? 'Archived' : 'Draft (Hidden)'}
                                  </span>
                                  {sp.isFeatured && (
                                    <span className="text-amber-300 font-semibold">★ Featured</span>
                                  )}
                                  {sp.videoUrl && (
                                    <span className="text-[#FE2C55]">· Video</span>
                                  )}
                                </div>
                                <p className="font-bold text-white mt-0.5 truncate">{sp.title}</p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditingSp) {
                                    setEditingSectionPostId(null);
                                  } else {
                                    setEditingSectionPostId(sp.id);
                                    setSectionPostEditForm({
                                      section: sp.section,
                                      badge: sp.badge,
                                      title: sp.title,
                                      description: sp.description,
                                      body: sp.body || '',
                                      categoryId: sp.categoryId || '',
                                      tagsText: Array.isArray(sp.tags) ? sp.tags.join(', ') : '',
                                      imageUrl: sp.imageUrl || '',
                                      videoUrl: sp.videoUrl || '',
                                      linkLabel: sp.linkLabel || '',
                                      linkUrl: sp.linkUrl || '',
                                      status: sp.status || (sp.isActive ? 'published' : 'draft'),
                                      isFeatured: Boolean(sp.isFeatured),
                                    });
                                  }
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-white hover:bg-white/10"
                              >
                                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{isEditingSp ? 'Close' : 'Edit'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggleSectionPost(sp)}
                                className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-white hover:bg-white/10"
                              >
                                {isLive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                <span>{isLive ? 'Move to Draft' : 'Publish'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSectionPost(sp.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#FE2C55]/45 px-3 py-1.5 text-[#FE2C55] hover:bg-[#FE2C55]/10"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>

                          {isEditingSp && (
                            <div className="rounded-xl border border-white/15 bg-[#12141A] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <select
                                value={sectionPostEditForm.section}
                                onChange={(e) =>
                                  setSectionPostEditForm({
                                    ...sectionPostEditForm,
                                    section: e.target.value as SectionTarget,
                                  })
                                }
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              >
                                {SECTION_LABELS.map((s) => (
                                  <option key={s.value} value={s.value}>
                                    {s.label}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                value={sectionPostEditForm.badge}
                                onChange={(e) =>
                                  setSectionPostEditForm({ ...sectionPostEditForm, badge: e.target.value })
                                }
                                placeholder="Badge"
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                              <select
                                value={sectionPostEditForm.status}
                                onChange={(e) =>
                                  setSectionPostEditForm({
                                    ...sectionPostEditForm,
                                    status: e.target.value as PostPublishStatus,
                                  })
                                }
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              >
                                <option value="published">Published</option>
                                <option value="draft">Draft</option>
                                <option value="archived">Archived</option>
                              </select>
                              <input
                                type="text"
                                value={sectionPostEditForm.title}
                                onChange={(e) =>
                                  setSectionPostEditForm({ ...sectionPostEditForm, title: e.target.value })
                                }
                                placeholder="Title"
                                className="sm:col-span-2 rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                              <select
                                value={sectionPostEditForm.categoryId}
                                onChange={(e) =>
                                  setSectionPostEditForm({
                                    ...sectionPostEditForm,
                                    categoryId: e.target.value,
                                  })
                                }
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              >
                                <option value="">Uncategorized</option>
                                {categoriesList.map((cat) => (
                                  <option key={cat.id} value={cat.id}>
                                    {cat.name}
                                  </option>
                                ))}
                              </select>
                              <textarea
                                rows={2}
                                value={sectionPostEditForm.description}
                                onChange={(e) =>
                                  setSectionPostEditForm({
                                    ...sectionPostEditForm,
                                    description: e.target.value,
                                  })
                                }
                                placeholder="Summary Description"
                                className="sm:col-span-3 rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                              <textarea
                                rows={3}
                                value={sectionPostEditForm.body}
                                onChange={(e) =>
                                  setSectionPostEditForm({
                                    ...sectionPostEditForm,
                                    body: e.target.value,
                                  })
                                }
                                placeholder="Full Article Body (Optional)"
                                className="sm:col-span-3 rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                              <div className="sm:col-span-3 flex flex-wrap items-center gap-2">
                                {sectionPostEditForm.imageUrl && (
                                  <img
                                    src={sectionPostEditForm.imageUrl}
                                    alt="Post thumbnail"
                                    className="w-14 h-10 rounded object-cover border border-white/15"
                                  />
                                )}
                                <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-2 font-semibold text-white cursor-pointer">
                                  <Upload className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                                  <span>
                                    {uploadingKey === `edit-sp-${sp.id}`
                                      ? `Uploading ${uploadProgress}%`
                                      : 'Change Photo'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp,image/gif"
                                    className="sr-only"
                                    onChange={(e) =>
                                      uploadAdminMedia(
                                        e.target.files?.[0],
                                        `edit-sp-${sp.id}`,
                                        (url) =>
                                          setSectionPostEditForm((prev) => ({
                                            ...prev,
                                            imageUrl: url,
                                          })),
                                        'image',
                                      )
                                    }
                                  />
                                </label>
                                <input
                                  type="text"
                                  value={sectionPostEditForm.imageUrl}
                                  onChange={(e) =>
                                    setSectionPostEditForm({
                                      ...sectionPostEditForm,
                                      imageUrl: e.target.value,
                                    })
                                  }
                                  placeholder="Photo URL"
                                  className="flex-1 min-w-[200px] rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                                />
                              </div>
                              <div className="sm:col-span-3 flex flex-wrap items-center gap-2">
                                <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-2 font-semibold text-white cursor-pointer">
                                  <Film className="w-3.5 h-3.5 text-[#FE2C55]" aria-hidden="true" />
                                  <span>
                                    {uploadingKey === `edit-sp-vid-${sp.id}`
                                      ? `Uploading ${uploadProgress}%`
                                      : 'Upload / Replace Video'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="video/mp4,video/webm,video/quicktime"
                                    className="sr-only"
                                    onChange={(e) =>
                                      uploadAdminMedia(
                                        e.target.files?.[0],
                                        `edit-sp-vid-${sp.id}`,
                                        (url) =>
                                          setSectionPostEditForm((prev) => ({
                                            ...prev,
                                            videoUrl: url,
                                          })),
                                        'video',
                                      )
                                    }
                                  />
                                </label>
                                <input
                                  type="text"
                                  value={sectionPostEditForm.videoUrl}
                                  onChange={(e) =>
                                    setSectionPostEditForm({
                                      ...sectionPostEditForm,
                                      videoUrl: e.target.value,
                                    })
                                  }
                                  placeholder="Optional Video URL"
                                  className="flex-1 min-w-[200px] rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                                />
                              </div>
                              <input
                                type="text"
                                value={sectionPostEditForm.tagsText}
                                onChange={(e) =>
                                  setSectionPostEditForm({
                                    ...sectionPostEditForm,
                                    tagsText: e.target.value,
                                  })
                                }
                                placeholder="Tags (comma-separated)"
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                              <input
                                type="text"
                                value={sectionPostEditForm.linkLabel}
                                onChange={(e) =>
                                  setSectionPostEditForm({
                                    ...sectionPostEditForm,
                                    linkLabel: e.target.value,
                                  })
                                }
                                placeholder="Optional Button Label"
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                              <input
                                type="text"
                                value={sectionPostEditForm.linkUrl}
                                onChange={(e) =>
                                  setSectionPostEditForm({ ...sectionPostEditForm, linkUrl: e.target.value })
                                }
                                placeholder="Optional Link (/artists or https://...)"
                                className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                              <div className="sm:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-1">
                                <label className="inline-flex items-center gap-2 cursor-pointer text-white/80">
                                  <input
                                    type="checkbox"
                                    checked={sectionPostEditForm.isFeatured}
                                    onChange={(e) =>
                                      setSectionPostEditForm({
                                        ...sectionPostEditForm,
                                        isFeatured: e.target.checked,
                                      })
                                    }
                                    className="rounded border-white/20 bg-black"
                                  />
                                  <span>Pin as Featured Story</span>
                                </label>
                                <button
                                  type="button"
                                  onClick={() => handleSaveSectionPostEdits(sp.id)}
                                  className="rounded-lg bg-[#25F4EE] px-4 py-2 font-extrabold text-black hover:bg-[#52F7F2]"
                                >
                                  Save Post Changes
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Categories Inline Editor */}
              {categoriesList.length > 0 && (
                <div className="pt-4 border-t border-white/10 space-y-3 text-xs">
                  <h3 className="font-bold text-white/75">
                    Manage Post Categories ({categoriesList.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {categoriesList.map((cat) => {
                      const isEditingCat = editingCategoryId === cat.id;
                      return (
                        <div
                          key={cat.id}
                          className="rounded-xl border border-white/10 bg-[#12141A] p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-white truncate">{cat.name}</p>
                              <p className="text-[11px] text-white/50 truncate">
                                /{cat.slug}
                                {cat.description ? ` · ${cat.description}` : ''}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  if (isEditingCat) {
                                    setEditingCategoryId(null);
                                  } else {
                                    setEditingCategoryId(cat.id);
                                    setCategoryEditForm({
                                      name: cat.name,
                                      description: cat.description || '',
                                    });
                                  }
                                }}
                                className="rounded border border-white/15 px-2.5 py-1 text-white/80 hover:bg-white/10"
                              >
                                {isEditingCat ? 'Close' : 'Edit'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat.id)}
                                className="rounded border border-[#FE2C55]/40 px-2.5 py-1 text-[#FE2C55] hover:bg-[#FE2C55]/10"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                          {isEditingCat && (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-white/10">
                              <input
                                type="text"
                                value={categoryEditForm.name}
                                onChange={(e) =>
                                  setCategoryEditForm({ ...categoryEditForm, name: e.target.value })
                                }
                                placeholder="Category name"
                                className="rounded border border-white/15 bg-black px-2.5 py-1.5 text-white"
                              />
                              <input
                                type="text"
                                value={categoryEditForm.description}
                                onChange={(e) =>
                                  setCategoryEditForm({
                                    ...categoryEditForm,
                                    description: e.target.value,
                                  })
                                }
                                placeholder="Description"
                                className="rounded border border-white/15 bg-black px-2.5 py-1.5 text-white"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveCategoryEdits(cat.id)}
                                className="rounded bg-[#25F4EE] px-3 py-1.5 font-extrabold text-black"
                              >
                                Save Category
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 1B. HOMEPAGE SPOTLIGHT BANNERS */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-5 text-xs">
              <div>
                <p className="text-xs font-bold text-[#25F4EE]">Homepage Spotlight Banners</p>
                <h2 className="mt-1 font-display text-xl font-bold text-white">
                  Manage Promotional Image &amp; Video Banners
                </h2>
              </div>
              <form onSubmit={handleSaveBanner} className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newBanner.bannerKey}
                  onChange={(e) => setNewBanner({ ...newBanner, bannerKey: e.target.value })}
                  placeholder="Banner Key (e.g. summer-tour)"
                  className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
                <input
                  type="text"
                  value={newBanner.eyebrow}
                  onChange={(e) => setNewBanner({ ...newBanner, eyebrow: e.target.value })}
                  placeholder="Eyebrow Label"
                  className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
                <input
                  type="text"
                  required
                  value={newBanner.title}
                  onChange={(e) => setNewBanner({ ...newBanner, title: e.target.value })}
                  placeholder="Banner Title *"
                  className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
                <textarea
                  rows={2}
                  value={newBanner.subtitle}
                  onChange={(e) => setNewBanner({ ...newBanner, subtitle: e.target.value })}
                  placeholder="Banner description..."
                  className="md:col-span-3 rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-2 font-semibold text-white cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                    <span>{uploadingKey === 'banner-img' ? `${uploadProgress}%` : 'Image'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="sr-only"
                      onChange={(e) =>
                        uploadAdminMedia(
                          e.target.files?.[0],
                          'banner-img',
                          (url) => setNewBanner((prev) => ({ ...prev, imageUrl: url })),
                          'image',
                        )
                      }
                    />
                  </label>
                  <input
                    type="text"
                    value={newBanner.imageUrl}
                    onChange={(e) => setNewBanner({ ...newBanner, imageUrl: e.target.value })}
                    placeholder="Banner image URL"
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-2 font-semibold text-white cursor-pointer shrink-0">
                    <Film className="w-3.5 h-3.5 text-[#FE2C55]" aria-hidden="true" />
                    <span>{uploadingKey === 'banner-vid' ? `${uploadProgress}%` : 'Video'}</span>
                    <input
                      type="file"
                      accept="video/mp4,video/webm,video/quicktime"
                      className="sr-only"
                      onChange={(e) =>
                        uploadAdminMedia(
                          e.target.files?.[0],
                          'banner-vid',
                          (url) => setNewBanner((prev) => ({ ...prev, videoUrl: url })),
                          'video',
                        )
                      }
                    />
                  </label>
                  <input
                    type="text"
                    value={newBanner.videoUrl}
                    onChange={(e) => setNewBanner({ ...newBanner, videoUrl: e.target.value })}
                    placeholder="Optional video URL"
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <input
                  type="text"
                  value={newBanner.ctaLabel}
                  onChange={(e) => setNewBanner({ ...newBanner, ctaLabel: e.target.value })}
                  placeholder="CTA Button Label"
                  className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
                <input
                  type="text"
                  value={newBanner.ctaUrl}
                  onChange={(e) => setNewBanner({ ...newBanner, ctaUrl: e.target.value })}
                  placeholder="CTA Link (/artists or https://...)"
                  className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />
                <div className="md:col-span-3">
                  <button
                    type="submit"
                    disabled={savingBanner}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-4 py-2 font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{savingBanner ? 'Saving...' : 'Save Homepage Banner'}</span>
                  </button>
                </div>
              </form>

              {bannersList.length > 0 && (
                <div className="divide-y divide-white/10 pt-2 border-t border-white/10">
                  {bannersList.map((b) => {
                    const isEditingBanner = editingBannerId === b.id;
                    return (
                      <div key={b.id} className="py-3 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            {b.imageUrl && (
                              <img
                                src={b.imageUrl}
                                alt={b.title}
                                className="w-14 h-10 rounded object-cover border border-white/15"
                              />
                            )}
                            <div>
                              <p className="font-bold text-white">{b.title}</p>
                              <p className="text-white/55">
                                Key: {b.bannerKey} · Order: {b.sortOrder} ·{' '}
                                <span className={b.isActive ? 'text-emerald-400' : 'text-amber-300'}>
                                  {b.isActive ? 'Active' : 'Paused'}
                                </span>
                                {b.videoUrl ? ' · Has Video' : ''}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditingBanner) {
                                  setEditingBannerId(null);
                                } else {
                                  setEditingBannerId(b.id);
                                  setBannerEditForm({
                                    bannerKey: b.bannerKey || '',
                                    eyebrow: b.eyebrow || '',
                                    title: b.title || '',
                                    subtitle: b.subtitle || '',
                                    imageUrl: b.imageUrl || '',
                                    videoUrl: b.videoUrl || '',
                                    ctaLabel: b.ctaLabel || '',
                                    ctaUrl: b.ctaUrl || '',
                                    sortOrder: String(b.sortOrder ?? 0),
                                    isActive: Boolean(b.isActive),
                                  });
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-white hover:bg-white/10"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{isEditingBanner ? 'Close' : 'Edit'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleBanner(b)}
                              className="rounded-lg border border-white/15 px-3 py-1.5 text-white hover:bg-white/10"
                            >
                              {b.isActive ? 'Pause' : 'Activate'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBanner(b.id)}
                              className="rounded-lg border border-[#FE2C55]/45 px-3 py-1.5 text-[#FE2C55] hover:bg-[#FE2C55]/10"
                            >
                              Delete
                            </button>
                          </div>
                        </div>

                        {isEditingBanner && (
                          <div className="rounded-xl border border-white/15 bg-[#12141A] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <input
                              type="text"
                              value={bannerEditForm.bannerKey}
                              onChange={(e) =>
                                setBannerEditForm({ ...bannerEditForm, bannerKey: e.target.value })
                              }
                              placeholder="Banner Key"
                              className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                            <input
                              type="text"
                              value={bannerEditForm.eyebrow}
                              onChange={(e) =>
                                setBannerEditForm({ ...bannerEditForm, eyebrow: e.target.value })
                              }
                              placeholder="Eyebrow"
                              className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                            <input
                              type="text"
                              value={bannerEditForm.title}
                              onChange={(e) =>
                                setBannerEditForm({ ...bannerEditForm, title: e.target.value })
                              }
                              placeholder="Title"
                              className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                            <textarea
                              rows={2}
                              value={bannerEditForm.subtitle}
                              onChange={(e) =>
                                setBannerEditForm({ ...bannerEditForm, subtitle: e.target.value })
                              }
                              placeholder="Subtitle"
                              className="sm:col-span-3 rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                            <div className="flex items-center gap-2 sm:col-span-2">
                              <label className="inline-flex items-center gap-1 rounded bg-white/10 px-2.5 py-2 cursor-pointer shrink-0">
                                <Upload className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                                <span>Img</span>
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,image/gif"
                                  className="sr-only"
                                  onChange={(e) =>
                                    uploadAdminMedia(
                                      e.target.files?.[0],
                                      `edit-banner-img-${b.id}`,
                                      (url) =>
                                        setBannerEditForm((prev) => ({ ...prev, imageUrl: url })),
                                      'image',
                                    )
                                  }
                                />
                              </label>
                              <input
                                type="text"
                                value={bannerEditForm.imageUrl}
                                onChange={(e) =>
                                  setBannerEditForm({ ...bannerEditForm, imageUrl: e.target.value })
                                }
                                placeholder="Image URL"
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="inline-flex items-center gap-1 rounded bg-white/10 px-2.5 py-2 cursor-pointer shrink-0">
                                <Film className="w-3.5 h-3.5 text-[#FE2C55]" aria-hidden="true" />
                                <span>Vid</span>
                                <input
                                  type="file"
                                  accept="video/mp4,video/webm,video/quicktime"
                                  className="sr-only"
                                  onChange={(e) =>
                                    uploadAdminMedia(
                                      e.target.files?.[0],
                                      `edit-banner-vid-${b.id}`,
                                      (url) =>
                                        setBannerEditForm((prev) => ({ ...prev, videoUrl: url })),
                                      'video',
                                    )
                                  }
                                />
                              </label>
                              <input
                                type="text"
                                value={bannerEditForm.videoUrl}
                                onChange={(e) =>
                                  setBannerEditForm({ ...bannerEditForm, videoUrl: e.target.value })
                                }
                                placeholder="Video URL"
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <input
                              type="text"
                              value={bannerEditForm.ctaLabel}
                              onChange={(e) =>
                                setBannerEditForm({ ...bannerEditForm, ctaLabel: e.target.value })
                              }
                              placeholder="CTA Label"
                              className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                            <input
                              type="text"
                              value={bannerEditForm.ctaUrl}
                              onChange={(e) =>
                                setBannerEditForm({ ...bannerEditForm, ctaUrl: e.target.value })
                              }
                              placeholder="CTA URL"
                              className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                            <div className="flex items-center gap-2">
                              <input
                                type="number"
                                value={bannerEditForm.sortOrder}
                                onChange={(e) =>
                                  setBannerEditForm({ ...bannerEditForm, sortOrder: e.target.value })
                                }
                                placeholder="Order"
                                className="w-20 rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveBannerEdits(b.id)}
                                className="flex-1 rounded-lg bg-[#25F4EE] px-3 py-2 font-extrabold text-black"
                              >
                                Save Banner
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 2. FEATURED CREATORS SLIDER & PROFILES MANAGER (REPLACE PHOTOS + ADD NEW WITH DESCRIPTIONS) */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-6 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#FE2C55]">Featured Creators Showcase &amp; Slider</p>
                  <h2 className="mt-1 font-display text-xl font-bold text-white">
                    Replace Photos, Edit Descriptions &amp; Add Creators
                  </h2>
                  <p className="text-white/60 mt-1">
                    Uploading a photo or clicking Save Creator updates both the Home glowing slider and the Featured Creators page immediately and removes AI sample labels.
                  </p>
                </div>
                {featuredCreatorsList.some((c) => c.isIllustrativeSample) && (
                  <button
                    type="button"
                    disabled={removingAllSamples}
                    onClick={handleRemoveAllSampleCreators}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#FE2C55]/50 bg-[#FE2C55]/10 px-3.5 py-2 font-bold text-[#FE2C55] hover:bg-[#FE2C55]/20 disabled:opacity-50 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {removingAllSamples ? 'Removing Samples...' : 'Remove All AI Sample Profiles'}
                    </span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {featuredCreatorsList.map((fc) => {
                  const hasPendingDraft = Boolean(featuredDrafts[fc.id]);
                  const draft = featuredDrafts[fc.id] || {
                    name: fc.name,
                    primaryRole: fc.primaryRole,
                    portraitTone: fc.portraitTone || 'gold',
                    imageUrl: fc.imageUrl || '',
                    isIllustrativeSample: false,
                    isVerified: Boolean(fc.isVerified),
                    portfolioSummary: fc.portfolioSummary,
                    categoriesText: (fc.categories || []).join(', '),
                    availableFormatsText: (fc.availableFormats || []).join(', '),
                    countryLabel: fc.countryLabel || '',
                    audienceStatsLabel: fc.audienceStatsLabel || '',
                    languagesLabel: fc.languagesLabel || '',
                    previousCampaignsLabel: fc.previousCampaignsLabel || '',
                    safeguardingNote: fc.safeguardingNote || '',
                  };
                  const setDraft = (patch: Partial<typeof draft>) =>
                    setFeaturedDrafts((prev) => ({
                      ...prev,
                      [fc.id]: { ...draft, ...patch },
                    }));
                  const showMore = expandedFeaturedId === fc.id;
                  const libraryImages = mediaAssetsList.filter((m) => m.mediaType === 'image');

                  return (
                    <div key={fc.id} className="rounded-xl border border-white/15 bg-[#12141A] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold ${
                              fc.isIllustrativeSample
                                ? 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                                : 'bg-[#25F4EE]/15 text-[#25F4EE] border border-[#25F4EE]/30'
                            }`}
                          >
                            {fc.isIllustrativeSample ? 'AI Sample (edit or upload photo to replace)' : 'Live Showcase Entry'}
                          </span>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-white/85">
                            <input
                              type="checkbox"
                              checked={draft.isVerified}
                              onChange={(e) => setDraft({ isVerified: e.target.checked })}
                              className="rounded border-white/25 bg-black text-[#1D9BF0]"
                            />
                            <VerifiedBadge size="sm" showLabel label="Blue Tick" />
                          </label>
                        </div>
                        {hasPendingDraft && (
                          <span className="text-[11px] font-semibold text-amber-300">
                            Unsaved edits
                          </span>
                        )}
                      </div>

                      <div className="flex items-start gap-3">
                        <div className="w-20 h-24 rounded-lg overflow-hidden bg-black border border-white/15 shrink-0 flex items-center justify-center">
                          {draft.imageUrl ? (
                            <img
                              src={draft.imageUrl}
                              alt={draft.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="font-display text-lg font-bold text-[#25F4EE]">
                              {draft.name.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="flex-1 space-y-2 min-w-0">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={draft.name}
                              onChange={(e) => setDraft({ name: e.target.value })}
                              placeholder="Creator Name"
                              className="rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white font-bold"
                            />
                            <input
                              type="text"
                              value={draft.primaryRole}
                              onChange={(e) => setDraft({ primaryRole: e.target.value })}
                              placeholder="Role / Category"
                              className="rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 font-semibold text-white cursor-pointer">
                              <Upload className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                              <span>
                                {uploadingKey === `fc-${fc.id}` ? `Uploading ${uploadProgress}%` : 'Change Photo'}
                              </span>
                              <input
                                type="file"
                                accept="image/*"
                                className="sr-only"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = '';
                                  uploadAdminImage(
                                    file,
                                    `fc-${fc.id}`,
                                    async (url) => {
                                      const nextDraft = {
                                        ...draft,
                                        imageUrl: url,
                                        isIllustrativeSample: false,
                                      };
                                      setDraft({ imageUrl: url, isIllustrativeSample: false });
                                      await handleSaveFeaturedCreator(fc, nextDraft);
                                    },
                                    { skipDefaultToast: true },
                                  );
                                }}
                              />
                            </label>
                            {draft.imageUrl && (
                              <button
                                type="button"
                                onClick={() => setDraft({ imageUrl: '' })}
                                className="rounded-lg border border-white/15 px-2.5 py-1.5 text-white/75 hover:bg-white/10"
                              >
                                Clear Photo
                              </button>
                            )}
                            <input
                              type="text"
                              value={draft.imageUrl}
                              onChange={(e) => setDraft({ imageUrl: e.target.value })}
                              placeholder="Photo path or URL"
                              className="flex-1 min-w-[140px] rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white"
                            />
                          </div>
                          {libraryImages.length > 0 && (
                            <select
                              value=""
                              onChange={(e) => {
                                if (e.target.value) {
                                  setDraft({ imageUrl: e.target.value, isIllustrativeSample: false });
                                }
                              }}
                              className="w-full rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white/80"
                            >
                              <option value="">Or choose from Media Library ({libraryImages.length})...</option>
                              {libraryImages.map((asset) => (
                                <option key={asset.id} value={asset.publicUrl}>
                                  {asset.originalFilename || asset.storagePath}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={draft.portfolioSummary}
                        onChange={(e) => setDraft({ portfolioSummary: e.target.value })}
                        placeholder="Creator profile description"
                        className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                      />

                      {showMore && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/10">
                          <select
                            value={draft.portraitTone}
                            onChange={(e) =>
                              setDraft({
                                portraitTone: e.target.value as 'gold' | 'cobalt' | 'ember' | 'stone',
                              })
                            }
                            className="rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white"
                          >
                            <option value="gold">Accent: Gold</option>
                            <option value="cobalt">Accent: Cyan</option>
                            <option value="ember">Accent: Pink</option>
                            <option value="stone">Accent: Stone</option>
                          </select>
                          <input
                            type="text"
                            value={draft.countryLabel}
                            onChange={(e) => setDraft({ countryLabel: e.target.value })}
                            placeholder="Country / Region label"
                            className="rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white"
                          />
                          <input
                            type="text"
                            value={draft.categoriesText}
                            onChange={(e) => setDraft({ categoriesText: e.target.value })}
                            placeholder="Categories (comma-separated)"
                            className="rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white"
                          />
                          <input
                            type="text"
                            value={draft.languagesLabel}
                            onChange={(e) => setDraft({ languagesLabel: e.target.value })}
                            placeholder="Languages label"
                            className="rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white"
                          />
                          <input
                            type="text"
                            value={draft.audienceStatsLabel}
                            onChange={(e) => setDraft({ audienceStatsLabel: e.target.value })}
                            placeholder="Audience stats label"
                            className="rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white"
                          />
                          <input
                            type="text"
                            value={draft.previousCampaignsLabel}
                            onChange={(e) => setDraft({ previousCampaignsLabel: e.target.value })}
                            placeholder="Previous campaigns label"
                            className="rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white"
                          />
                          <input
                            type="text"
                            value={draft.availableFormatsText}
                            onChange={(e) => setDraft({ availableFormatsText: e.target.value })}
                            placeholder="Available formats (comma-separated)"
                            className="sm:col-span-2 rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white"
                          />
                          <input
                            type="text"
                            value={draft.safeguardingNote}
                            onChange={(e) => setDraft({ safeguardingNote: e.target.value })}
                            placeholder="Safeguarding note (optional)"
                            className="sm:col-span-2 rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white"
                          />
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleDeleteFeaturedCreator(fc)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#FE2C55]/45 px-3 py-1.5 text-[#FE2C55] hover:bg-[#FE2C55]/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setExpandedFeaturedId(showMore ? null : fc.id)}
                            className="rounded-lg border border-white/15 px-3 py-1.5 text-white/80 hover:bg-white/10"
                          >
                            {showMore ? 'Less Fields' : 'All Profile Fields'}
                          </button>
                        </div>
                        <button
                          type="button"
                          disabled={savingFeaturedId === fc.id}
                          onClick={() => handleSaveFeaturedCreator(fc)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#25F4EE] px-4 py-1.5 font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50"
                        >
                          <Save className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{savingFeaturedId === fc.id ? 'Saving...' : 'Save Creator'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add New Featured Creator with Photo & Custom Description */}
              <form
                onSubmit={handleCreateFeaturedCreator}
                className="rounded-xl border border-[#25F4EE]/30 bg-[#080B10] p-5 space-y-4"
              >
                <p className="font-bold text-[#25F4EE]">+ Add New Creator to Showcase &amp; Slider</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={newFeaturedCreator.name}
                    onChange={(e) =>
                      setNewFeaturedCreator({ ...newFeaturedCreator, name: e.target.value })
                    }
                    placeholder="Creator Stage Name *"
                    className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                  <input
                    type="text"
                    value={newFeaturedCreator.primaryRole}
                    onChange={(e) =>
                      setNewFeaturedCreator({ ...newFeaturedCreator, primaryRole: e.target.value })
                    }
                    placeholder="Role (e.g. Dance / Comedy)"
                    className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                  <select
                    value={newFeaturedCreator.portraitTone}
                    onChange={(e) =>
                      setNewFeaturedCreator({
                        ...newFeaturedCreator,
                        portraitTone: e.target.value as 'gold' | 'cobalt' | 'ember' | 'stone',
                      })
                    }
                    className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  >
                    <option value="gold">Accent: Gold</option>
                    <option value="cobalt">Accent: Cyan</option>
                    <option value="ember">Accent: Pink</option>
                    <option value="stone">Accent: Stone</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={newFeaturedCreator.categoriesText}
                    onChange={(e) =>
                      setNewFeaturedCreator({ ...newFeaturedCreator, categoriesText: e.target.value })
                    }
                    placeholder="Categories (comma-separated, e.g. Dance, Afrobeats)"
                    className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                  <input
                    type="text"
                    value={newFeaturedCreator.availableFormatsText}
                    onChange={(e) =>
                      setNewFeaturedCreator({
                        ...newFeaturedCreator,
                        availableFormatsText: e.target.value,
                      })
                    }
                    placeholder="Formats (comma-separated, e.g. TikTok Challenge, Reels)"
                    className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {newFeaturedCreator.imageUrl && (
                    <img
                      src={newFeaturedCreator.imageUrl}
                      alt="New creator preview"
                      className="w-14 h-16 rounded-lg object-cover border border-white/15"
                    />
                  )}
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-2 font-semibold text-white cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                    <span>
                      {uploadingKey === 'new-fc' ? `Uploading ${uploadProgress}%` : 'Upload Creator Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        uploadAdminImage(file, 'new-fc', (url) =>
                          setNewFeaturedCreator((prev) => ({ ...prev, imageUrl: url })),
                        );
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={newFeaturedCreator.imageUrl}
                    onChange={(e) =>
                      setNewFeaturedCreator({ ...newFeaturedCreator, imageUrl: e.target.value })
                    }
                    placeholder="Or paste photo URL (https://...)"
                    className="flex-1 min-w-[200px] rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>

                <textarea
                  rows={2}
                  value={newFeaturedCreator.portfolioSummary}
                  onChange={(e) =>
                    setNewFeaturedCreator({
                      ...newFeaturedCreator,
                      portfolioSummary: e.target.value,
                    })
                  }
                  placeholder="Creator bio & collaboration description (optional)"
                  className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs text-white/85 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newFeaturedCreator.isVerified}
                      onChange={(e) =>
                        setNewFeaturedCreator({
                          ...newFeaturedCreator,
                          isVerified: e.target.checked,
                        })
                      }
                      className="rounded border-white/25 bg-black"
                    />
                    <VerifiedBadge size="sm" showLabel label="Verify with Blue Tick on Slide" />
                  </label>
                  <button
                    type="submit"
                    disabled={creatingFeatured}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-4 py-2 font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>{creatingFeatured ? 'Adding...' : 'Add Featured Creator Live'}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* 3. FULL WEBSITE CONTENT, HERO PHOTOS & ALL PAGES EDITOR */}
            <form onSubmit={handleSaveSiteConfig} className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-6 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
                <div>
                  <p className="text-xs font-bold text-[#FE2C55]">Full Website Editor</p>
                  <h2 className="mt-1 font-display text-xl font-bold text-white">
                    Edit Hero Photo, Home Copy, Portal Cards, Footer &amp; Every Page
                  </h2>
                </div>
                <button
                  type="submit"
                  disabled={savingSiteConfig}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-2.5 font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>{savingSiteConfig ? 'Saving...' : 'Save All Site Changes'}</span>
                </button>
              </div>

              {/* Hero Image Upload + URL */}
              <div className="rounded-xl border border-white/10 bg-[#12141A] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white">Homepage Hero Main Photo</span>
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 font-semibold text-white cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                    <span>{uploadingKey === 'hero-img' ? `Uploading ${uploadProgress}%` : 'Change Hero Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setSiteConfigDirty(true);
                        uploadAdminImage(
                          file,
                          'hero-img',
                          async (url) => {
                            setSiteForm((prev) => ({ ...prev, heroImageUrl: url }));
                            await persistSiteImagePatch({ heroImageUrl: url }, 'Hero photo');
                          },
                          { skipDefaultToast: true },
                        );
                      }}
                    />
                  </label>
                </div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  {siteForm.heroImageUrl && (
                    <img
                      src={siteForm.heroImageUrl}
                      alt="Hero preview"
                      className="w-28 h-18 rounded-lg object-cover border border-white/15 shrink-0"
                    />
                  )}
                  <input
                    type="text"
                    value={siteForm.heroImageUrl}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, heroImageUrl: e.target.value });
                    }}
                    placeholder="Hero photo URL or /api/uploads/..."
                    className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                  />
                </div>
              </div>

              {/* Official Brand Photo & Showcase (Below Featured Slides) */}
              <div className="rounded-xl border border-white/10 bg-[#12141A] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-white">
                    Official Brand Photo (Below Featured Slides)
                  </span>
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 font-semibold text-white cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                    <span>
                      {uploadingKey === 'official-showcase'
                        ? `Uploading ${uploadProgress}%`
                        : 'Upload Official Photo'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setSiteConfigDirty(true);
                        uploadAdminImage(
                          file,
                          'official-showcase',
                          async (url) => {
                            setSiteForm((prev) => ({
                              ...prev,
                              officialShowcaseImageUrl: url,
                            }));
                            await persistSiteImagePatch(
                              { officialShowcaseImageUrl: url },
                              'Official Brand photo',
                            );
                          },
                          { skipDefaultToast: true },
                        );
                      }}
                    />
                  </label>
                </div>
                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
                  {siteForm.officialShowcaseImageUrl && (
                    <img
                      src={siteForm.officialShowcaseImageUrl}
                      alt="Official VYBZ showcase preview"
                      className="w-20 h-24 rounded-lg object-cover border border-white/15 shrink-0"
                    />
                  )}
                  <input
                    type="text"
                    value={siteForm.officialShowcaseImageUrl}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({
                        ...siteForm,
                        officialShowcaseImageUrl: e.target.value,
                      });
                    }}
                    placeholder="/assets/aistudio/... or /api/uploads/..."
                    className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block font-semibold text-white/75 mb-1">
                      Official Showcase Eyebrow
                    </label>
                    <input
                      type="text"
                      value={siteForm.officialShowcaseEyebrow}
                      onChange={(e) => {
                        setSiteConfigDirty(true);
                        setSiteForm({
                          ...siteForm,
                          officialShowcaseEyebrow: e.target.value,
                        });
                      }}
                      className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-white/75 mb-1">
                      Official Showcase Title
                    </label>
                    <input
                      type="text"
                      value={siteForm.officialShowcaseTitle}
                      onChange={(e) => {
                        setSiteConfigDirty(true);
                        setSiteForm({
                          ...siteForm,
                          officialShowcaseTitle: e.target.value,
                        });
                      }}
                      className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block font-semibold text-white/75 mb-1">
                      Official Showcase Description
                    </label>
                    <textarea
                      rows={2}
                      value={siteForm.officialShowcaseBody}
                      onChange={(e) => {
                        setSiteConfigDirty(true);
                        setSiteForm({
                          ...siteForm,
                          officialShowcaseBody: e.target.value,
                        });
                      }}
                      className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Hero Eyebrow</label>
                  <input
                    type="text"
                    value={siteForm.heroEyebrow}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, heroEyebrow: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Main Hero Title</label>
                  <input
                    type="text"
                    value={siteForm.heroTitle}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, heroTitle: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-semibold text-white/75 mb-1">Hero Subtitle</label>
                  <textarea
                    rows={2}
                    value={siteForm.heroSubtitle}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, heroSubtitle: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Primary Button Label</label>
                  <input
                    type="text"
                    value={siteForm.heroPrimaryBtn}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, heroPrimaryBtn: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Secondary Button Label</label>
                  <input
                    type="text"
                    value={siteForm.heroSecondaryBtn}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, heroSecondaryBtn: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Third Button Label</label>
                  <input
                    type="text"
                    value={siteForm.heroTertiaryBtn}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, heroTertiaryBtn: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Featured Section Eyebrow</label>
                  <input
                    type="text"
                    value={siteForm.featuredSectionEyebrow}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, featuredSectionEyebrow: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Featured Section Title</label>
                  <input
                    type="text"
                    value={siteForm.featuredSectionTitle}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, featuredSectionTitle: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Hero Badge Left</label>
                  <input
                    type="text"
                    value={siteForm.heroBadgeLeft}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, heroBadgeLeft: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Hero Badge Right</label>
                  <input
                    type="text"
                    value={siteForm.heroBadgeRight}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, heroBadgeRight: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-white/10">
                <h3 className="font-bold text-white">Home Portal Cards</h3>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                  {siteForm.cards.map((card, idx) => (
                    <div key={card.id} className="rounded-xl border border-white/10 bg-[#12141A] p-4 space-y-2.5">
                      <input
                        type="text"
                        value={card.eyebrow}
                        onChange={(e) => {
                          setSiteConfigDirty(true);
                          const cards = siteForm.cards.slice();
                          cards[idx] = { ...card, eyebrow: e.target.value };
                          setSiteForm({ ...siteForm, cards });
                        }}
                        placeholder="Eyebrow"
                        className="w-full rounded-lg border border-white/15 bg-black px-3 py-1.5 text-white"
                      />
                      <input
                        type="text"
                        value={card.title}
                        onChange={(e) => {
                          setSiteConfigDirty(true);
                          const cards = siteForm.cards.slice();
                          cards[idx] = { ...card, title: e.target.value };
                          setSiteForm({ ...siteForm, cards });
                        }}
                        placeholder="Card Title"
                        className="w-full rounded-lg border border-white/15 bg-black px-3 py-1.5 text-white font-bold"
                      />
                      <textarea
                        rows={3}
                        value={card.description}
                        onChange={(e) => {
                          setSiteConfigDirty(true);
                          const cards = siteForm.cards.slice();
                          cards[idx] = { ...card, description: e.target.value };
                          setSiteForm({ ...siteForm, cards });
                        }}
                        placeholder="Card description"
                        className="w-full rounded-lg border border-white/15 bg-black px-3 py-1.5 text-white"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={card.ctaLabel}
                          onChange={(e) => {
                            setSiteConfigDirty(true);
                            const cards = siteForm.cards.slice();
                            cards[idx] = { ...card, ctaLabel: e.target.value };
                            setSiteForm({ ...siteForm, cards });
                          }}
                          placeholder="Button"
                          className="rounded-lg border border-white/15 bg-black px-2.5 py-1.5 text-white"
                        />
                        <select
                          value={card.path}
                          onChange={(e) => {
                            setSiteConfigDirty(true);
                            const cards = siteForm.cards.slice();
                            cards[idx] = { ...card, path: e.target.value as RoutePath };
                            setSiteForm({ ...siteForm, cards });
                          }}
                          className="rounded-lg border border-white/15 bg-black px-2 py-1.5 text-white"
                        >
                          {CARD_ROUTE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* All 8 Subpages Titles, Copy & Photos Editor */}
              <div className="space-y-4 pt-4 border-t border-white/10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-white">Edit Every Website Page (Titles, Copy &amp; Photos)</h3>
                    <p className="text-white/55">
                      Pick any page below to change its headline, subtitle, and header photo.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {PAGE_EDITOR_LABELS.map((pg) => (
                    <button
                      key={pg.key}
                      type="button"
                      onClick={() => setActivePageKey(pg.key)}
                      className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                        activePageKey === pg.key
                          ? 'bg-[#FE2C55] text-white'
                          : 'bg-[#12141A] border border-white/10 text-white/70 hover:text-white'
                      }`}
                    >
                      {pg.label}
                    </button>
                  ))}
                </div>

                {(() => {
                  const activePg = siteForm.pages[activePageKey];
                  const updatePageField = (field: string, value: string) => {
                    setSiteConfigDirty(true);
                    setSiteForm((prev) => ({
                      ...prev,
                      ...(activePageKey === 'sponsorship' && field === 'imageUrl'
                        ? { sponsorshipHeroImageUrl: value }
                        : {}),
                      pages: {
                        ...prev.pages,
                        [activePageKey]: {
                          ...prev.pages[activePageKey],
                          [field]: value,
                        },
                      },
                    }));
                  };

                  return (
                    <div className="rounded-xl border border-white/15 bg-[#12141A] p-4 space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-semibold text-white/75 mb-1">Page Eyebrow</label>
                          <input
                            type="text"
                            value={activePg.eyebrow}
                            onChange={(e) => updatePageField('eyebrow', e.target.value)}
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-white/75 mb-1">Page Title</label>
                          <input
                            type="text"
                            value={activePg.title}
                            onChange={(e) => updatePageField('title', e.target.value)}
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className="block font-semibold text-white/75 mb-1">Page Description / Subtitle</label>
                          <textarea
                            rows={2}
                            value={activePg.subtitle}
                            onChange={(e) => updatePageField('subtitle', e.target.value)}
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                        </div>

                        <div className="md:col-span-2 flex flex-wrap items-center gap-3 pt-1">
                          {activePg.imageUrl && (
                            <img
                              src={activePg.imageUrl}
                              alt={`${activePageKey} banner preview`}
                              className="w-20 h-14 rounded-lg object-cover border border-white/15"
                            />
                          )}
                          <label className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/15 px-3 py-2 font-semibold text-white cursor-pointer">
                            <Upload className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                            <span>
                              {uploadingKey === `page-${activePageKey}`
                                ? 'Uploading...'
                                : 'Upload Page Photo'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                const pageKey = activePageKey;
                                setSiteConfigDirty(true);
                                uploadAdminImage(
                                  file,
                                  `page-${pageKey}`,
                                  async (url) => {
                                    updatePageField('imageUrl', url);
                                    await persistSiteImagePatch(
                                      {
                                        ...(pageKey === 'sponsorship' ? { sponsorshipHeroImageUrl: url } : {}),
                                        pages: { [pageKey]: { imageUrl: url } },
                                      },
                                      `${pageKey} page photo`,
                                    );
                                  },
                                  { skipDefaultToast: true },
                                );
                              }}
                            />
                          </label>
                          <input
                            type="text"
                            value={activePg.imageUrl || ''}
                            onChange={(e) => updatePageField('imageUrl', e.target.value)}
                            placeholder="Optional banner photo URL or /api/uploads/..."
                            className="flex-1 min-w-[200px] rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                        </div>

                        {activePageKey === 'about' && (
                          <>
                            <div>
                              <label className="block font-semibold text-white/75 mb-1">Vision Heading</label>
                              <input
                                type="text"
                                value={siteForm.pages.about.visionTitle}
                                onChange={(e) => updatePageField('visionTitle', e.target.value)}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-white/75 mb-1">Mission Heading</label>
                              <input
                                type="text"
                                value={siteForm.pages.about.missionTitle}
                                onChange={(e) => updatePageField('missionTitle', e.target.value)}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-white/75 mb-1">Vision Text</label>
                              <textarea
                                rows={2}
                                value={siteForm.pages.about.visionBody}
                                onChange={(e) => updatePageField('visionBody', e.target.value)}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold text-white/75 mb-1">Mission Text</label>
                              <textarea
                                rows={2}
                                value={siteForm.pages.about.missionBody}
                                onChange={(e) => updatePageField('missionBody', e.target.value)}
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                          </>
                        )}

                        {activePageKey === 'contact' && (
                          <div className="md:col-span-2">
                            <label className="block font-semibold text-white/75 mb-1">Official Contact Email</label>
                            <input
                              type="text"
                              value={siteForm.pages.contact.contactEmail}
                              onChange={(e) => updatePageField('contactEmail', e.target.value)}
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/10">
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Final CTA Heading</label>
                  <input
                    type="text"
                    value={siteForm.finalCtaTitle}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, finalCtaTitle: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Final CTA Subtitle</label>
                  <input
                    type="text"
                    value={siteForm.finalCtaSubtitle}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, finalCtaSubtitle: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Final CTA Primary Button</label>
                  <input
                    type="text"
                    value={siteForm.finalCtaPrimaryBtn}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, finalCtaPrimaryBtn: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Final CTA Secondary Button</label>
                  <input
                    type="text"
                    value={siteForm.finalCtaSecondaryBtn}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, finalCtaSecondaryBtn: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Footer Tagline</label>
                  <input
                    type="text"
                    value={siteForm.footerTagline}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, footerTagline: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-white/75 mb-1">Footer Description</label>
                  <input
                    type="text"
                    value={siteForm.footerSubtext}
                    onChange={(e) => {
                      setSiteConfigDirty(true);
                      setSiteForm({ ...siteForm, footerSubtext: e.target.value });
                    }}
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={savingSiteConfig}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-6 py-2.5 font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>{savingSiteConfig ? 'Saving...' : 'Save All Site Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* TAB 2.5: PENDING WITHDRAWALS & 26TH DISBURSEMENTS */}
        {activeTab === 'withdrawals' && (
          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#FE2C55]">
                  <Wallet className="w-4 h-4" aria-hidden="true" />
                  <span>26th Monthly Payout Queue</span>
                </div>
                <h2 className="mt-1 font-display text-xl font-bold text-white">
                  Creator Withdrawal Requests (M-Pesa · Wire Transfer · PayPal)
                </h2>
                <p className="text-xs text-white/60 mt-1">
                  Review requested details, send funds on the 26th ({overview.payoutSchedule.nextPayoutLabel}),
                  then click <strong>Complete &amp; Paid</strong>. Declining returns the reserved balance to
                  the creator.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#12141A] border border-white/10">
                {(
                  [
                    ['all', 'All'],
                    ['pending', 'Pending'],
                    ['approved', 'Approved'],
                    ['completed', 'Completed'],
                    ['declined', 'Declined'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setWithdrawalFilter(key)}
                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                      withdrawalFilter === key
                        ? 'bg-[#25F4EE] text-black'
                        : 'text-white/70 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const allW = overview.withdrawalRequests || [];
              const filtered =
                withdrawalFilter === 'all'
                  ? allW
                  : allW.filter((w) => w.status === withdrawalFilter);

              if (filtered.length === 0) {
                return (
                  <p className="text-sm text-white/60 py-10 text-center border-t border-white/10">
                    No withdrawal requests match this filter yet.
                  </p>
                );
              }

              return (
                <div className="divide-y divide-white/10 border-t border-white/10">
                  {filtered.map((w) => (
                    <div key={w.id} className="py-5 space-y-4">
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-2 text-xs min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-white/50">{w.referenceId}</span>
                            <span>·</span>
                            <span className="font-bold text-white text-sm">{w.creatorStageName}</span>
                            <span>·</span>
                            <span className="text-white/70">{w.payoutCycleLabel}</span>
                            <span>·</span>
                            {w.status === 'completed' && (
                              <span className="font-bold text-emerald-400">Completed &amp; Paid</span>
                            )}
                            {w.status === 'approved' && (
                              <span className="font-bold text-[#25F4EE]">Approved for 26th</span>
                            )}
                            {w.status === 'pending' && (
                              <span className="font-bold text-amber-300">Pending Approval</span>
                            )}
                            {w.status === 'declined' && (
                              <span className="font-bold text-[#FE2C55]">Declined</span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-white/70">
                            <span>{w.creatorEmail}</span>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(w.creatorEmail, 'creator email')}
                              className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-[11px] text-white/80 hover:border-[#25F4EE] hover:text-[#25F4EE]"
                            >
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copy Email</span>
                            </button>
                            <a
                              href={buildMailtoHref(
                                w.creatorEmail,
                                `VYBZ NETWORK Payout Update (${w.referenceId})`,
                                `Hello ${w.creatorStageName},\n\nRegarding your withdrawal request ${w.referenceId} for $${w.amountUsd.toFixed(2)} (${w.payoutCycleLabel}):\n`,
                              )}
                              className="inline-flex items-center gap-1 rounded border border-[#25F4EE]/40 px-2 py-0.5 text-[11px] text-[#25F4EE] hover:bg-[#25F4EE]/10"
                            >
                              <Mail className="w-3 h-3" aria-hidden="true" />
                              <span>Reply Email</span>
                            </a>
                          </div>

                          {/* Destination Account Box */}
                          <div className="rounded-xl border border-white/10 bg-[#12141A] p-3.5 space-y-1.5">
                            {w.method === 'mpesa' && (
                              <>
                                <p className="font-bold text-[#25F4EE]">Method: M-Pesa / Mobile Money</p>
                                <p className="text-white/85">
                                  Name: <strong>{w.paymentDetails.mpesaFullName}</strong> · Network:{' '}
                                  {w.paymentDetails.mpesaNetwork}
                                </p>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-white">
                                    Phone: {w.paymentDetails.mpesaPhone}
                                  </span>
                                  {w.paymentDetails.mpesaPhone && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        copyToClipboard(w.paymentDetails.mpesaPhone || '', 'M-Pesa number')
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-[11px] hover:text-[#25F4EE]"
                                    >
                                      <Copy className="w-3 h-3" aria-hidden="true" />
                                      <span>Copy Number</span>
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                            {w.method === 'wire_transfer' && (
                              <>
                                <p className="font-bold text-[#25F4EE]">Method: Bank Wire Transfer</p>
                                <p className="text-white/85">
                                  Holder: <strong>{w.paymentDetails.bankAccountName}</strong> · Bank:{' '}
                                  {w.paymentDetails.bankName} ({w.paymentDetails.bankCountry})
                                </p>
                                <div className="flex flex-wrap items-center gap-2 font-mono text-white">
                                  <span>Account/IBAN: {w.paymentDetails.bankAccountNumber}</span>
                                  <span>· SWIFT: {w.paymentDetails.bankSwiftCode}</span>
                                  {w.paymentDetails.bankAccountNumber && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        copyToClipboard(
                                          w.paymentDetails.bankAccountNumber || '',
                                          'Account/IBAN',
                                        )
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-[11px] font-sans hover:text-[#25F4EE]"
                                    >
                                      <Copy className="w-3 h-3" aria-hidden="true" />
                                      <span>Copy Account</span>
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                            {w.method === 'paypal' && (
                              <>
                                <p className="font-bold text-[#25F4EE]">Method: PayPal</p>
                                <p className="text-white/85">
                                  Account Holder: <strong>{w.paymentDetails.paypalAccountName}</strong>
                                </p>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-white">
                                    PayPal Email: {w.paymentDetails.paypalEmail}
                                  </span>
                                  {w.paymentDetails.paypalEmail && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        copyToClipboard(w.paymentDetails.paypalEmail || '', 'PayPal email')
                                      }
                                      className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-[11px] hover:text-[#25F4EE]"
                                    >
                                      <Copy className="w-3 h-3" aria-hidden="true" />
                                      <span>Copy PayPal</span>
                                    </button>
                                  )}
                                </div>
                              </>
                            )}
                            {w.creatorNote && (
                              <p className="text-white/60 pt-1">Creator note: {w.creatorNote}</p>
                            )}
                          </div>
                        </div>

                        <div className="space-y-3 lg:text-right shrink-0 lg:w-96">
                          <div>
                            <p className="text-[11px] text-white/50">Requested Amount</p>
                            <p className="font-display text-2xl font-extrabold tabular-nums text-[#25F4EE]">
                              ${w.amountUsd.toFixed(2)}
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                            <input
                              type="text"
                              placeholder="Tx / Receipt Ref"
                              value={withdrawalTxInputs[w.id] ?? w.transactionRef ?? ''}
                              onChange={(e) =>
                                setWithdrawalTxInputs({
                                  ...withdrawalTxInputs,
                                  [w.id]: e.target.value,
                                })
                              }
                              className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white font-mono"
                            />
                            <input
                              type="text"
                              placeholder="Admin note"
                              value={noteInputs[`wd-${w.id}`] ?? w.adminNote ?? ''}
                              onChange={(e) =>
                                setNoteInputs({
                                  ...noteInputs,
                                  [`wd-${w.id}`]: e.target.value,
                                })
                              }
                              className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                            />
                          </div>

                          <div className="flex flex-wrap lg:justify-end gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => handleReviewWithdrawal(w.id, 'approved')}
                              className="rounded-lg bg-[#25F4EE] px-3 py-2 font-extrabold text-black hover:bg-[#52F7F2]"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewWithdrawal(w.id, 'completed')}
                              className="rounded-lg bg-emerald-500 px-3 py-2 font-extrabold text-black hover:bg-emerald-400"
                            >
                              Complete &amp; Paid
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewWithdrawal(w.id, 'pending')}
                              className="rounded-lg border border-amber-400/50 px-3 py-2 font-bold text-amber-300 hover:bg-amber-400/10"
                            >
                              Pending
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewWithdrawal(w.id, 'declined')}
                              className="rounded-lg border border-[#FE2C55]/50 px-3 py-2 font-bold text-[#FE2C55] hover:bg-[#FE2C55]/10"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
            {/* Affiliation Anytime Withdrawals Queue ($0 Min) */}
            <div className="pt-6 border-t border-white/10 space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#25F4EE]">
                  Affiliation Anytime Withdrawals ($0 Min · {(overview.affiliationWithdrawals || []).length})
                </h3>
                <p className="text-xs text-white/60 mt-0.5">
                  Creator &amp; artist referral payouts ($10 per 5 qualified users). Approve or mark Paid immediately anytime.
                </p>
              </div>
              {(!overview.affiliationWithdrawals || overview.affiliationWithdrawals.length === 0) ? (
                <p className="text-xs text-white/55">No affiliation withdrawal requests yet.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {overview.affiliationWithdrawals.map((aw) => (
                    <div key={aw.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-white/50">{aw.referenceId}</span>
                          <span>·</span>
                          <span className="font-bold text-white">{aw.stageName}</span>
                          <span>·</span>
                          <span className="text-white/65">{aw.userRole} · {aw.email}</span>
                          <span>·</span>
                          <span
                            className={`font-bold ${
                              aw.status === 'completed'
                                ? 'text-emerald-400'
                                : aw.status === 'approved'
                                  ? 'text-[#25F4EE]'
                                  : aw.status === 'declined'
                                    ? 'text-[#FE2C55]'
                                    : 'text-amber-300'
                            }`}
                          >
                            {aw.status}
                          </span>
                        </div>
                        <p className="text-white/80 font-mono">
                          {aw.method === 'mpesa'
                            ? `M-Pesa: ${aw.paymentDetails.mpesaFullName || ''} (${aw.paymentDetails.mpesaPhone || ''})`
                            : aw.method === 'wire_transfer'
                              ? `Wire: ${aw.paymentDetails.bankName || ''} · ${aw.paymentDetails.bankAccountNumber || ''}`
                              : `PayPal: ${aw.paymentDetails.paypalEmail || ''}`}
                        </p>
                        {aw.note && <p className="text-white/55">User note: {aw.note}</p>}
                      </div>
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
                        <span className="font-mono text-lg font-extrabold text-[#25F4EE] mr-2">
                          ${aw.amountUsd.toFixed(2)}
                        </span>
                        <input
                          type="text"
                          placeholder="Tx Ref"
                          value={withdrawalTxInputs[`aff-${aw.id}`] ?? aw.transactionRef ?? ''}
                          onChange={(e) =>
                            setWithdrawalTxInputs({
                              ...withdrawalTxInputs,
                              [`aff-${aw.id}`]: e.target.value,
                            })
                          }
                          className="w-28 rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 font-mono text-white"
                        />
                        <input
                          type="text"
                          placeholder="Admin note"
                          value={noteInputs[`aff-${aw.id}`] ?? aw.adminNote ?? ''}
                          onChange={(e) =>
                            setNoteInputs({
                              ...noteInputs,
                              [`aff-${aw.id}`]: e.target.value,
                            })
                          }
                          className="w-32 rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleReviewAffiliationWithdrawal(aw.id, 'approved')}
                          className="rounded-lg bg-[#25F4EE] px-2.5 py-1.5 font-bold text-black"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewAffiliationWithdrawal(aw.id, 'completed')}
                          className="rounded-lg bg-emerald-500 px-2.5 py-1.5 font-bold text-black"
                        >
                          Paid
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReviewAffiliationWithdrawal(aw.id, 'declined')}
                          className="rounded-lg border border-[#FE2C55]/50 px-2.5 py-1.5 font-bold text-[#FE2C55]"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Peer-to-Peer Chat Removed Notice */}
            <div className="pt-6 border-t border-white/10">
              <div className="rounded-xl border border-white/10 bg-[#12141A] p-4 flex items-center gap-3 text-xs text-white/70">
                <Shield className="w-4 h-4 text-[#25F4EE] shrink-0" aria-hidden="true" />
                <p>
                  Peer-to-peer chat and paid chat unlocks are disabled for member privacy. Creators
                  and Artists collaborate exclusively through <strong>Sounds &amp; Winners</strong>,
                  while only the <strong>Top 20 Leaderboard</strong> is visible across accounts.
                </p>
              </div>
            </div>

            {/* 26th Payouts History Ledger */}
            <div className="pt-6 border-t border-white/10 space-y-3">
              <h3 className="font-display text-lg font-bold text-white">
                Recorded 26th Payouts History ({overview.payouts.length})
              </h3>
              {overview.payouts.length === 0 ? (
                <p className="text-xs text-white/55">No settled 26th payouts recorded yet.</p>
              ) : (
                <div className="divide-y divide-white/10 text-xs">
                  {overview.payouts.map((p) => (
                    <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-bold text-white">
                          {p.creatorStageName}{' '}
                          <span className="font-mono text-white/50">({p.referenceId})</span>
                        </p>
                        <p className="text-white/60">
                          {p.payoutDateLabel} · Method: {p.method} ·{' '}
                          {new Date(p.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <p className="font-mono font-extrabold text-sm text-emerald-400">
                        ${p.amountUsd.toFixed(2)} PAID
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3B: 5-TIER PACKAGES, FULL ADMIN EDITOR & PAYMENT METHODS */}
        {activeTab === 'packages' && (
          <div className="space-y-6">
            {/* Package Purchase Requests */}
            <div className="rounded-2xl border border-[#25F4EE]/35 bg-[#0B0C10] p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-[#25F4EE]">
                    <Crown className="w-4 h-4" aria-hidden="true" />
                    <span>Membership &amp; Custom Plan Payments</span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-white mt-0.5">
                    Package Purchase Requests ({(overview.packageOrders || []).length})
                  </h2>
                  <p className="text-xs text-white/60 mt-0.5">
                    Verify Mobile Money / Bank / PayPal / Card receipts and click{' '}
                    <strong>Approve &amp; Activate</strong>. Approved members immediately receive
                    their membership tier and payout split.
                  </p>
                </div>
                <span className="font-mono text-xs text-amber-300 font-bold">
                  {overview.summary.pendingPackageOrders ?? 0} pending ·{' '}
                  {overview.summary.paidPackageMembersCount ?? 0} active paid members
                </span>
              </div>

              {!overview.packageOrders || overview.packageOrders.length === 0 ? (
                <p className="text-xs text-white/55 py-4 border-t border-white/10">
                  No Paid or Custom Package orders submitted yet.
                </p>
              ) : (
                <div className="divide-y divide-white/10 border-t border-white/10">
                  {overview.packageOrders.map((ord) => (
                    <div
                      key={ord.id}
                      className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-white/50">{ord.referenceId}</span>
                          <span>·</span>
                          <span className="font-bold text-white">{ord.userName}</span>
                          <span className="text-white/60">({ord.userRole} · {ord.userEmail})</span>
                          <span>·</span>
                          <span className="font-bold text-[#25F4EE]">{ord.packageName}</span>
                          {ord.isCustomAmount && (
                            <span className="rounded bg-purple-500/20 border border-purple-400/40 px-1.5 py-0.5 text-[10px] font-bold text-purple-200">
                              Custom Quote
                            </span>
                          )}
                          <span>·</span>
                          <span
                            className={`font-bold ${
                              ord.status === 'approved'
                                ? 'text-emerald-400'
                                : ord.status === 'declined'
                                  ? 'text-[#FE2C55]'
                                  : 'text-amber-300'
                            }`}
                          >
                            {ord.status === 'pending_admin' ? 'Pending Verification' : ord.status}
                          </span>
                        </div>
                        <p className="font-mono text-white/80">
                          {ord.method.toUpperCase()} · Ref: {ord.transactionRef || '—'} ·{' '}
                          {ord.method === 'mpesa'
                            ? `${ord.paymentDetails.mpesaFullName || ''} (${ord.paymentDetails.mpesaPhone || ''})`
                            : ord.method === 'wire_transfer'
                              ? `${ord.paymentDetails.bankAccountName || ''} · ${ord.paymentDetails.bankName || ''}`
                              : ord.method === 'paypal'
                                ? `${ord.paymentDetails.paypalAccountName || ''} (${ord.paymentDetails.paypalEmail || ''})`
                                : `${ord.paymentDetails.otherChannel || 'Other'} · ${ord.paymentDetails.otherSenderName || ''} ${ord.paymentDetails.otherSenderContact ? `(${ord.paymentDetails.otherSenderContact})` : ''}`}
                        </p>
                        {ord.payerNote && <p className="text-white/55">Note: {ord.payerNote}</p>}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="font-mono text-lg font-extrabold text-[#25F4EE] mr-2 tabular-nums">
                          ${ord.amountUsd.toFixed(2)}
                        </span>
                        <input
                          type="text"
                          placeholder="Admin note"
                          value={noteInputs[`pkg-${ord.id}`] ?? ord.adminNote ?? ''}
                          onChange={(e) =>
                            setNoteInputs({ ...noteInputs, [`pkg-${ord.id}`]: e.target.value })
                          }
                          className="w-36 rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 text-white"
                        />
                        <button
                          type="button"
                          disabled={reviewingPackageOrderId === ord.id}
                          onClick={() =>
                            handleReviewPackageOrder(
                              ord.id,
                              'approved',
                              ord.userName,
                              ord.packageName,
                            )
                          }
                          className="rounded-lg bg-emerald-500 px-3 py-1.5 font-extrabold text-black hover:bg-emerald-400 disabled:opacity-50"
                        >
                          Approve &amp; Activate
                        </button>
                        <button
                          type="button"
                          disabled={reviewingPackageOrderId === ord.id}
                          onClick={() =>
                            handleReviewPackageOrder(
                              ord.id,
                              'declined',
                              ord.userName,
                              ord.packageName,
                            )
                          }
                          className="rounded-lg border border-[#FE2C55]/50 px-2.5 py-1.5 font-bold text-[#FE2C55]"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 5-Tier Full Package Editor */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-white">
                    5-Tier Packages Editor · Edit Everything
                  </h2>
                  <p className="text-xs text-white/60 mt-0.5">
                    Edit name, badge, price ($ USD), custom price label, billing text, button text,
                    accent color, platform fee % (35% on Free vs 0% for 100% payouts), features,
                    and visibility for all 5 packages.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={savingPackages}
                  onClick={handleSavePackageConfig}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#25F4EE] px-4 py-2.5 text-xs font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-60 shrink-0"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>{savingPackages ? 'Saving All...' : 'Save All 5 Packages & Payments'}</span>
                </button>
              </div>

              {/* Payment Methods & Account Numbers Editor */}
              <div className="rounded-2xl border border-emerald-400/25 bg-[#0F1319] p-4 sm:p-5 space-y-4 text-xs">
                <div>
                  <h3 className="font-display text-base font-extrabold text-emerald-300">
                    Checkout Payment Methods (Shown Immediately When User Picks a Package)
                  </h3>
                  <p className="text-white/60 mt-0.5">
                    Enable or disable any payment method and enter the exact number, Paybill, Bank
                    account, PayPal email, or payment link users should pay into.
                  </p>
                </div>

                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    General Payment Instructions (fallback note)
                  </label>
                  <textarea
                    rows={2}
                    value={packageInstructionsDraft}
                    onChange={(e) => {
                      setPackagePlansDirty(true);
                      setPackageInstructionsDraft(e.target.value);
                    }}
                    className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {packageMethodsDraft.map((pm, mIdx) => {
                    const updateMethod = (patch: Partial<PackagePaymentMethodConfig>) => {
                      setPackagePlansDirty(true);
                      setPackageMethodsDraft((prev) =>
                        prev.map((item, i) => (i === mIdx ? { ...item, ...patch } : item)),
                      );
                    };
                    return (
                      <div
                        key={pm.id}
                        className="rounded-xl border border-white/15 bg-black/70 p-3.5 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-[#25F4EE] uppercase">
                            {pm.id}
                          </span>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={pm.enabled}
                              onChange={(e) => updateMethod({ enabled: e.target.checked })}
                            />
                            <span className={pm.enabled ? 'text-emerald-300 font-bold' : 'text-white/45'}>
                              {pm.enabled ? 'Enabled' : 'Hidden'}
                            </span>
                          </label>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="block text-white/55 mb-0.5">Display Name</label>
                            <input
                              type="text"
                              value={pm.label}
                              onChange={(e) => updateMethod({ label: e.target.value })}
                              className="w-full rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-white/55 mb-0.5">Account Title / Name</label>
                            <input
                              type="text"
                              value={pm.accountTitle || ''}
                              onChange={(e) => updateMethod({ accountTitle: e.target.value })}
                              placeholder="e.g. VYBZ NETWORK"
                              className="w-full rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 text-white"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="block text-white/55 mb-0.5">
                            Number / Email / Bank Account / Payment Link (Copy button)
                          </label>
                          <input
                            type="text"
                            value={pm.accountValue || ''}
                            onChange={(e) => updateMethod({ accountValue: e.target.value })}
                            placeholder="e.g. +255..., pay@vybznetwork.com, or https://..."
                            className="w-full rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 font-mono text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-white/55 mb-0.5">Sub-label (Supported Networks)</label>
                          <input
                            type="text"
                            value={pm.extraInfo || ''}
                            onChange={(e) => updateMethod({ extraInfo: e.target.value })}
                            className="w-full rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-white/55 mb-0.5">Method Instructions</label>
                          <textarea
                            rows={2}
                            value={pm.instructions || ''}
                            onChange={(e) => updateMethod({ instructions: e.target.value })}
                            className="w-full rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 text-white"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* All 5 Package Cards Editor */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {packagePlansDraft.map((plan, idx) => {
                  const updatePlan = (patch: Partial<PackagePlanItem>) => {
                    setPackagePlansDirty(true);
                    setPackagePlansDraft((prev) =>
                      prev.map((p, i) => (i === idx ? { ...p, ...patch } : p)),
                    );
                  };
                  return (
                    <div
                      key={plan.id}
                      className={`rounded-2xl border bg-[#12141A] p-5 space-y-3.5 text-xs ${
                        plan.id === 'custom'
                          ? 'border-purple-400/45 md:col-span-2'
                          : 'border-white/15'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#25F4EE] uppercase">
                          Tier #{idx + 1} · {plan.id}
                        </span>
                        <div className="flex flex-wrap items-center gap-3">
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={plan.isActive}
                              onChange={(e) => updatePlan({ isActive: e.target.checked })}
                            />
                            <span className="text-white/80">Visible</span>
                          </label>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(plan.isPopular)}
                              onChange={(e) => updatePlan({ isPopular: e.target.checked })}
                            />
                            <span className="text-amber-300">Highlight Popular</span>
                          </label>
                          {plan.id !== 'free' && (
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(plan.isCustomQuote)}
                                onChange={(e) => updatePlan({ isCustomQuote: e.target.checked })}
                              />
                              <span className="text-purple-300">Allow Custom Budget</span>
                            </label>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-white/60 mb-1">Package Name</label>
                          <input
                            type="text"
                            value={plan.name}
                            onChange={(e) => updatePlan({ name: e.target.value })}
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white font-bold"
                          />
                        </div>
                        <div>
                          <label className="block text-white/60 mb-1">Top Badge</label>
                          <input
                            type="text"
                            value={plan.badge || ''}
                            onChange={(e) => updatePlan({ badge: e.target.value })}
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-white/60 mb-1">Short Description / Tagline</label>
                        <input
                          type="text"
                          value={plan.tagline}
                          onChange={(e) => updatePlan({ tagline: e.target.value })}
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                        />
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                        <div>
                          <label className="block text-white/60 mb-1">Price ($ USD)</label>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            disabled={plan.id === 'free'}
                            value={plan.priceUsd}
                            onChange={(e) =>
                              updatePlan({ priceUsd: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white disabled:opacity-50"
                          />
                        </div>
                        <div>
                          <label className="block text-white/60 mb-1">Custom Price Label</label>
                          <input
                            type="text"
                            value={plan.priceLabel || ''}
                            onChange={(e) => updatePlan({ priceLabel: e.target.value })}
                            placeholder={plan.id === 'custom' ? 'Custom Quote' : 'Auto ($)'}
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-white/60 mb-1">Platform Fee %</label>
                          <input
                            type="number"
                            min="0"
                            max="95"
                            step="1"
                            value={plan.platformFeePercent}
                            onChange={(e) =>
                              updatePlan({
                                platformFeePercent: Math.min(
                                  95,
                                  Math.max(0, Number(e.target.value) || 0),
                                ),
                              })
                            }
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-white/60 mb-1">Card Theme</label>
                          <select
                            value={plan.accentTone}
                            onChange={(e) =>
                              updatePlan({ accentTone: e.target.value as PackageAccentTone })
                            }
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          >
                            <option value="slate">Slate (Dark)</option>
                            <option value="cyan">Cyan</option>
                            <option value="crimson">Crimson</option>
                            <option value="gold">Gold</option>
                            <option value="violet">Violet (Premium)</option>
                          </select>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-white/60 mb-1">Billing Label</label>
                          <input
                            type="text"
                            value={plan.billingLabel || ''}
                            onChange={(e) => updatePlan({ billingLabel: e.target.value })}
                            placeholder="e.g. forever free, membership, per month"
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-white/60 mb-1">Button Text (CTA)</label>
                          <input
                            type="text"
                            value={plan.ctaText || ''}
                            onChange={(e) => updatePlan({ ctaText: e.target.value })}
                            placeholder="e.g. Pay $29.99 & Activate"
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-white/60 mb-1">
                          Bullet Features (one per line)
                        </label>
                        <textarea
                          rows={3}
                          value={plan.features.join('\n')}
                          onChange={(e) =>
                            updatePlan({
                              features: e.target.value
                                .split('\n')
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                          className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CREATORS, EARNINGS CALCULATOR & DASHBOARD CONTROL */}
        {activeTab === 'creators' && (
          <div className="space-y-6">
            {/* Interactive Live Earnings Calculator */}
            <div className="rounded-2xl border border-[#25F4EE]/30 bg-[#0B0C10] p-6 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-[#25F4EE]">
                <Calculator className="w-4 h-4" aria-hidden="true" />
                <span>Admin Creator Earnings Calculator</span>
              </div>
              <p className="text-xs text-white/65">
                Calculate creator payouts from views &times; rate per 1,000 views + bonus, then apply
                the calculated USD amount directly to a creator&apos;s balance adjustment.
              </p>

              {(() => {
                const views = Math.max(0, Number(calcForm.views) || 0);
                const rate = Math.max(0, Number(calcForm.ratePer1k) || 0);
                const bonus = Number(calcForm.bonusUsd) || 0;
                const totalCalc = Number(((views / 1000) * rate + bonus).toFixed(2));
                const selectedCreator = overview.creators.find((c) => c.id === calcForm.creatorId);

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end text-xs">
                    <div>
                      <label className="block text-white/70 mb-1">Creator Account</label>
                      <select
                        value={calcForm.creatorId}
                        onChange={(e) => setCalcForm({ ...calcForm, creatorId: e.target.value })}
                        className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white"
                      >
                        <option value="">Select creator...</option>
                        {overview.creators.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.stageName} (Bal: ${c.availableToWithdrawUsd.toFixed(2)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-white/70 mb-1">Views Count</label>
                      <input
                        type="number"
                        min="0"
                        value={calcForm.views}
                        onChange={(e) => setCalcForm({ ...calcForm, views: e.target.value })}
                        className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-white/70 mb-1">USD per 1K Views</label>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={calcForm.ratePer1k}
                        onChange={(e) => setCalcForm({ ...calcForm, ratePer1k: e.target.value })}
                        className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 font-mono text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-white/70 mb-1">Bonus / Deduction ($)</label>
                      <input
                        type="number"
                        step="0.5"
                        value={calcForm.bonusUsd}
                        onChange={(e) => setCalcForm({ ...calcForm, bonusUsd: e.target.value })}
                        className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 font-mono text-white"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 rounded-lg border border-white/15 bg-black px-3 py-2">
                        <p className="text-[10px] text-white/50">Calculated</p>
                        <p className="font-mono font-extrabold text-sm tabular-nums text-[#25F4EE]">
                          ${totalCalc.toFixed(2)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!selectedCreator}
                        onClick={() => {
                          if (!selectedCreator) return;
                          const nextAdj = Number(
                            ((selectedCreator.manualAdjustmentUsd || 0) + totalCalc).toFixed(2),
                          );
                          setCreatorDrafts((prev) => ({
                            ...prev,
                            [selectedCreator.id]: {
                              manualAdjustmentUsd: String(nextAdj),
                              accountStatus:
                                prev[selectedCreator.id]?.accountStatus ||
                                selectedCreator.accountStatus ||
                                'active',
                              adminDashboardNote:
                                prev[selectedCreator.id]?.adminDashboardNote ??
                                selectedCreator.adminDashboardNote ??
                                '',
                              payoutMethod:
                                prev[selectedCreator.id]?.payoutMethod ??
                                selectedCreator.payoutMethod,
                              payoutDetails:
                                prev[selectedCreator.id]?.payoutDetails ??
                                selectedCreator.payoutDetails,
                            },
                          }));
                          handleSaveCreatorControl(selectedCreator.id, nextAdj);
                        }}
                        className="rounded-lg bg-[#25F4EE] px-3.5 py-2.5 font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-40 whitespace-nowrap"
                      >
                        Add to Balance
                      </button>
                    </div>
                  </div>
                );
              })()}
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold">
                    Creator Accounts, Blue Tick Verification &amp; Live Slide Control
                  </h2>
                  <p className="text-xs text-white/60 mt-1">
                    New creator accounts remain hidden from the Homepage Slide until approved here. Approving grants a Blue Tick ✓ and puts them live on the Homepage Slide immediately.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 bg-[#12141A] p-1 rounded-xl border border-white/10 text-xs">
                  {(
                    [
                      ['all', `All (${overview.creators.length})`],
                      [
                        'pending',
                        `Pending Slide (${overview.creators.filter((c) => (c.slideVerificationStatus || 'pending') === 'pending').length})`,
                      ],
                      [
                        'approved',
                        `Verified & Live (${overview.creators.filter((c) => Boolean(c.isVerified)).length})`,
                      ],
                      [
                        'rejected',
                        `Hidden / Declined (${overview.creators.filter((c) => c.slideVerificationStatus === 'rejected').length})`,
                      ],
                    ] as const
                  ).map(([filterKey, label]) => (
                    <button
                      key={filterKey}
                      type="button"
                      onClick={() => setCreatorVerificationFilter(filterKey)}
                      className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                        creatorVerificationFilter === filterKey
                          ? 'bg-[#25F4EE] text-black'
                          : 'text-white/70 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const filteredCreators = overview.creators.filter((c) => {
                  if (creatorVerificationFilter === 'all') return true;
                  return (c.slideVerificationStatus || 'pending') === creatorVerificationFilter;
                });

                if (filteredCreators.length === 0) {
                  return (
                    <p className="text-sm text-white/60 py-8 text-center">
                      No creator accounts match this verification filter.
                    </p>
                  );
                }

                return (
                <div className="divide-y divide-white/10">
                  {filteredCreators.map((c) => {
                    const verifyStatus: SlideVerificationStatus = c.slideVerificationStatus || 'pending';
                    const verifyNoteVal =
                      creatorVerifyNoteDrafts[c.id] !== undefined
                        ? creatorVerifyNoteDrafts[c.id]
                        : c.verificationNote || '';
                    const draft = creatorDrafts[c.id] || {
                      manualAdjustmentUsd: String(c.manualAdjustmentUsd ?? 0),
                      accountStatus: c.accountStatus || 'active',
                      adminDashboardNote: c.adminDashboardNote || '',
                      payoutMethod: c.payoutMethod || '',
                      payoutDetails: c.payoutDetails || '',
                    };
                    const setDraft = (patch: Partial<typeof draft>) =>
                      setCreatorDrafts((prev) => ({
                        ...prev,
                        [c.id]: { ...draft, ...patch },
                      }));

                    return (
                      <div key={c.id} className="py-5 space-y-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="flex items-start gap-3 text-xs">
                            {c.photoUrl ? (
                              <img
                                src={c.photoUrl}
                                alt={c.stageName}
                                className="w-11 h-11 rounded-full object-cover border border-[#25F4EE]/50 shrink-0"
                              />
                            ) : (
                              <div className="w-11 h-11 rounded-full bg-[#181B24] border border-white/15 flex items-center justify-center font-bold text-[#25F4EE] shrink-0">
                                {c.stageName.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-display text-base font-bold text-white inline-flex items-center gap-1.5">
                                  <span>{c.stageName}</span>
                                  {c.isVerified && <VerifiedBadge size="md" />}
                                  <span className="font-mono text-xs font-normal text-white/50">
                                    ({c.referenceId})
                                  </span>
                                </p>
                                {c.handle && (
                                  <span className="font-mono text-[#25F4EE]">{c.handle}</span>
                                )}
                                {c.referralCode && (
                                  <span className="font-mono text-white/45">Ref: {c.referralCode}</span>
                                )}
                                <span
                                  className={`font-bold ${
                                    (c.accountStatus || 'active') === 'suspended'
                                      ? 'text-[#FE2C55]'
                                      : 'text-emerald-400'
                                  }`}
                                >
                                  {(c.accountStatus || 'active') === 'suspended' ? 'Suspended' : 'Active'}
                                </span>
                                {c.isVerified ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-[#1D9BF0]/15 border border-[#1D9BF0]/40 px-2 py-0.5 text-[11px] font-bold text-[#1D9BF0]">
                                    <VerifiedBadge size="sm" />
                                    <span>Verified · Live on Slide</span>
                                  </span>
                                ) : verifyStatus === 'rejected' ? (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-[#FE2C55]/15 border border-[#FE2C55]/40 px-2 py-0.5 text-[11px] font-bold text-[#FE2C55]">
                                    Hidden · Declined
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-400/40 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                                    Pending Verification (Hidden)
                                  </span>
                                )}
                              </div>
                              <p className="text-white/70">
                                {c.fullName} · {c.email}
                                {c.whatsapp ? ` · ${c.whatsapp}` : ''}
                                {c.city || c.country ? ` · ${[c.city, c.country].filter(Boolean).join(', ')}` : ''}
                              </p>
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => copyToClipboard(c.email, 'creator email')}
                                className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-[11px] text-white/80 hover:text-[#25F4EE]"
                              >
                                <Copy className="w-3 h-3" aria-hidden="true" />
                                <span>Copy Email</span>
                              </button>
                              <a
                                href={buildMailtoHref(
                                  c.email,
                                  `VYBZ NETWORK Creator Update — ${c.stageName}`,
                                )}
                                className="inline-flex items-center gap-1 rounded border border-[#25F4EE]/40 px-2 py-0.5 text-[11px] text-[#25F4EE] hover:bg-[#25F4EE]/10"
                              >
                                <Mail className="w-3 h-3" aria-hidden="true" />
                                <span>Email Creator</span>
                              </a>
                            </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-4 shrink-0">
                            <div className="text-right text-xs">
                              <p className="text-white/50">Live Views / Posts</p>
                              <p className="font-mono font-bold tabular-nums text-white">
                                {c.liveViews.toLocaleString()} ({c.postCount})
                              </p>
                            </div>
                            <div className="text-right text-xs">
                              <p className="text-white/50">
                                Net / Paid Out (
                                {typeof c.platformFeePercent === 'number'
                                  ? `${c.platformFeePercent}% Fee`
                                  : '35% Fee'}
                                )
                              </p>
                              <p className="font-mono font-bold tabular-nums text-white">
                                ${c.grossEarningsUsd.toFixed(2)} / ${c.paidOutUsd.toFixed(2)}
                              </p>
                            </div>
                            <div className="text-right text-xs">
                              <p className="text-white/50">Available (26th)</p>
                              <p className="font-mono font-bold tabular-nums text-[#25F4EE]">
                                ${(c.availableToWithdrawUsd ?? c.pendingBalanceUsd).toFixed(2)}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={c.pendingBalanceUsd <= 0}
                              onClick={() => handleSettlePayout(c.id)}
                              className="rounded-lg bg-[#D91B47] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#FE2C55] disabled:opacity-40 transition-colors"
                            >
                              Mark Paid (26th)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (editingCreatorProfileId === c.id) {
                                  setEditingCreatorProfileId(null);
                                } else {
                                  setEditingCreatorProfileId(c.id);
                                  setCreatorProfileForm({
                                    stageName: c.stageName || '',
                                    fullName: c.fullName || '',
                                    email: c.email || '',
                                    country: c.country || '',
                                    city: c.city || '',
                                    whatsapp: c.whatsapp || '',
                                    languages: c.languages || '',
                                    platformsText: (c.platforms || []).join(', '),
                                    categoriesText: (c.categories || []).join(', '),
                                    bio: c.bio || '',
                                    profileLinks: c.profileLinks || '',
                                  });
                                }
                              }}
                              aria-label={`Edit profile ${c.stageName}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs text-white/80 hover:bg-white/10"
                            >
                              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Edit Profile</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteAccount('creators', c.id, c.stageName)}
                              aria-label={`Delete creator ${c.stageName}`}
                              className="rounded-lg border border-white/15 p-2 text-white/60 hover:text-[#FE2C55] hover:border-[#FE2C55]/45"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {editingCreatorProfileId === c.id && (
                          <div className="rounded-xl border border-[#25F4EE]/30 bg-[#080B10] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                            <div>
                              <label className="block text-white/60 mb-1">Stage Name</label>
                              <input
                                type="text"
                                value={creatorProfileForm.stageName}
                                onChange={(e) =>
                                  setCreatorProfileForm({ ...creatorProfileForm, stageName: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Full Legal Name</label>
                              <input
                                type="text"
                                value={creatorProfileForm.fullName}
                                onChange={(e) =>
                                  setCreatorProfileForm({ ...creatorProfileForm, fullName: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Email</label>
                              <input
                                type="email"
                                value={creatorProfileForm.email}
                                onChange={(e) =>
                                  setCreatorProfileForm({ ...creatorProfileForm, email: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">WhatsApp</label>
                              <input
                                type="text"
                                value={creatorProfileForm.whatsapp}
                                onChange={(e) =>
                                  setCreatorProfileForm({ ...creatorProfileForm, whatsapp: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">City</label>
                              <input
                                type="text"
                                value={creatorProfileForm.city}
                                onChange={(e) =>
                                  setCreatorProfileForm({ ...creatorProfileForm, city: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Country</label>
                              <input
                                type="text"
                                value={creatorProfileForm.country}
                                onChange={(e) =>
                                  setCreatorProfileForm({ ...creatorProfileForm, country: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Languages</label>
                              <input
                                type="text"
                                value={creatorProfileForm.languages}
                                onChange={(e) =>
                                  setCreatorProfileForm({ ...creatorProfileForm, languages: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-white/60 mb-1">Platforms (comma-separated)</label>
                              <input
                                type="text"
                                value={creatorProfileForm.platformsText}
                                onChange={(e) =>
                                  setCreatorProfileForm({ ...creatorProfileForm, platformsText: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-white/60 mb-1">Categories (comma-separated)</label>
                              <input
                                type="text"
                                value={creatorProfileForm.categoriesText}
                                onChange={(e) =>
                                  setCreatorProfileForm({ ...creatorProfileForm, categoriesText: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-white/60 mb-1">Profile Links</label>
                              <input
                                type="text"
                                value={creatorProfileForm.profileLinks}
                                onChange={(e) =>
                                  setCreatorProfileForm({ ...creatorProfileForm, profileLinks: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="block text-white/60 mb-1">Creator Bio</label>
                              <input
                                type="text"
                                value={creatorProfileForm.bio}
                                onChange={(e) =>
                                  setCreatorProfileForm({ ...creatorProfileForm, bio: e.target.value })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              />
                            </div>
                            <div className="flex items-end">
                              <button
                                type="button"
                                onClick={() => handleSaveCreatorProfile(c.id)}
                                className="w-full rounded-lg bg-[#25F4EE] px-4 py-2 font-extrabold text-black hover:bg-[#52F7F2]"
                              >
                                Save Full Profile
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Official Slide & Blue Tick Verification Bar */}
                        <div className="rounded-xl border border-[#1D9BF0]/30 bg-[#080B12] p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                          <div className="flex-1 flex flex-col sm:flex-row sm:items-center gap-2.5">
                            <span className="font-bold text-[#1D9BF0] inline-flex items-center gap-1.5 shrink-0">
                              <VerifiedBadge size="sm" />
                              <span>Slide &amp; Blue Tick Review:</span>
                            </span>
                            <input
                              type="text"
                              value={verifyNoteVal}
                              onChange={(e) =>
                                setCreatorVerifyNoteDrafts((prev) => ({
                                  ...prev,
                                  [c.id]: e.target.value,
                                }))
                              }
                              placeholder="Optional verification note shown to creator..."
                              className="flex-1 rounded-lg border border-white/15 bg-black px-3 py-1.5 text-white"
                            />
                          </div>
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {!c.isVerified ? (
                              <button
                                type="button"
                                disabled={reviewingVerificationId === c.id}
                                onClick={() =>
                                  handleReviewCreatorVerification(c.id, 'approved', c.stageName)
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D9BF0] px-3.5 py-2 font-extrabold text-white hover:bg-[#1a8cd8] disabled:opacity-50 transition-colors"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {reviewingVerificationId === c.id
                                    ? 'Verifying...'
                                    : 'Approve & Blue Tick (Go Live on Slide)'}
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={reviewingVerificationId === c.id}
                                onClick={() =>
                                  handleReviewCreatorVerification(c.id, 'pending', c.stageName)
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/10 px-3 py-2 font-bold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50 transition-colors"
                              >
                                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Hide from Slide</span>
                              </button>
                            )}
                            {verifyStatus !== 'rejected' && (
                              <button
                                type="button"
                                disabled={reviewingVerificationId === c.id}
                                onClick={() =>
                                  handleReviewCreatorVerification(c.id, 'rejected', c.stageName)
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#FE2C55]/45 px-3 py-2 font-bold text-[#FE2C55] hover:bg-[#FE2C55]/10 disabled:opacity-50 transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Decline</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Inline Creator Dashboard & Balance Controls */}
                        <div className="rounded-xl border border-white/10 bg-[#12141A] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs items-end">
                          <div>
                            <label className="block text-white/65 mb-1">
                              Manual Balance Adj ($ USD)
                            </label>
                            <input
                              type="number"
                              step="0.01"
                              value={draft.manualAdjustmentUsd}
                              onChange={(e) => setDraft({ manualAdjustmentUsd: e.target.value })}
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-white/65 mb-1">Account Access</label>
                            <select
                              value={draft.accountStatus}
                              onChange={(e) =>
                                setDraft({
                                  accountStatus: e.target.value as 'active' | 'suspended',
                                })
                              }
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            >
                              <option value="active">Active (Full Access)</option>
                              <option value="suspended">Suspended</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-white/65 mb-1">Payout Method</label>
                            <input
                              type="text"
                              value={draft.payoutMethod}
                              onChange={(e) => setDraft({ payoutMethod: e.target.value })}
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-white/65 mb-1">Payout Account/Number</label>
                            <input
                              type="text"
                              value={draft.payoutDetails}
                              onChange={(e) => setDraft({ payoutDetails: e.target.value })}
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-white/65 mb-1">
                              Creator Dashboard Notice
                            </label>
                            <input
                              type="text"
                              value={draft.adminDashboardNote}
                              onChange={(e) => setDraft({ adminDashboardNote: e.target.value })}
                              placeholder="Message shown on creator dashboard"
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => handleSaveCreatorControl(c.id)}
                            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#25F4EE] px-3 py-2 font-extrabold text-black hover:bg-[#52F7F2]"
                          >
                            <Save className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Save Control</span>
                          </button>
                        </div>

                        {/* Admin Direct Package & Payout Fee % Override */}
                        {(() => {
                          const key = `creator:${c.id}`;
                          const pkgDraft = userPackageDrafts[key] || {
                            packageId: c.packageSummary?.hasSelectedPackage
                              ? c.packageSummary.packageId
                              : '',
                            chatOverrideMode: c.packageSummary?.chatOverrideMode || 'auto',
                            platformFeeOverridePercent:
                              typeof c.packageSummary?.platformFeeOverridePercent === 'number'
                                ? String(c.packageSummary.platformFeeOverridePercent)
                                : '',
                          };
                          const setPkgDraft = (patch: Partial<typeof pkgDraft>) =>
                            setUserPackageDrafts((prev) => ({
                              ...prev,
                              [key]: { ...pkgDraft, ...patch },
                            }));
                          return (
                            <div className="rounded-xl border border-amber-400/25 bg-[#121018] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-end">
                              <div>
                                <p className="text-[11px] font-bold text-amber-300 mb-1">
                                  Active Tier: {c.packageSummary?.packageName || 'Not Selected'}
                                </p>
                                <select
                                  value={pkgDraft.packageId}
                                  onChange={(e) =>
                                    setPkgDraft({ packageId: e.target.value as PackageTierId | '' })
                                  }
                                  className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                                >
                                  <option value="">Unset (Ask on submit)</option>
                                  <option value="free">Free Plan (35% Fee)</option>
                                  <option value="starter">Starter Membership ($29.99 · 100%)</option>
                                  <option value="growth">Growth Membership ($72 · 100%)</option>
                                  <option value="vip">VIP Membership ($115 · 100%)</option>
                                  <option value="custom">Custom Plan Premium (100%)</option>
                                </select>
                              </div>
                              <div>
                                <label className="block text-white/65 mb-1">
                                  Custom Fee % Override (blank = tier)
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  max="80"
                                  placeholder="Auto"
                                  value={pkgDraft.platformFeeOverridePercent}
                                  onChange={(e) =>
                                    setPkgDraft({ platformFeeOverridePercent: e.target.value })
                                  }
                                  className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                                />
                              </div>
                              <div className="text-white/70">
                                <p>
                                  Privacy:{' '}
                                  <strong className="text-emerald-400">Hidden Mode</strong>
                                </p>
                                <p>
                                  Payout:{' '}
                                  <strong className="text-[#25F4EE]">
                                    {100 - (c.packageSummary?.platformFeePercent ?? 35)}%
                                  </strong>
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={savingUserPackageKey === key}
                                onClick={() =>
                                  handleSaveUserPackageControl(
                                    'creator',
                                    c.id,
                                    c.stageName,
                                    c.packageSummary,
                                  )
                                }
                                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 font-extrabold text-black hover:bg-amber-300 disabled:opacity-50"
                              >
                                <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>
                                  {savingUserPackageKey === key ? 'Applying...' : 'Apply Package'}
                                </span>
                              </button>
                            </div>
                          );
                        })()}

                        <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
                          <KeyRound className="w-3.5 h-3.5 text-white/50" aria-hidden="true" />
                          <span className="text-white/60">Direct Password Reset:</span>
                          <input
                            type="password"
                            placeholder="New password (min 6 chars)"
                            value={userPasswordDrafts[`creator:${c.id}`] || ''}
                            onChange={(e) =>
                              setUserPasswordDrafts({
                                ...userPasswordDrafts,
                                [`creator:${c.id}`]: e.target.value,
                              })
                            }
                            className="w-52 rounded-lg border border-white/15 bg-black px-3 py-1.5 text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleAdminResetUserPassword('creator', c.id, c.stageName)}
                            className="rounded-lg border border-white/20 px-3 py-1.5 font-bold text-white hover:border-[#25F4EE] hover:text-[#25F4EE]"
                          >
                            Set Password
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* TAB 5: ARTISTS DIRECTORY & DASHBOARD CONTROL */}
        {activeTab === 'artists' && (
          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">
              Registered Artist Accounts &amp; Dashboard Control
            </h2>
            {overview.artists.length === 0 ? (
              <p className="text-sm text-white/60 py-8 text-center">No artist accounts created yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {overview.artists.map((a) => {
                  const draft = artistDrafts[a.id] || {
                    accountStatus: a.accountStatus || 'active',
                    adminDashboardNote: a.adminDashboardNote || '',
                  };
                  const setDraft = (patch: Partial<typeof draft>) =>
                    setArtistDrafts((prev) => ({
                      ...prev,
                      [a.id]: { ...draft, ...patch },
                    }));

                  return (
                    <div key={a.id} className="py-5 space-y-3 text-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                          {a.photoUrl ? (
                            <img
                              src={a.photoUrl}
                              alt={a.stageName}
                              className="w-11 h-11 rounded-full object-cover border border-[#FE2C55]/50 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-full bg-[#181B24] border border-white/15 flex items-center justify-center font-bold text-[#FE2C55] shrink-0">
                              {a.stageName.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-display text-base font-bold text-white">
                                {a.stageName}{' '}
                                <span className="font-mono text-xs font-normal text-white/50">
                                  ({a.referenceId})
                                </span>
                              </p>
                              {a.handle && (
                                <span className="font-mono text-[#25F4EE]">{a.handle}</span>
                              )}
                              {a.referralCode && (
                                <span className="font-mono text-white/45">Ref: {a.referralCode}</span>
                              )}
                              <span
                                className={`font-bold ${
                                  (a.accountStatus || 'active') === 'suspended'
                                    ? 'text-[#FE2C55]'
                                    : 'text-emerald-400'
                                }`}
                              >
                                {(a.accountStatus || 'active') === 'suspended' ? 'Suspended' : 'Active'}
                              </span>
                            </div>
                            <p className="text-white/70">
                              {a.artistName} · {a.email}
                              {a.phoneOrWhatsapp ? ` · ${a.phoneOrWhatsapp}` : ''}
                              {a.country ? ` · ${a.country}` : ''}
                            </p>
                          <div className="flex flex-wrap items-center gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(a.email, 'artist email')}
                              className="inline-flex items-center gap-1 rounded border border-white/15 px-2 py-0.5 text-[11px] text-white/80 hover:text-[#25F4EE]"
                            >
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copy Email</span>
                            </button>
                            <a
                              href={buildMailtoHref(
                                a.email,
                                `VYBZ NETWORK Artist Update — ${a.stageName}`,
                              )}
                              className="inline-flex items-center gap-1 rounded border border-[#25F4EE]/40 px-2 py-0.5 text-[11px] text-[#25F4EE] hover:bg-[#25F4EE]/10"
                            >
                              <Mail className="w-3 h-3" aria-hidden="true" />
                              <span>Email Artist</span>
                            </a>
                          </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-white/50">Links / Live Views</p>
                            <p className="font-mono font-bold tabular-nums text-[#25F4EE]">
                              {a.submissionCount} links · {a.liveViews.toLocaleString()} views
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              if (editingArtistProfileId === a.id) {
                                setEditingArtistProfileId(null);
                              } else {
                                setEditingArtistProfileId(a.id);
                                setArtistProfileForm({
                                  stageName: a.stageName || '',
                                  artistName: a.artistName || '',
                                  email: a.email || '',
                                  country: a.country || '',
                                  phoneOrWhatsapp: a.phoneOrWhatsapp || '',
                                  socialLinks: a.socialLinks || '',
                                });
                              }
                            }}
                            aria-label={`Edit artist ${a.stageName}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-white/80 hover:bg-white/10"
                          >
                            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Edit Profile</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAccount('artists', a.id, a.stageName)}
                            aria-label={`Delete artist ${a.stageName}`}
                            className="rounded-lg border border-white/15 p-2 text-white/60 hover:text-[#FE2C55] hover:border-[#FE2C55]/45"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {editingArtistProfileId === a.id && (
                        <div className="rounded-xl border border-[#25F4EE]/30 bg-[#080B10] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="block text-white/60 mb-1">Stage Name</label>
                            <input
                              type="text"
                              value={artistProfileForm.stageName}
                              onChange={(e) =>
                                setArtistProfileForm({ ...artistProfileForm, stageName: e.target.value })
                              }
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-white/60 mb-1">Full / Artist Name</label>
                            <input
                              type="text"
                              value={artistProfileForm.artistName}
                              onChange={(e) =>
                                setArtistProfileForm({ ...artistProfileForm, artistName: e.target.value })
                              }
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-white/60 mb-1">Email</label>
                            <input
                              type="email"
                              value={artistProfileForm.email}
                              onChange={(e) =>
                                setArtistProfileForm({ ...artistProfileForm, email: e.target.value })
                              }
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-white/60 mb-1">Country</label>
                            <input
                              type="text"
                              value={artistProfileForm.country}
                              onChange={(e) =>
                                setArtistProfileForm({ ...artistProfileForm, country: e.target.value })
                              }
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-white/60 mb-1">Phone / WhatsApp</label>
                            <input
                              type="text"
                              value={artistProfileForm.phoneOrWhatsapp}
                              onChange={(e) =>
                                setArtistProfileForm({
                                  ...artistProfileForm,
                                  phoneOrWhatsapp: e.target.value,
                                })
                              }
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                          </div>
                          <div>
                            <label className="block text-white/60 mb-1">Social Links</label>
                            <input
                              type="text"
                              value={artistProfileForm.socialLinks}
                              onChange={(e) =>
                                setArtistProfileForm({ ...artistProfileForm, socialLinks: e.target.value })
                              }
                              className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                            />
                          </div>
                          <div className="sm:col-span-3 flex justify-end">
                            <button
                              type="button"
                              onClick={() => handleSaveArtistProfile(a.id)}
                              className="rounded-lg bg-[#25F4EE] px-4 py-2 font-extrabold text-black hover:bg-[#52F7F2]"
                            >
                              Save Full Profile
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="rounded-xl border border-white/10 bg-[#12141A] p-3.5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                        <div>
                          <label className="block text-white/65 mb-1">Account Access</label>
                          <select
                            value={draft.accountStatus}
                            onChange={(e) =>
                              setDraft({
                                accountStatus: e.target.value as 'active' | 'suspended',
                              })
                            }
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          >
                            <option value="active">Active</option>
                            <option value="suspended">Suspended</option>
                          </select>
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block text-white/65 mb-1">Artist Dashboard Notice</label>
                          <input
                            type="text"
                            value={draft.adminDashboardNote}
                            onChange={(e) => setDraft({ adminDashboardNote: e.target.value })}
                            placeholder="Message displayed on artist dashboard"
                            className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleSaveArtistControl(a.id)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#25F4EE] px-3 py-2 font-extrabold text-black hover:bg-[#52F7F2]"
                        >
                          <Save className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Save Control</span>
                        </button>
                      </div>

                      {/* Admin Direct Package Override for Artist */}
                      {(() => {
                        const key = `artist:${a.id}`;
                        const pkgDraft = userPackageDrafts[key] || {
                          packageId: a.packageSummary?.hasSelectedPackage
                            ? a.packageSummary.packageId
                            : '',
                          chatOverrideMode: a.packageSummary?.chatOverrideMode || 'auto',
                          platformFeeOverridePercent:
                            typeof a.packageSummary?.platformFeeOverridePercent === 'number'
                              ? String(a.packageSummary.platformFeeOverridePercent)
                              : '',
                        };
                        const setPkgDraft = (patch: Partial<typeof pkgDraft>) =>
                          setUserPackageDrafts((prev) => ({
                            ...prev,
                            [key]: { ...pkgDraft, ...patch },
                          }));
                        return (
                          <div className="rounded-xl border border-amber-400/25 bg-[#121018] p-3.5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs items-end">
                            <div>
                              <p className="text-[11px] font-bold text-amber-300 mb-1">
                                Active Tier: {a.packageSummary?.packageName || 'Not Selected'}
                              </p>
                              <select
                                value={pkgDraft.packageId}
                                onChange={(e) =>
                                  setPkgDraft({ packageId: e.target.value as PackageTierId | '' })
                                }
                                className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                              >
                                <option value="">Unset (Ask on submit)</option>
                                <option value="free">Free Plan (35% Fee)</option>
                                <option value="starter">Starter Membership ($29.99 · 100%)</option>
                                <option value="growth">Growth Membership ($72 · 100%)</option>
                                <option value="vip">VIP Membership ($115 · 100%)</option>
                                <option value="custom">Custom Plan Premium (100%)</option>
                              </select>
                            </div>
                            <div className="text-white/70">
                              <p>
                                Sound Publishing:{' '}
                                <strong className="text-emerald-400">Instant Live</strong>
                              </p>
                              <p>
                                Payout Split:{' '}
                                <strong className="text-[#25F4EE]">
                                  {100 - (a.packageSummary?.platformFeePercent ?? 35)}%
                                </strong>
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={savingUserPackageKey === key}
                              onClick={() =>
                                handleSaveUserPackageControl(
                                  'artist',
                                  a.id,
                                  a.stageName,
                                  a.packageSummary,
                                )
                              }
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 font-extrabold text-black hover:bg-amber-300 disabled:opacity-50"
                            >
                              <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {savingUserPackageKey === key ? 'Applying...' : 'Apply Package'}
                              </span>
                            </button>
                          </div>
                        );
                      })()}

                      <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
                        <KeyRound className="w-3.5 h-3.5 text-white/50" aria-hidden="true" />
                        <span className="text-white/60">Direct Password Reset:</span>
                        <input
                          type="password"
                          placeholder="New password (min 6 chars)"
                          value={userPasswordDrafts[`artist:${a.id}`] || ''}
                          onChange={(e) =>
                            setUserPasswordDrafts({
                              ...userPasswordDrafts,
                              [`artist:${a.id}`]: e.target.value,
                            })
                          }
                          className="w-52 rounded-lg border border-white/15 bg-black px-3 py-1.5 text-white"
                        />
                        <button
                          type="button"
                          onClick={() => handleAdminResetUserPassword('artist', a.id, a.stageName)}
                          className="rounded-lg border border-white/20 px-3 py-1.5 font-bold text-white hover:border-[#25F4EE] hover:text-[#25F4EE]"
                        >
                          Set Password
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 6: UNIFIED INBOX — CONTACT MESSAGES, NEWSLETTER, SPONSORS, PARTNERS & COLLABORATIONS */}
        {activeTab === 'inquiries' && (() => {
          const query = inboxSearch.trim().toLowerCase();
          const matchesQuery = (...fields: Array<string | undefined>) =>
            !query || fields.some((f) => (f || '').toLowerCase().includes(query));

          const contactList = overview.contactMessages.filter((m) =>
            matchesQuery(m.fullName, m.email, m.subject, m.inquiryType, m.message, m.whatsapp),
          );
          const newsletterList = (overview.newsletterSubscribers || []).filter((n) =>
            matchesQuery(n.email, n.name, n.source),
          );
          const sponsorList = overview.sponsorshipInquiries.filter((s) =>
            matchesQuery(s.companyName, s.contactPerson, s.email, s.programme, s.message),
          );
          const partnerList = overview.industryPartners.filter((p) =>
            matchesQuery(p.organizationName, p.contactPerson, p.email, p.organizationType, p.proposedCollaboration),
          );
          const collabList = overview.collaborationRequests.filter((r) =>
            matchesQuery(r.creatorName, r.requesterName, r.requesterEmail, r.campaignBrief),
          );

          const showSection = (k: typeof inboxFilter) => inboxFilter === 'all' || inboxFilter === k;

          return (
            <div className="space-y-6">
              {/* Inbox Filter & Search Bar */}
              <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['all', 'All Messages & Inquiries'],
                      ['contact', `Contact (${overview.contactMessages.length})`],
                      ['newsletter', `Newsletter (${(overview.newsletterSubscribers || []).length})`],
                      ['sponsor', `Sponsorships (${overview.sponsorshipInquiries.length})`],
                      ['partner', `Partners (${overview.industryPartners.length})`],
                      ['collaboration', `Collaborations (${overview.collaborationRequests.length})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setInboxFilter(key)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors ${
                        inboxFilter === key
                          ? 'bg-[#25F4EE] text-black'
                          : 'bg-[#12141A] border border-white/10 text-white/75 hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="relative w-full lg:w-72">
                  <Search
                    className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={inboxSearch}
                    onChange={(e) => setInboxSearch(e.target.value)}
                    placeholder="Search name, email, subject..."
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] pl-9 pr-3 py-2 text-xs text-white focus:border-[#25F4EE] focus:outline-none"
                  />
                </div>
              </div>

              {/* Contact Messages Inbox */}
              {showSection('contact') && (
                <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold">
                      Contact Messages ({contactList.length})
                    </h2>
                    <span className="text-xs text-white/50">
                      Copy email or click Reply via Email to respond directly
                    </span>
                  </div>

                  {contactList.length === 0 ? (
                    <p className="text-xs text-white/55 py-4">No contact messages match.</p>
                  ) : (
                    <div className="divide-y divide-white/10">
                      {contactList.map((m) => (
                        <div key={m.id} className="py-4 space-y-2.5 text-xs">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-white/45">{m.referenceId}</span>
                              <span>·</span>
                              <span className="font-semibold text-[#25F4EE]">{m.inquiryType}</span>
                              <span>·</span>
                              <span className="font-bold text-white text-sm">{m.subject}</span>
                            </div>
                            <span
                              className={`font-bold ${
                                m.status === 'replied'
                                  ? 'text-emerald-400'
                                  : m.status === 'archived'
                                    ? 'text-white/45'
                                    : 'text-amber-300'
                              }`}
                            >
                              {m.status === 'replied'
                                ? 'Replied'
                                : m.status === 'archived'
                                  ? 'Archived'
                                  : 'New / Unread'}
                            </span>
                          </div>

                          <p className="text-white/80">
                            <strong>{m.fullName}</strong> · {m.email}
                            {m.organizationOrRole ? ` · ${m.organizationOrRole}` : ''}
                            {m.whatsapp ? ` · WhatsApp: ${m.whatsapp}` : ''} ·{' '}
                            <span className="text-white/45">
                              {new Date(m.createdAt).toLocaleString()}
                            </span>
                          </p>
                          <p className="rounded-xl border border-white/10 bg-[#12141A] p-3 text-white/85 whitespace-pre-line">
                            {m.message}
                          </p>

                          <div className="flex flex-wrap items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => copyToClipboard(m.email, 'email')}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 font-bold text-white hover:border-[#25F4EE] hover:text-[#25F4EE]"
                            >
                              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Copy Email</span>
                            </button>
                            <a
                              href={buildMailtoHref(
                                m.email,
                                `Re: ${m.subject} [${m.referenceId}]`,
                                `Hello ${m.fullName},\n\nThank you for contacting VYBZ NETWORK regarding "${m.subject}".\n\n`,
                              )}
                              onClick={() => {
                                if (m.status !== 'replied') {
                                  handleUpdateContactMessage(m.id, { status: 'replied' });
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#25F4EE] px-3 py-1.5 font-extrabold text-black hover:bg-[#52F7F2]"
                            >
                              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Reply via Email</span>
                            </a>
                            <input
                              type="text"
                              placeholder="Internal admin note..."
                              value={noteInputs[`cm-${m.id}`] ?? m.adminNote ?? ''}
                              onChange={(e) =>
                                setNoteInputs({ ...noteInputs, [`cm-${m.id}`]: e.target.value })
                              }
                              className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-1.5 text-white flex-1 min-w-[160px]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateContactMessage(m.id, {
                                  status: 'replied',
                                  adminNote: noteInputs[`cm-${m.id}`] ?? m.adminNote,
                                })
                              }
                              className="rounded-lg border border-emerald-400/50 px-3 py-1.5 font-bold text-emerald-300 hover:bg-emerald-400/10"
                            >
                              Mark Replied
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateContactMessage(m.id, {
                                  status: 'archived',
                                  adminNote: noteInputs[`cm-${m.id}`] ?? m.adminNote,
                                })
                              }
                              className="rounded-lg border border-white/15 px-3 py-1.5 text-white/70 hover:bg-white/10"
                            >
                              Archive
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteContactMessage(m.id)}
                              aria-label="Delete contact message"
                              className="rounded-lg border border-white/15 p-1.5 text-white/60 hover:text-[#FE2C55] hover:border-[#FE2C55]/45"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Newsletter Subscribers */}
              {showSection('newsletter') && (
                <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold">
                      Newsletter Subscribers ({newsletterList.length})
                    </h2>
                    {newsletterList.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(
                            newsletterList.map((n) => n.email).join(', '),
                            'all newsletter emails',
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-[#25F4EE] hover:bg-white/10"
                      >
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy All Emails</span>
                      </button>
                    )}
                  </div>

                  {newsletterList.length === 0 ? (
                    <p className="text-xs text-white/55 py-4">No newsletter subscribers yet.</p>
                  ) : (
                    <div className="divide-y divide-white/10">
                      {newsletterList.map((sub) => (
                        <div
                          key={sub.id}
                          className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-0.5">
                            <p className="font-bold text-white">
                              {sub.email}{' '}
                              {sub.name && (
                                <span className="font-normal text-white/65">({sub.name})</span>
                              )}
                            </p>
                            <p className="text-white/50">
                              {sub.referenceId} · Source: {sub.source} ·{' '}
                              {new Date(sub.createdAt).toLocaleDateString()} ·{' '}
                              <span
                                className={
                                  sub.status === 'replied' ? 'text-emerald-400' : 'text-[#25F4EE]'
                                }
                              >
                                {sub.status === 'replied' ? 'Contacted' : 'Subscribed'}
                              </span>
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              placeholder="Note..."
                              value={noteInputs[`nl-${sub.id}`] ?? sub.adminNote ?? ''}
                              onChange={(e) =>
                                setNoteInputs({ ...noteInputs, [`nl-${sub.id}`]: e.target.value })
                              }
                              className="rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 text-white w-36"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateNewsletter(sub.id, {
                                  adminNote: noteInputs[`nl-${sub.id}`] ?? sub.adminNote ?? '',
                                })
                              }
                              className="rounded-lg border border-white/15 px-2.5 py-1.5 font-bold text-white/80 hover:border-[#25F4EE]"
                            >
                              Save Note
                            </button>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(sub.email, 'subscriber email')}
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2.5 py-1.5 font-bold text-white hover:text-[#25F4EE]"
                            >
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copy Email</span>
                            </button>
                            <a
                              href={buildMailtoHref(
                                sub.email,
                                'VYBZ NETWORK Newsletter Update',
                                `Hello${sub.name ? ` ${sub.name}` : ''},\n\nThank you for subscribing to VYBZ NETWORK.\n`,
                              )}
                              onClick={() => {
                                if (sub.status !== 'replied') {
                                  handleUpdateNewsletter(sub.id, { status: 'replied' });
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#25F4EE] px-2.5 py-1.5 font-extrabold text-black hover:bg-[#52F7F2]"
                            >
                              <Mail className="w-3 h-3" aria-hidden="true" />
                              <span>Email Subscriber</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleDeleteNewsletter(sub.id)}
                              aria-label="Delete subscriber"
                              className="rounded-lg border border-white/15 p-1.5 text-white/60 hover:text-[#FE2C55]"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Sponsorships, Industry Partners & Collaborations */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {(showSection('sponsor') || showSection('partner')) && (
                  <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
                    <h2 className="font-display text-lg font-bold">
                      Sponsorships &amp; Industry Partners ({sponsorList.length + partnerList.length})
                    </h2>

                    {showSection('sponsor') &&
                      sponsorList.map((s) => (
                        <div key={s.id} className="border-t border-white/10 pt-3 text-xs space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-[#FE2C55]">
                              Sponsor: {s.companyName} ({s.programme})
                            </p>
                            <StatusBadge status={s.status || 'pending_review'} />
                          </div>
                          <p className="text-white/80">
                            {s.contactPerson} · {s.email} · Budget: {s.proposedBudget || 'TBD'}
                          </p>
                          <p className="text-white/65">{s.message}</p>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              placeholder="Admin note..."
                              value={noteInputs[`inq-${s.id}`] ?? s.adminNote ?? ''}
                              onChange={(e) =>
                                setNoteInputs({ ...noteInputs, [`inq-${s.id}`]: e.target.value })
                              }
                              className="rounded border border-white/15 bg-[#12141A] px-2.5 py-1 text-white flex-1 min-w-[130px]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleReviewInquiry(
                                  'sponsor',
                                  s.id,
                                  s.status || 'pending_review',
                                  noteInputs[`inq-${s.id}`] ?? s.adminNote ?? '',
                                )
                              }
                              className="px-2.5 py-1 rounded border border-white/15 text-white/80 hover:border-[#25F4EE]"
                            >
                              Save Note
                            </button>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(s.email, 'sponsor email')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-white/15 text-white hover:text-[#25F4EE]"
                            >
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copy Email</span>
                            </button>
                            <a
                              href={buildMailtoHref(
                                s.email,
                                `VYBZ NETWORK Sponsorship — ${s.companyName} [${s.referenceId}]`,
                                `Hello ${s.contactPerson},\n\nThank you for your sponsorship inquiry for ${s.programme}.\n`,
                              )}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white text-black font-bold hover:bg-[#25F4EE]"
                            >
                              <Mail className="w-3 h-3" aria-hidden="true" />
                              <span>Reply Email</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleReviewInquiry('sponsor', s.id, 'approved')}
                              className="px-2.5 py-1 rounded bg-[#25F4EE] text-black font-bold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewInquiry('sponsor', s.id, 'pending_review')}
                              className="px-2.5 py-1 rounded border border-amber-400/50 text-amber-300"
                            >
                              Pending
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewInquiry('sponsor', s.id, 'rejected')}
                              className="px-2.5 py-1 rounded border border-[#FE2C55]/50 text-[#FE2C55]"
                            >
                              Decline
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteInquiry('sponsor', s.id)}
                              aria-label="Delete sponsorship inquiry"
                              className="p-1 rounded border border-white/15 text-white/60 hover:text-[#FE2C55]"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}

                    {showSection('partner') &&
                      partnerList.map((p) => (
                        <div key={p.id} className="border-t border-white/10 pt-3 text-xs space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-[#25F4EE]">
                              Partner: {p.organizationName} ({p.organizationType})
                            </p>
                            <StatusBadge status={p.status || 'pending_review'} />
                          </div>
                          <p className="text-white/80">
                            {p.contactPerson} · {p.email}
                          </p>
                          <p className="text-white/65">{p.proposedCollaboration}</p>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              placeholder="Admin note..."
                              value={noteInputs[`inq-${p.id}`] ?? p.adminNote ?? ''}
                              onChange={(e) =>
                                setNoteInputs({ ...noteInputs, [`inq-${p.id}`]: e.target.value })
                              }
                              className="rounded border border-white/15 bg-[#12141A] px-2.5 py-1 text-white flex-1 min-w-[130px]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleReviewInquiry(
                                  'partner',
                                  p.id,
                                  p.status || 'pending_review',
                                  noteInputs[`inq-${p.id}`] ?? p.adminNote ?? '',
                                )
                              }
                              className="px-2.5 py-1 rounded border border-white/15 text-white/80 hover:border-[#25F4EE]"
                            >
                              Save Note
                            </button>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(p.email, 'partner email')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-white/15 text-white hover:text-[#25F4EE]"
                            >
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copy Email</span>
                            </button>
                            <a
                              href={buildMailtoHref(
                                p.email,
                                `VYBZ NETWORK Partnership — ${p.organizationName} [${p.referenceId}]`,
                              )}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white text-black font-bold hover:bg-[#25F4EE]"
                            >
                              <Mail className="w-3 h-3" aria-hidden="true" />
                              <span>Reply Email</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleReviewInquiry('partner', p.id, 'approved')}
                              className="px-2.5 py-1 rounded bg-[#25F4EE] text-black font-bold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewInquiry('partner', p.id, 'pending_review')}
                              className="px-2.5 py-1 rounded border border-amber-400/50 text-amber-300"
                            >
                              Pending
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewInquiry('partner', p.id, 'rejected')}
                              className="px-2.5 py-1 rounded border border-[#FE2C55]/50 text-[#FE2C55]"
                            >
                              Decline
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteInquiry('partner', p.id)}
                              aria-label="Delete partner inquiry"
                              className="p-1 rounded border border-white/15 text-white/60 hover:text-[#FE2C55]"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}

                    {sponsorList.length + partnerList.length === 0 && (
                      <p className="text-xs text-white/55">No sponsorship or partner inquiries match.</p>
                    )}
                  </div>
                )}

                {showSection('collaboration') && (
                  <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
                    <h2 className="font-display text-lg font-bold">
                      Featured Collaboration Requests ({collabList.length})
                    </h2>
                    {collabList.length === 0 ? (
                      <p className="text-xs text-white/55">No collaboration requests match.</p>
                    ) : (
                      collabList.map((r) => (
                        <div key={r.id} className="border-t border-white/10 pt-3 text-xs space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-semibold text-white">
                              {r.creatorName} — {r.requesterName} ({r.requesterEmail})
                            </p>
                            <StatusBadge status={r.status || 'pending_review'} />
                          </div>
                          <p className="text-white/65">{r.campaignBrief}</p>
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              placeholder="Admin note..."
                              value={noteInputs[`inq-${r.id}`] ?? r.adminNote ?? ''}
                              onChange={(e) =>
                                setNoteInputs({ ...noteInputs, [`inq-${r.id}`]: e.target.value })
                              }
                              className="rounded border border-white/15 bg-[#12141A] px-2.5 py-1 text-white flex-1 min-w-[130px]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleReviewInquiry(
                                  'collaboration',
                                  r.id,
                                  r.status || 'pending_review',
                                  noteInputs[`inq-${r.id}`] ?? r.adminNote ?? '',
                                )
                              }
                              className="px-2.5 py-1 rounded border border-white/15 text-white/80 hover:border-[#25F4EE]"
                            >
                              Save Note
                            </button>
                            <button
                              type="button"
                              onClick={() => copyToClipboard(r.requesterEmail, 'requester email')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-white/15 text-white hover:text-[#25F4EE]"
                            >
                              <Copy className="w-3 h-3" aria-hidden="true" />
                              <span>Copy Email</span>
                            </button>
                            <a
                              href={buildMailtoHref(
                                r.requesterEmail,
                                `VYBZ NETWORK Collaboration — ${r.creatorName} [${r.referenceId}]`,
                              )}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white text-black font-bold hover:bg-[#25F4EE]"
                            >
                              <Mail className="w-3 h-3" aria-hidden="true" />
                              <span>Reply Email</span>
                            </a>
                            <button
                              type="button"
                              onClick={() => handleReviewInquiry('collaboration', r.id, 'approved')}
                              className="px-2.5 py-1 rounded bg-[#25F4EE] text-black font-bold"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleReviewInquiry('collaboration', r.id, 'pending_review')
                              }
                              className="px-2.5 py-1 rounded border border-amber-400/50 text-amber-300"
                            >
                              Pending
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReviewInquiry('collaboration', r.id, 'rejected')}
                              className="px-2.5 py-1 rounded border border-[#FE2C55]/50 text-[#FE2C55]"
                            >
                              Decline
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteInquiry('collaboration', r.id)}
                              aria-label="Delete collaboration inquiry"
                              className="p-1 rounded border border-white/15 text-white/60 hover:text-[#FE2C55]"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* TAB: SOUND CAMPAIGNS & PAID WINNERS MANAGER */}
        {activeTab === 'sounds_winners' && (
          <div className="space-y-8">
            {/* Sound Campaigns Section */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold flex items-center gap-2 text-white">
                    <Music2 className="w-5 h-5 text-[#25F4EE]" aria-hidden="true" />
                    <span>Work with Artists — Sound Campaigns ({(overview.soundCampaigns || []).length})</span>
                  </h2>
                  <p className="text-xs text-white/60 mt-1">
                    Approve artist sounds or create official TikTok sound campaigns with prize pools, cover art, and deadlines.
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateSoundCampaign} className="rounded-xl border border-white/10 bg-[#12141A] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Campaign Title *"
                  value={newCampaignForm.title}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, title: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Artist Name *"
                  value={newCampaignForm.artistName}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, artistName: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Sound Title *"
                  value={newCampaignForm.soundTitle}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, soundTitle: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <input
                  type="url"
                  required
                  placeholder="TikTok Sound URL (https://...) *"
                  value={newCampaignForm.tiktokSoundUrl}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, tiktokSoundUrl: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white sm:col-span-2"
                />
                <input
                  type="number"
                  min="10"
                  placeholder="Prize Pool USD *"
                  value={newCampaignForm.prizePoolUsd}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, prizePoolUsd: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                />
                <input
                  type="text"
                  placeholder="Cover Image URL"
                  value={newCampaignForm.coverImageUrl}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, coverImageUrl: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <select
                  value={newCampaignForm.coverImageUrl}
                  onChange={(e) => {
                    if (e.target.value) {
                      setNewCampaignForm({ ...newCampaignForm, coverImageUrl: e.target.value });
                    }
                  }}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                >
                  <option value="">Or pick Cover from Media Library...</option>
                  {(overview.mediaAssets || [])
                    .filter((m) => m.mediaType === 'image')
                    .map((m) => (
                      <option key={m.id} value={m.publicUrl}>
                        {m.originalFilename || m.storagePath}
                      </option>
                    ))}
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="1"
                    placeholder="Days"
                    value={newCampaignForm.deadlineDays}
                    onChange={(e) => setNewCampaignForm({ ...newCampaignForm, deadlineDays: e.target.value })}
                    className="rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="Sounds #"
                    value={newCampaignForm.soundsCount}
                    onChange={(e) => setNewCampaignForm({ ...newCampaignForm, soundsCount: e.target.value })}
                    className="rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                  />
                </div>
                <select
                  value={newCampaignForm.accentColor}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, accentColor: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                >
                  <option value="#3d281f">Accent: Bronze Glow</option>
                  <option value="#4a1522">Accent: Crimson Glow</option>
                  <option value="#2e3742">Accent: Slate Glow</option>
                  <option value="#6e4418">Accent: Amber Glow</option>
                  <option value="#0e3a42">Accent: Teal Glow</option>
                  <option value="#141519">Accent: Obsidian</option>
                </select>
                <input
                  type="text"
                  placeholder="Brief / Rules"
                  value={newCampaignForm.brief}
                  onChange={(e) => setNewCampaignForm({ ...newCampaignForm, brief: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white sm:col-span-2"
                />
                <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newCampaignForm.isFeatured}
                      onChange={(e) => setNewCampaignForm({ ...newCampaignForm, isFeatured: e.target.checked })}
                      className="rounded accent-[#25F4EE]"
                    />
                    <span>Feature on top of Work with Artists</span>
                  </label>
                  <button
                    type="submit"
                    disabled={savingCampaign}
                    className="rounded-lg bg-[#25F4EE] px-4 py-2 font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50"
                  >
                    {savingCampaign ? 'Saving...' : '+ Add Sound Campaign'}
                  </button>
                </div>
              </form>

              {(overview.soundCampaigns || []).length === 0 ? (
                <p className="text-xs text-white/55 text-center py-6">No sound campaigns yet.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {(overview.soundCampaigns || []).map((c) => (
                    <div key={c.id} className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-xl overflow-hidden bg-black/50 border border-white/15 shrink-0 flex items-center justify-center">
                          {c.coverImageUrl ? (
                            <img src={c.coverImageUrl} alt={c.soundTitle} className="w-full h-full object-cover" />
                          ) : (
                            <Music2 className="w-5 h-5 text-[#25F4EE]" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm text-white truncate">{c.title}</span>
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                                c.status === 'active'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : c.status === 'pending_review'
                                    ? 'bg-amber-400/20 text-amber-300'
                                    : 'bg-[#FE2C55]/20 text-[#FE2C55]'
                              }`}
                            >
                              {c.status}
                            </span>
                            {c.isFeatured && (
                              <span className="rounded bg-[#25F4EE]/20 text-[#25F4EE] px-2 py-0.5 text-[10px] font-bold">
                                Featured
                              </span>
                            )}
                          </div>
                          <p className="text-white/60 mt-0.5 truncate">
                            {c.artistStageName} · ♪ {c.soundTitle} · Up to ${c.prizePoolUsd} · {c.daysRemaining ?? '—'}d left · {c.submissionsCount} submitted
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleUpdateSoundCampaign(c.id, { status: 'active' })}
                          className="rounded-lg bg-[#25F4EE] px-3 py-1.5 font-extrabold text-black"
                        >
                          Approve Live
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateSoundCampaign(c.id, { isFeatured: !c.isFeatured })}
                          className="rounded-lg border border-amber-400/45 px-2.5 py-1.5 font-bold text-amber-300"
                        >
                          {c.isFeatured ? 'Unfeature' : 'Feature'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleUpdateSoundCampaign(c.id, { status: 'ended' })}
                          className="rounded-lg border border-white/20 px-2.5 py-1.5 font-bold text-white/75"
                        >
                          End
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSoundCampaign(c.id)}
                          className="rounded-lg border border-[#FE2C55]/40 px-2.5 py-1.5 text-[#FE2C55]"
                          aria-label="Delete sound campaign"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Paid Winners Showcase Section */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-6">
              <div>
                <h2 className="font-display text-xl font-bold flex items-center gap-2 text-white">
                  <Trophy className="w-5 h-5 text-amber-400" aria-hidden="true" />
                  <span>Paid Sound Winners Showcase ({(overview.winners || []).length})</span>
                </h2>
                <p className="text-xs text-white/60 mt-1">
                  Publish creators who won payouts using artist sounds. You can also click &ldquo;Post as Winner&rdquo; on any video in Creator Videos.
                </p>
              </div>

              <form onSubmit={handleCreateWinner} className="rounded-xl border border-white/10 bg-[#12141A] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Winner Display Name *"
                  value={newWinnerForm.creatorName}
                  onChange={(e) => setNewWinnerForm({ ...newWinnerForm, creatorName: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="@handle *"
                  value={newWinnerForm.handle}
                  onChange={(e) => setNewWinnerForm({ ...newWinnerForm, handle: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                />
                <input
                  type="text"
                  placeholder="Country"
                  value={newWinnerForm.country}
                  onChange={(e) => setNewWinnerForm({ ...newWinnerForm, country: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Campaign Title *"
                  value={newWinnerForm.campaignTitle}
                  onChange={(e) => setNewWinnerForm({ ...newWinnerForm, campaignTitle: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Sound Title *"
                  value={newWinnerForm.soundTitle}
                  onChange={(e) => setNewWinnerForm({ ...newWinnerForm, soundTitle: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <input
                  type="number"
                  min="1"
                  required
                  placeholder="Amount Won (USD) *"
                  value={newWinnerForm.amountWonUsd}
                  onChange={(e) => setNewWinnerForm({ ...newWinnerForm, amountWonUsd: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Views Count"
                  value={newWinnerForm.viewsCount}
                  onChange={(e) => setNewWinnerForm({ ...newWinnerForm, viewsCount: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 font-mono text-white"
                />
                <input
                  type="url"
                  placeholder="TikTok Video URL"
                  value={newWinnerForm.videoUrl}
                  onChange={(e) => setNewWinnerForm({ ...newWinnerForm, videoUrl: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white sm:col-span-2"
                />
                <input
                  type="text"
                  placeholder="Winner quote or note"
                  value={newWinnerForm.quote}
                  onChange={(e) => setNewWinnerForm({ ...newWinnerForm, quote: e.target.value })}
                  className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white sm:col-span-2"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-white/80 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newWinnerForm.isVerified}
                      onChange={(e) => setNewWinnerForm({ ...newWinnerForm, isVerified: e.target.checked })}
                      className="rounded accent-[#1D9BF0]"
                    />
                    <span>Blue Tick</span>
                  </label>
                  <button
                    type="submit"
                    disabled={savingWinner}
                    className="rounded-lg bg-amber-400 px-4 py-2 font-extrabold text-black hover:bg-amber-300 disabled:opacity-50"
                  >
                    {savingWinner ? 'Saving...' : '+ Publish Winner'}
                  </button>
                </div>
              </form>

              {(overview.winners || []).length === 0 ? (
                <p className="text-xs text-white/55 text-center py-6">No winners published yet.</p>
              ) : (
                <div className="divide-y divide-white/10">
                  {(overview.winners || []).map((w) => (
                    <div key={w.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <div>
                        <p className="font-bold text-white inline-flex items-center gap-1.5">
                          <span>{w.creatorName}</span>
                          {w.isVerified && <VerifiedBadge size="sm" />}
                          <span className="font-mono text-white/50">{w.handle}</span>
                          <span className="font-mono text-[#25F4EE]">${w.amountWonUsd.toLocaleString()}</span>
                        </p>
                        <p className="text-white/60 mt-0.5">
                          {w.campaignTitle} · ♪ {w.soundTitle} · {w.viewsCount.toLocaleString()} views
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleWinnerPublish(w.id, !w.isPublished)}
                          className={`rounded-lg px-3 py-1.5 font-bold ${
                            w.isPublished
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/35'
                              : 'bg-white/10 text-white/70 border border-white/15'
                          }`}
                        >
                          {w.isPublished ? 'Published' : 'Hidden'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteWinner(w.id)}
                          className="rounded-lg border border-[#FE2C55]/40 px-2.5 py-1.5 text-[#FE2C55]"
                          aria-label="Delete winner post"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 7: FULL PLATFORM INSPECTOR, DIAGNOSTICS & SECURITY */}
        {activeTab === 'security' && (() => {
          const eventTypes = Array.from(
            new Set(securityLogsList.map((l) => l.eventType)),
          ).sort();
          const auditQuery = auditSearch.trim().toLowerCase();
          const filteredAuditLogs = securityLogsList.filter((log) => {
            if (auditEventFilter !== 'all' && log.eventType !== auditEventFilter) return false;
            if (!auditQuery) return true;
            return JSON.stringify(log).toLowerCase().includes(auditQuery);
          });

          const inspectorCollections: {
            key: InspectorCollectionKey;
            label: string;
            jumpTab?: AdminTab;
            rows: Array<Record<string, unknown>>;
          }[] = [
            {
              key: 'artistSubmissions',
              label: `Artist Links (${overview.artistSubmissions.length})`,
              jumpTab: 'artist_links',
              rows: overview.artistSubmissions as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'creatorPosts',
              label: `Creator Posts (${overview.creatorPosts.length})`,
              jumpTab: 'creator_posts',
              rows: overview.creatorPosts as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'creators',
              label: `Creators (${overview.creators.length})`,
              jumpTab: 'creators',
              rows: overview.creators as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'artists',
              label: `Artists (${overview.artists.length})`,
              jumpTab: 'artists',
              rows: overview.artists as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'withdrawalRequests',
              label: `Withdrawals (${(overview.withdrawalRequests || []).length})`,
              jumpTab: 'withdrawals',
              rows: (overview.withdrawalRequests || []) as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'payouts',
              label: `26th Payouts (${overview.payouts.length})`,
              jumpTab: 'withdrawals',
              rows: overview.payouts as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'sectionPosts',
              label: `Section Posts (${overview.sectionPosts.length})`,
              jumpTab: 'site_cms',
              rows: overview.sectionPosts as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'homepageBanners',
              label: `Banners (${bannersList.length})`,
              jumpTab: 'site_cms',
              rows: bannersList as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'featuredCreators',
              label: `Featured Creators (${featuredCreatorsList.length})`,
              jumpTab: 'site_cms',
              rows: featuredCreatorsList as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'categories',
              label: `Categories (${categoriesList.length})`,
              jumpTab: 'site_cms',
              rows: categoriesList as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'mediaAssets',
              label: `Media Assets (${mediaAssetsList.length})`,
              jumpTab: 'site_cms',
              rows: mediaAssetsList as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'contactMessages',
              label: `Contact Messages (${overview.contactMessages.length})`,
              jumpTab: 'inquiries',
              rows: overview.contactMessages as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'newsletterSubscribers',
              label: `Newsletter (${(overview.newsletterSubscribers || []).length})`,
              jumpTab: 'inquiries',
              rows: (overview.newsletterSubscribers || []) as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'sponsorshipInquiries',
              label: `Sponsorships (${overview.sponsorshipInquiries.length})`,
              jumpTab: 'inquiries',
              rows: overview.sponsorshipInquiries as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'industryPartners',
              label: `Partners (${overview.industryPartners.length})`,
              jumpTab: 'inquiries',
              rows: overview.industryPartners as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'collaborationRequests',
              label: `Collaborations (${overview.collaborationRequests.length})`,
              jumpTab: 'inquiries',
              rows: overview.collaborationRequests as unknown as Array<Record<string, unknown>>,
            },
            {
              key: 'securityLogs',
              label: `Security Logs (${securityLogsList.length})`,
              rows: securityLogsList as unknown as Array<Record<string, unknown>>,
            },
          ];

          const selectedCollection =
            inspectorCollections.find((c) => c.key === inspectorCollection) ||
            inspectorCollections[0];
          const inspQuery = inspectorSearch.trim().toLowerCase();
          const filteredInspectorRows = selectedCollection.rows.filter((row) =>
            !inspQuery ? true : JSON.stringify(row).toLowerCase().includes(inspQuery),
          );

          return (
            <div className="space-y-6">
              {/* System Persistence & Storage Diagnostics */}
              {overview.persistence && (
                <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-[#25F4EE] inline-flex items-center gap-1.5">
                      <Database className="w-4 h-4" aria-hidden="true" />
                      <span>System Persistence &amp; Storage Diagnostics</span>
                    </p>
                    <span
                      className={`font-mono font-bold ${
                        overview.persistence.mode === 'supabase'
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                      }`}
                    >
                      MODE: {overview.persistence.mode.toUpperCase()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="rounded-xl border border-white/10 bg-[#12141A] p-3">
                      <p className="text-white/50">Supabase URL</p>
                      <p className="font-mono font-bold text-white mt-0.5">
                        {overview.persistence.hasSupabaseUrl ? 'Configured' : 'Missing'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#12141A] p-3">
                      <p className="text-white/50">Service Role Key</p>
                      <p className="font-mono font-bold text-white mt-0.5">
                        {overview.persistence.hasSupabaseServiceRoleKey ? 'Configured' : 'Missing'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#12141A] p-3">
                      <p className="text-white/50">Schema Readiness</p>
                      <p className="font-mono font-bold text-white mt-0.5">
                        {overview.persistence.supabaseSchemaReady ? 'Ready (21 tables)' : overview.persistence.diagnosticReason || 'Check SQL'}
                      </p>
                    </div>
                    <div className="rounded-xl border border-white/10 bg-[#12141A] p-3">
                      <p className="text-white/50">Media Bucket</p>
                      <p className="font-mono font-bold text-white mt-0.5">
                        {overview.persistence.mediaBucket}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Full Platform Data Inspector (All 17 Datasets) */}
              <div className="rounded-2xl border border-[#25F4EE]/30 bg-[#0B0C10] p-6 space-y-4 text-xs">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-[#25F4EE]">Full Platform Data Inspector</p>
                    <h2 className="mt-1 font-display text-xl font-bold text-white">
                      Inspect Every Record Across All 17 Platform Collections
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={inspectorCollection}
                      onChange={(e) => {
                        setInspectorCollection(e.target.value as InspectorCollectionKey);
                        setExpandedInspectorId(null);
                      }}
                      className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white font-semibold"
                    >
                      {inspectorCollections.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="search"
                      value={inspectorSearch}
                      onChange={(e) => setInspectorSearch(e.target.value)}
                      placeholder="Filter records (ID, name, email, URL)..."
                      className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-white w-56"
                    />
                    {selectedCollection.jumpTab && (
                      <button
                        type="button"
                        onClick={() => setActiveTab(selectedCollection.jumpTab!)}
                        className="rounded-lg bg-[#25F4EE] px-3 py-2 font-extrabold text-black hover:bg-[#52F7F2]"
                      >
                        Open Editor Tab
                      </button>
                    )}
                  </div>
                </div>

                {filteredInspectorRows.length === 0 ? (
                  <p className="text-white/55 py-6 text-center">No matching records in {selectedCollection.label}.</p>
                ) : (
                  <div className="divide-y divide-white/10 max-h-[460px] overflow-y-auto pr-1">
                    {filteredInspectorRows.map((row, idx) => {
                      const rowId = String(row.id || row.referenceId || idx);
                      const titleLabel = String(
                        row.stageName ||
                          row.songTitle ||
                          row.title ||
                          row.name ||
                          row.companyName ||
                          row.organizationName ||
                          row.fullName ||
                          row.email ||
                          row.eventType ||
                          row.originalFilename ||
                          rowId,
                      );
                      const statusLabel = row.status ? String(row.status) : '';
                      const isExpanded = expandedInspectorId === rowId;
                      return (
                        <div key={rowId} className="py-3 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-mono text-white/45">{String(row.referenceId || rowId)}</span>
                              <span className="font-bold text-white truncate">{titleLabel}</span>
                              {statusLabel && (
                                <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[11px] text-[#25F4EE]">
                                  {statusLabel}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => copyToClipboard(JSON.stringify(row, null, 2), 'record JSON')}
                                className="inline-flex items-center gap-1 rounded border border-white/15 px-2.5 py-1 text-[11px] text-white/80 hover:border-[#25F4EE]"
                              >
                                <Copy className="w-3 h-3" aria-hidden="true" />
                                <span>Copy JSON</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setExpandedInspectorId(isExpanded ? null : rowId)}
                                className="rounded border border-white/15 px-2.5 py-1 text-[11px] font-bold text-[#25F4EE] hover:bg-[#25F4EE]/10"
                              >
                                {isExpanded ? 'Hide Fields' : 'Inspect All Fields'}
                              </button>
                            </div>
                          </div>
                          {isExpanded && (
                            <pre className="rounded-xl border border-white/10 bg-[#050608] p-3 text-[11px] font-mono text-white/80 overflow-x-auto max-h-72">
                              {JSON.stringify(row, null, 2)}
                            </pre>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-8 space-y-6">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-bold text-[#25F4EE]">
                      <KeyRound className="w-4 h-4" aria-hidden="true" />
                      <span>Admin Security</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-xl font-bold text-white">
                      Change VYBZ Admin Password
                    </h2>
                    <p className="mt-1 text-xs text-white/65 leading-relaxed">
                      Update your Admin login password anytime. Your active session refreshes
                      automatically and invalidates older sessions.
                    </p>
                  </div>

                  <form onSubmit={handleChangePassword} className="space-y-4 text-xs">
                    <div>
                      <label htmlFor="currentAdminPassword" className="block font-semibold text-white/80 mb-1.5">
                        Current Password *
                      </label>
                      <input
                        id="currentAdminPassword"
                        type="password"
                        required
                        value={passwordForm.currentPassword}
                        onChange={(e) =>
                          setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                        }
                        placeholder="Enter current password"
                        className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="newAdminPassword" className="block font-semibold text-white/80 mb-1.5">
                        New Password (min 8 chars) *
                      </label>
                      <input
                        id="newAdminPassword"
                        type="password"
                        required
                        minLength={8}
                        value={passwordForm.newPassword}
                        onChange={(e) =>
                          setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                        }
                        placeholder="Enter new password"
                        className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="confirmAdminPassword" className="block font-semibold text-white/80 mb-1.5">
                        Confirm New Password *
                      </label>
                      <input
                        id="confirmAdminPassword"
                        type="password"
                        required
                        minLength={8}
                        value={passwordForm.confirmPassword}
                        onChange={(e) =>
                          setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                        }
                        placeholder="Re-type new password"
                        className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={changingPassword}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-2.5 text-xs font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50 transition-colors"
                    >
                      <KeyRound className="w-4 h-4" aria-hidden="true" />
                      <span>{changingPassword ? 'Updating...' : 'Update Admin Password'}</span>
                    </button>
                  </form>
                </div>

                <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-8 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-[#FE2C55]">Security &amp; Content Audit Trail</p>
                      <h2 className="mt-1 font-display text-xl font-bold text-white">
                        Recent Admin &amp; Upload Events ({filteredAuditLogs.length} / {securityLogsList.length})
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <select
                        value={auditEventFilter}
                        onChange={(e) => setAuditEventFilter(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 text-white"
                      >
                        <option value="all">All Events</option>
                        {eventTypes.map((ev) => (
                          <option key={ev} value={ev}>
                            {ev}
                          </option>
                        ))}
                      </select>
                      <input
                        type="search"
                        value={auditSearch}
                        onChange={(e) => setAuditSearch(e.target.value)}
                        placeholder="Search logs..."
                        className="rounded-lg border border-white/15 bg-[#12141A] px-2.5 py-1.5 text-white w-40"
                      />
                    </div>
                  </div>

                  {filteredAuditLogs.length === 0 ? (
                    <p className="text-xs text-white/55 py-6">No matching audit events recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-white/10 max-h-[420px] overflow-y-auto pr-1 text-xs">
                      {filteredAuditLogs.map((log) => {
                        const isLogOpen = expandedAuditId === log.id;
                        return (
                          <div key={log.id} className="py-2.5 space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-mono font-bold text-[#25F4EE]">{log.eventType}</span>
                                {log.path && <span className="text-white/55 ml-2">{log.path}</span>}
                                {log.ipAddress && (
                                  <span className="text-white/40 ml-2 font-mono">{log.ipAddress}</span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                {log.details && (
                                  <button
                                    type="button"
                                    onClick={() => setExpandedAuditId(isLogOpen ? null : log.id)}
                                    className="rounded border border-white/15 px-2 py-0.5 text-[11px] text-white/75 hover:border-[#25F4EE]"
                                  >
                                    {isLogOpen ? 'Hide Details' : 'Details'}
                                  </button>
                                )}
                                <span className="text-white/45 font-mono">
                                  {new Date(log.createdAt).toLocaleString()}
                                </span>
                              </div>
                            </div>
                            {isLogOpen && log.details && (
                              <pre className="rounded-lg border border-white/10 bg-[#050608] p-2.5 text-[11px] font-mono text-white/75 overflow-x-auto">
                                {JSON.stringify(log.details, null, 2)}
                              </pre>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
        {token && (
          <div className="mt-8">
            <AdminSocialModerationPanel token={token} />
          </div>
        )}
      </div>
    </div>
  );
}
