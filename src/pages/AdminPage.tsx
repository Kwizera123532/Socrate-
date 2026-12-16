import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Save,
  Shield,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  AdminSectionPost,
  ArtistProfile,
  ArtistSubmissionItem,
  CreatorPostItem,
  CreatorProfile,
  PayoutItem,
  PayoutScheduleInfo,
  ReviewStatus,
  RoutePath,
  SectionTarget,
  SiteContentConfig,
} from '../types/platform';
import { DEFAULT_SITE_CONFIG } from '../content/platformContent';

interface AdminPageProps {
  token: string | null;
  onAuthToken: (token: string | null) => void;
  onSiteContentUpdated?: () => void;
}

interface AdminOverviewData {
  siteConfig: SiteContentConfig;
  sectionPosts: AdminSectionPost[];
  payoutSchedule: PayoutScheduleInfo;
  summary: {
    totalCreators: number;
    totalArtists: number;
    pendingArtistLinks: number;
    approvedArtistLinks: number;
    pendingCreatorPosts: number;
    approvedCreatorPosts: number;
    collaborationRequests: number;
    partnerInquiries: number;
    sponsorInquiries: number;
    contactMessages: number;
  };
  artistSubmissions: ArtistSubmissionItem[];
  creatorPosts: CreatorPostItem[];
  creators: (CreatorProfile & {
    postCount: number;
    liveViews: number;
    grossEarningsUsd: number;
    pendingBalanceUsd: number;
  })[];
  artists: (ArtistProfile & {
    submissionCount: number;
    liveViews: number;
  })[];
  payouts: PayoutItem[];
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
    subject: string;
    message: string;
    createdAt: string;
  }>;
}

type AdminTab =
  | 'artist_links'
  | 'creator_posts'
  | 'site_cms'
  | 'creators'
  | 'artists'
  | 'inquiries';

const SECTION_LABELS: { value: SectionTarget; label: string }[] = [
  { value: 'home', label: 'Home Page' },
  { value: 'artists', label: 'For Artists' },
  { value: 'creator-network', label: 'Creator Network' },
  { value: 'featured-creators', label: 'Featured Creators' },
  { value: 'industry-partners', label: 'Industry Partners' },
  { value: 'sponsorship', label: 'Sponsorship' },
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
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

  // Inline editors for Artist Links & Creator Posts
  const [editingArtistId, setEditingArtistId] = useState<string | null>(null);
  const [artistEditForm, setArtistEditForm] = useState({
    songTitle: '',
    platform: '',
    contentLink: '',
    liveRatePerSec: '0.4',
  });

  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [postEditForm, setPostEditForm] = useState({
    title: '',
    platform: '',
    contentUrl: '',
    bonusEarningsUsd: '3',
    liveRatePerSec: '0.5',
    earningPer1kViewsUsd: '1.5',
  });

  // CMS Site Config Editor State
  const [siteForm, setSiteForm] = useState<SiteContentConfig>(DEFAULT_SITE_CONFIG);
  const [siteConfigDirty, setSiteConfigDirty] = useState(false);
  const [savingSiteConfig, setSavingSiteConfig] = useState(false);

  // CMS Section Post Creator State
  const [newPost, setNewPost] = useState<{
    section: SectionTarget;
    badge: string;
    title: string;
    description: string;
    linkLabel: string;
    linkUrl: string;
  }>({
    section: 'home',
    badge: 'Featured Update',
    title: '',
    description: '',
    linkLabel: '',
    linkUrl: '',
  });
  const [creatingPost, setCreatingPost] = useState(false);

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
      });
      if (res.status === 401 || res.status === 403) {
        onAuthToken(null);
        setOverview(null);
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as AdminOverviewData;
      setOverview(data);
      if (!siteConfigDirty && data.siteConfig) {
        setSiteForm(data.siteConfig);
      }
    } finally {
      setLoading(false);
    }
  }, [token, onAuthToken, siteConfigDirty]);

  useEffect(() => {
    if (!token) {
      setOverview(null);
      return;
    }
    fetchOverview();
    const timer = window.setInterval(fetchOverview, 8000);
    return () => window.clearInterval(timer);
  }, [token, fetchOverview]);

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (passcode.trim().length < 6) {
      setAuthError('Choose an admin password of at least 6 characters.');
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

  const handleReviewArtistLink = async (
    id: string,
    status: ReviewStatus,
    extra?: { songTitle?: string; platform?: string; contentLink?: string; liveRatePerSec?: number },
  ) => {
    if (!token) return;
    setActionMsg(null);
    const res = await fetch(`/api/admin/artist-submissions/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status,
        adminNote: noteInputs[id] || undefined,
        ...extra,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setActionMsg(
        status === 'approved'
          ? 'Artist link approved. Live counting is now active.'
          : status === 'rejected'
            ? 'Artist link declined.'
            : 'Artist link moved back to Pending Review.',
      );
      setEditingArtistId(null);
      fetchOverview();
    } else {
      setActionMsg(data.error || 'Unable to update artist link.');
    }
  };

  const handleDeleteArtistSubmission = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/artist-submissions/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setActionMsg('Artist submission deleted.');
      fetchOverview();
    }
  };

  const handleReviewCreatorPost = async (
    id: string,
    status: ReviewStatus,
    extra?: {
      title?: string;
      platform?: string;
      contentUrl?: string;
      bonusEarningsUsd?: number;
      liveRatePerSec?: number;
      earningPer1kViewsUsd?: number;
    },
  ) => {
    if (!token) return;
    setActionMsg(null);
    const res = await fetch(`/api/admin/creator-posts/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        status,
        adminNote: noteInputs[id] || undefined,
        ...extra,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setActionMsg(
        status === 'approved'
          ? 'Creator post approved. Live counts and earnings are active.'
          : status === 'rejected'
            ? 'Creator post declined.'
            : 'Creator post set to Pending Review.',
      );
      setEditingPostId(null);
      fetchOverview();
    } else {
      setActionMsg(data.error || 'Unable to update creator post.');
    }
  };

  const handleDeleteCreatorPost = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/creator-posts/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setActionMsg('Creator post deleted.');
      fetchOverview();
    }
  };

  const handleDeleteAccount = async (type: 'creators' | 'artists', id: string, label: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/${type}/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setActionMsg(`Removed account: ${label}`);
      fetchOverview();
    }
  };

  const handleReviewInquiry = async (
    kind: 'collaboration' | 'partner' | 'sponsor',
    id: string,
    status: ReviewStatus,
  ) => {
    if (!token) return;
    const res = await fetch(`/api/admin/inquiries/${kind}/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setActionMsg(`Inquiry marked as ${status === 'approved' ? 'Approved' : status === 'rejected' ? 'Declined' : 'Pending Review'}.`);
      fetchOverview();
    }
  };

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingSiteConfig(true);
    setActionMsg(null);
    try {
      const res = await fetch('/api/admin/site-config', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(siteForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to save site edits.');
      setSiteForm(data.siteConfig);
      setSiteConfigDirty(false);
      setActionMsg('All site titles, buttons, cards, and footer text saved live.');
      onSiteContentUpdated?.();
      fetchOverview();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to save site changes.');
    } finally {
      setSavingSiteConfig(false);
    }
  };

  const handleCreateSectionPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setCreatingPost(true);
    setActionMsg(null);
    try {
      const res = await fetch('/api/admin/section-posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ ...newPost, isActive: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to publish post.');
      setNewPost({
        section: 'home',
        badge: 'Featured Update',
        title: '',
        description: '',
        linkLabel: '',
        linkUrl: '',
      });
      setActionMsg(`Published new feature/post to ${newPost.section}.`);
      onSiteContentUpdated?.();
      fetchOverview();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to publish post.');
    } finally {
      setCreatingPost(false);
    }
  };

  const handleToggleSectionPost = async (post: AdminSectionPost) => {
    if (!token) return;
    const res = await fetch(`/api/admin/section-posts/${post.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ isActive: !post.isActive }),
    });
    if (res.ok) {
      setActionMsg(post.isActive ? 'Feature hidden from site.' : 'Feature published live.');
      onSiteContentUpdated?.();
      fetchOverview();
    }
  };

  const handleDeleteSectionPost = async (id: string) => {
    if (!token) return;
    const res = await fetch(`/api/admin/section-posts/${id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setActionMsg('Section post deleted.');
      onSiteContentUpdated?.();
      fetchOverview();
    }
  };

  const handleSettlePayout = async (creatorId: string) => {
    if (!token) return;
    setActionMsg(null);
    const res = await fetch(`/api/admin/payouts/${creatorId}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (res.ok) {
      setActionMsg(
        `Recorded 26th payout (${data.payout.referenceId}) for $${data.payout.amountUsd.toFixed(2)}.`,
      );
      fetchOverview();
    } else {
      setActionMsg(data.error || 'Unable to process payout.');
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
              <span>DEBENJO Control Access</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold text-white">
              {needsFirstRunClaim ? 'Set DEBENJO Admin Password' : 'DEBENJO Sign In'}
            </h1>
            <p className="text-xs text-white/65 leading-relaxed">
              {needsFirstRunClaim
                ? 'Create your private admin password to inspect every link, approve or decline submissions, edit site titles/features across all sections, and manage payouts.'
                : 'Enter your admin password to inspect everything, approve or decline links, publish features, edit site titles, and manage 26th-of-month payouts.'}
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
                  {needsFirstRunClaim ? 'Choose Password (min 6 chars) *' : 'Password *'}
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

  // ==================== ADMIN CONSOLE DASHBOARD ====================
  return (
    <div className="bg-[#000000] text-white min-h-screen py-10 lg:py-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
          <div>
            <p className="text-xs font-bold text-[#FE2C55]">DEBENJO · Full Platform Control</p>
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

        {actionMsg && (
          <div role="status" className="rounded-xl border border-[#25F4EE]/40 bg-[#25F4EE]/10 px-4 py-3 text-xs font-semibold text-[#25F4EE]">
            {actionMsg}
          </div>
        )}

        {/* Summary KPI Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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

          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-5">
            <p className="text-xs text-white/55">Registered Accounts</p>
            <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-[#25F4EE]">
              {overview.summary.totalCreators + overview.summary.totalArtists}
            </p>
            <p className="text-xs text-white/45 mt-1">
              {overview.summary.totalCreators} creators · {overview.summary.totalArtists} artists
            </p>
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-5">
            <p className="text-xs text-white/55">Active Section Posts</p>
            <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-white">
              {overview.sectionPosts.filter((p) => p.isActive).length}
            </p>
            <p className="text-xs text-white/45 mt-1">
              {overview.summary.collaborationRequests +
                overview.summary.partnerInquiries +
                overview.summary.sponsorInquiries +
                overview.summary.contactMessages}{' '}
              total inquiries
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0B0C10] border border-white/10 rounded-xl w-fit">
          {(
            [
              ['artist_links', `Artist Links (${overview.artistSubmissions.length})`],
              ['creator_posts', `Creator Posts (${overview.creatorPosts.length})`],
              ['site_cms', 'Edit Site, Titles & Features'],
              ['creators', `Creators & 26th Payouts (${overview.creators.length})`],
              ['artists', `Artists (${overview.artists.length})`],
              ['inquiries', 'Inquiries & Approvals'],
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

        {/* TAB 1: ARTIST LINKS REVIEW */}
        {activeTab === 'artist_links' && (
          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">Artist Content Links Queue</h2>
            {overview.artistSubmissions.length === 0 ? (
              <p className="text-sm text-white/60 py-8 text-center">No artist links submitted yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {overview.artistSubmissions.map((sub) => {
                  const isEditing = editingArtistId === sub.id;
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
                            Objective: {sub.objective} {sub.notes ? `· Notes: ${sub.notes}` : ''}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <input
                            type="text"
                            placeholder="Optional review note"
                            value={noteInputs[sub.id] ?? ''}
                            onChange={(e) =>
                              setNoteInputs({ ...noteInputs, [sub.id]: e.target.value })
                            }
                            className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-xs text-white w-40"
                          />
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
                                  liveRatePerSec: String(sub.liveRatePerSec || 0.4),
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
                          <input
                            type="text"
                            value={artistEditForm.songTitle}
                            onChange={(e) => setArtistEditForm({ ...artistEditForm, songTitle: e.target.value })}
                            placeholder="Song title"
                            className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                          <input
                            type="text"
                            value={artistEditForm.platform}
                            onChange={(e) => setArtistEditForm({ ...artistEditForm, platform: e.target.value })}
                            placeholder="Platform"
                            className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                          <input
                            type="url"
                            value={artistEditForm.contentLink}
                            onChange={(e) => setArtistEditForm({ ...artistEditForm, contentLink: e.target.value })}
                            placeholder="Content URL"
                            className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              value={artistEditForm.liveRatePerSec}
                              onChange={(e) =>
                                setArtistEditForm({ ...artistEditForm, liveRatePerSec: e.target.value })
                              }
                              placeholder="Views/sec"
                              className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white w-24"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                handleReviewArtistLink(sub.id, sub.status, {
                                  songTitle: artistEditForm.songTitle,
                                  platform: artistEditForm.platform,
                                  contentLink: artistEditForm.contentLink,
                                  liveRatePerSec: Number(artistEditForm.liveRatePerSec) || 0.4,
                                })
                              }
                              className="rounded-lg bg-[#25F4EE] px-3 py-2 font-extrabold text-black"
                            >
                              Save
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
        )}

        {/* TAB 2: CREATOR POSTS REVIEW */}
        {activeTab === 'creator_posts' && (
          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">Creator Posts Queue</h2>
            {overview.creatorPosts.length === 0 ? (
              <p className="text-sm text-white/60 py-8 text-center">No creator posts submitted yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {overview.creatorPosts.map((post) => {
                  const isEditing = editingPostId === post.id;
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
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <input
                            type="text"
                            placeholder="Optional review note"
                            value={noteInputs[post.id] ?? ''}
                            onChange={(e) =>
                              setNoteInputs({ ...noteInputs, [post.id]: e.target.value })
                            }
                            className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-xs text-white w-40"
                          />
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
                            onClick={() => {
                              if (isEditing) {
                                setEditingPostId(null);
                              } else {
                                setEditingPostId(post.id);
                                setPostEditForm({
                                  title: post.title,
                                  platform: post.platform,
                                  contentUrl: post.contentUrl,
                                  bonusEarningsUsd: String(post.bonusEarningsUsd || 3),
                                  liveRatePerSec: String(post.liveRatePerSec || 0.5),
                                  earningPer1kViewsUsd: String(post.earningPer1kViewsUsd || 1.5),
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
                        <div className="rounded-xl border border-white/15 bg-[#12141A] p-4 grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
                          <input
                            type="text"
                            value={postEditForm.title}
                            onChange={(e) => setPostEditForm({ ...postEditForm, title: e.target.value })}
                            placeholder="Title"
                            className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                          <input
                            type="text"
                            value={postEditForm.platform}
                            onChange={(e) => setPostEditForm({ ...postEditForm, platform: e.target.value })}
                            placeholder="Platform"
                            className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                          <input
                            type="url"
                            value={postEditForm.contentUrl}
                            onChange={(e) => setPostEditForm({ ...postEditForm, contentUrl: e.target.value })}
                            placeholder="Content URL"
                            className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={postEditForm.bonusEarningsUsd}
                            onChange={(e) =>
                              setPostEditForm({ ...postEditForm, bonusEarningsUsd: e.target.value })
                            }
                            placeholder="Bonus USD"
                            className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            value={postEditForm.liveRatePerSec}
                            onChange={(e) =>
                              setPostEditForm({ ...postEditForm, liveRatePerSec: e.target.value })
                            }
                            placeholder="Views/sec"
                            className="rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleReviewCreatorPost(post.id, post.status, {
                                title: postEditForm.title,
                                platform: postEditForm.platform,
                                contentUrl: postEditForm.contentUrl,
                                bonusEarningsUsd: Number(postEditForm.bonusEarningsUsd) || 0,
                                liveRatePerSec: Number(postEditForm.liveRatePerSec) || 0.5,
                                earningPer1kViewsUsd: Number(postEditForm.earningPer1kViewsUsd) || 1.5,
                              })
                            }
                            className="rounded-lg bg-[#25F4EE] px-3 py-2 font-extrabold text-black"
                          >
                            Save Edits
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: FULL SITE CMS — EDIT TITLES, SECTIONS & ADD POSTS/FEATURES */}
        {activeTab === 'site_cms' && (
          <div className="space-y-8">
            {/* Add New Feature or Post to ANY Section */}
            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-5">
              <div>
                <p className="text-xs font-bold text-[#25F4EE]">Add Post or Feature</p>
                <h2 className="mt-1 font-display text-xl font-bold">
                  Publish Content or Feature to Any Section
                </h2>
              </div>

              <form onSubmit={handleCreateSectionPost} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-semibold text-white/75 mb-1.5">Target Section *</label>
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

                <div className="md:col-span-2">
                  <label className="block font-semibold text-white/75 mb-1.5">Post / Feature Title *</label>
                  <input
                    type="text"
                    required
                    value={newPost.title}
                    onChange={(e) => setNewPost({ ...newPost, title: e.target.value })}
                    placeholder="Headline for this feature or announcement"
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-semibold text-white/75 mb-1.5">Description *</label>
                  <textarea
                    rows={3}
                    required
                    value={newPost.description}
                    onChange={(e) => setNewPost({ ...newPost, description: e.target.value })}
                    placeholder="Details visible to visitors in that section"
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  />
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

                <div>
                  <label className="block font-semibold text-white/75 mb-1.5">Optional Link (Path or URL)</label>
                  <input
                    type="text"
                    value={newPost.linkUrl}
                    onChange={(e) => setNewPost({ ...newPost, linkUrl: e.target.value })}
                    placeholder="/artists or https://..."
                    className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3 py-2.5 text-white"
                  />
                </div>

                <div className="md:col-span-2">
                  <button
                    type="submit"
                    disabled={creatingPost}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-2.5 text-xs font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>{creatingPost ? 'Publishing...' : 'Publish Feature / Post Live'}</span>
                  </button>
                </div>
              </form>

              {overview.sectionPosts.length > 0 && (
                <div className="pt-4 border-t border-white/10 space-y-3">
                  <h3 className="text-xs font-bold text-white/65">Published Section Posts ({overview.sectionPosts.length})</h3>
                  <div className="divide-y divide-white/10">
                    {overview.sectionPosts.map((sp) => (
                      <div key={sp.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[#FE2C55]">{sp.section}</span>
                            <span>·</span>
                            <span className="text-white/60">{sp.badge}</span>
                            <span>·</span>
                            <span className={sp.isActive ? 'text-emerald-400' : 'text-white/40'}>
                              {sp.isActive ? 'Live' : 'Hidden'}
                            </span>
                          </div>
                          <p className="font-bold text-white mt-0.5">{sp.title}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleSectionPost(sp)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-3 py-1.5 text-white hover:bg-white/10"
                          >
                            {sp.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            <span>{sp.isActive ? 'Hide' : 'Show'}</span>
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
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Edit All Site Titles, Buttons, Cards & Footer */}
            <form onSubmit={handleSaveSiteConfig} className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-6 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
                <div>
                  <p className="text-xs font-bold text-[#FE2C55]">Site Titles &amp; Copy Editor</p>
                  <h2 className="mt-1 font-display text-xl font-bold text-white">
                    Edit Homepage Hero, Section Cards, Headings &amp; Footer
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
                <div className="md:col-span-2">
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
            </form>
          </div>
        )}

        {/* TAB 4: CREATORS & 26TH PAYOUTS */}
        {activeTab === 'creators' && (
          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">
              Creator Accounts &amp; Monthly Payouts (26th of Every Month)
            </h2>
            {overview.creators.length === 0 ? (
              <p className="text-sm text-white/60 py-8 text-center">No creator accounts created yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {overview.creators.map((c) => (
                  <div key={c.id} className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1 text-xs">
                      <p className="font-display text-base font-bold text-white">
                        {c.stageName}{' '}
                        <span className="font-mono text-xs font-normal text-white/50">
                          ({c.referenceId})
                        </span>
                      </p>
                      <p className="text-white/70">
                        {c.fullName} · {c.email} · {c.whatsapp} · {c.city}, {c.country}
                      </p>
                      <p className="text-white/55">
                        Payout: {c.payoutMethod} ({c.payoutDetails || c.whatsapp})
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 shrink-0">
                      <div className="text-right text-xs">
                        <p className="text-white/50">Live Views / Posts</p>
                        <p className="font-mono font-bold tabular-nums text-white">
                          {c.liveViews.toLocaleString()} ({c.postCount})
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="text-white/50">Due on 26th</p>
                        <p className="font-mono font-bold tabular-nums text-[#25F4EE]">
                          ${c.pendingBalanceUsd.toFixed(2)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={c.pendingBalanceUsd <= 0}
                        onClick={() => handleSettlePayout(c.id)}
                        className="rounded-lg bg-[#D91B47] px-4 py-2 text-xs font-bold text-white hover:bg-[#FE2C55] disabled:opacity-40 transition-colors"
                      >
                        Mark Paid (26th)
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
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: ARTISTS DIRECTORY */}
        {activeTab === 'artists' && (
          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
            <h2 className="font-display text-xl font-bold">Registered Artist Accounts</h2>
            {overview.artists.length === 0 ? (
              <p className="text-sm text-white/60 py-8 text-center">No artist accounts created yet.</p>
            ) : (
              <div className="divide-y divide-white/10">
                {overview.artists.map((a) => (
                  <div key={a.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-display text-base font-bold text-white">
                        {a.stageName}{' '}
                        <span className="font-mono text-xs font-normal text-white/50">
                          ({a.referenceId})
                        </span>
                      </p>
                      <p className="text-white/70">
                        {a.artistName} · {a.email} · {a.phoneOrWhatsapp} · {a.country}
                      </p>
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
                        onClick={() => handleDeleteAccount('artists', a.id, a.stageName)}
                        aria-label={`Delete artist ${a.stageName}`}
                        className="rounded-lg border border-white/15 p-2 text-white/60 hover:text-[#FE2C55] hover:border-[#FE2C55]/45"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 6: INQUIRIES & APPROVALS */}
        {activeTab === 'inquiries' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-3">
              <h2 className="font-display text-lg font-bold">
                Featured Collaboration Requests ({overview.collaborationRequests.length})
              </h2>
              {overview.collaborationRequests.length === 0 ? (
                <p className="text-xs text-white/55">None yet.</p>
              ) : (
                overview.collaborationRequests.map((r) => (
                  <div key={r.id} className="border-t border-white/10 pt-3 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-white">
                        {r.creatorName} — {r.requesterName} ({r.requesterEmail})
                      </p>
                      <StatusBadge status={r.status || 'pending_review'} />
                    </div>
                    <p className="text-white/65">{r.campaignBrief}</p>
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => handleReviewInquiry('collaboration', r.id, 'approved')} className="px-2.5 py-1 rounded bg-[#25F4EE] text-black font-bold">Approve</button>
                      <button type="button" onClick={() => handleReviewInquiry('collaboration', r.id, 'pending_review')} className="px-2.5 py-1 rounded border border-amber-400/50 text-amber-300">Pending</button>
                      <button type="button" onClick={() => handleReviewInquiry('collaboration', r.id, 'rejected')} className="px-2.5 py-1 rounded border border-[#FE2C55]/50 text-[#FE2C55]">Decline</button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-3">
              <h2 className="font-display text-lg font-bold">
                Industry Partners &amp; Sponsors ({overview.industryPartners.length + overview.sponsorshipInquiries.length})
              </h2>
              {overview.industryPartners.map((p) => (
                <div key={p.id} className="border-t border-white/10 pt-3 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[#25F4EE]">
                      Partner: {p.organizationName} ({p.organizationType})
                    </p>
                    <StatusBadge status={p.status || 'pending_review'} />
                  </div>
                  <p className="text-white/75">{p.contactPerson} · {p.email}</p>
                  <p className="text-white/60">{p.proposedCollaboration}</p>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => handleReviewInquiry('partner', p.id, 'approved')} className="px-2.5 py-1 rounded bg-[#25F4EE] text-black font-bold">Approve</button>
                    <button type="button" onClick={() => handleReviewInquiry('partner', p.id, 'pending_review')} className="px-2.5 py-1 rounded border border-amber-400/50 text-amber-300">Pending</button>
                    <button type="button" onClick={() => handleReviewInquiry('partner', p.id, 'rejected')} className="px-2.5 py-1 rounded border border-[#FE2C55]/50 text-[#FE2C55]">Decline</button>
                  </div>
                </div>
              ))}
              {overview.sponsorshipInquiries.map((s) => (
                <div key={s.id} className="border-t border-white/10 pt-3 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-[#FE2C55]">
                      Sponsor: {s.companyName} ({s.programme})
                    </p>
                    <StatusBadge status={s.status || 'pending_review'} />
                  </div>
                  <p className="text-white/75">{s.contactPerson} · {s.email} · Budget: {s.proposedBudget || 'TBD'}</p>
                  <p className="text-white/60">{s.message}</p>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => handleReviewInquiry('sponsor', s.id, 'approved')} className="px-2.5 py-1 rounded bg-[#25F4EE] text-black font-bold">Approve</button>
                    <button type="button" onClick={() => handleReviewInquiry('sponsor', s.id, 'pending_review')} className="px-2.5 py-1 rounded border border-amber-400/50 text-amber-300">Pending</button>
                    <button type="button" onClick={() => handleReviewInquiry('sponsor', s.id, 'rejected')} className="px-2.5 py-1 rounded border border-[#FE2C55]/50 text-[#FE2C55]">Decline</button>
                  </div>
                </div>
              ))}
              {overview.industryPartners.length + overview.sponsorshipInquiries.length === 0 && (
                <p className="text-xs text-white/55">None yet.</p>
              )}
            </div>

            <div className="lg:col-span-2 rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-3">
              <h2 className="font-display text-lg font-bold">
                Contact Messages ({overview.contactMessages.length})
              </h2>
              {overview.contactMessages.length === 0 ? (
                <p className="text-xs text-white/55">No messages yet.</p>
              ) : (
                overview.contactMessages.map((m) => (
                  <div key={m.id} className="border-t border-white/10 pt-3 text-xs space-y-1">
                    <p className="font-semibold text-white">
                      [{m.inquiryType}] {m.subject} — {m.fullName} ({m.email})
                    </p>
                    <p className="text-white/65">{m.message}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
