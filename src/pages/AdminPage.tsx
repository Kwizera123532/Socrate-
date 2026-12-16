import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Lock,
  LogOut,
  RefreshCw,
  Shield,
  XCircle,
} from 'lucide-react';
import {
  ArtistProfile,
  ArtistSubmissionItem,
  CreatorPostItem,
  CreatorProfile,
  PayoutItem,
  PayoutScheduleInfo,
  ReviewStatus,
} from '../types/platform';

interface AdminPageProps {
  token: string | null;
  onAuthToken: (token: string | null) => void;
}

interface AdminOverviewData {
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

type AdminTab = 'artist_links' | 'creator_posts' | 'creators' | 'artists' | 'inquiries';

export function AdminPage({ token, onAuthToken }: AdminPageProps) {
  const [setupStatus, setSetupStatus] = useState<{ configured: boolean; usesEnvSecret: boolean } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('artist_links');
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [noteInputs, setNoteInputs] = useState<Record<string, string>>({});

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
    } finally {
      setLoading(false);
    }
  }, [token, onAuthToken]);

  useEffect(() => {
    if (!token) {
      setOverview(null);
      return;
    }
    fetchOverview();
    const timer = window.setInterval(fetchOverview, 7000);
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

  const handleReviewArtistLink = async (id: string, status: ReviewStatus) => {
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
      }),
    });
    if (res.ok) {
      setActionMsg(
        status === 'approved'
          ? 'Artist link approved. Live counting has started.'
          : 'Artist link status updated.',
      );
      fetchOverview();
    }
  };

  const handleReviewCreatorPost = async (id: string, status: ReviewStatus) => {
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
      }),
    });
    if (res.ok) {
      setActionMsg(
        status === 'approved'
          ? 'Creator post approved. Live counts and earnings are now active.'
          : 'Creator post status updated.',
      );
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
            <div className="flex items-center gap-2 text-xs font-bold text-[#FE2C55]">
              <Shield className="w-4 h-4" aria-hidden="true" />
              <span>VYBZ NETWORK Admin Console</span>
            </div>
            <h1 className="font-display text-2xl font-extrabold text-white">
              {needsFirstRunClaim ? 'Set Up Admin Access' : 'Admin Sign In'}
            </h1>
            <p className="text-xs text-white/65 leading-relaxed">
              {needsFirstRunClaim
                ? 'No admin password is configured yet. Create your Admin password below to lock this console and review all Artist links, Creator posts, live counts, and 26th-of-month payouts.'
                : 'Enter your Admin password to view all Artist links, Creator posts, accounts, live counts, and monthly payouts.'}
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
                  {needsFirstRunClaim ? 'Choose Admin Password (min 6 chars) *' : 'Admin Password *'}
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
                    ? 'Save Admin Password & Enter'
                    : 'Enter Admin Console'}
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
            <p className="text-xs font-bold text-[#FE2C55]">Full Platform Oversight</p>
            <h1 className="mt-1 font-display text-2xl sm:text-4xl font-extrabold text-white">
              VYBZ Admin Console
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
            <p className="text-xs text-white/55">Inquiries &amp; Messages</p>
            <p className="mt-1.5 font-display text-3xl font-extrabold tabular-nums text-white">
              {overview.summary.collaborationRequests +
                overview.summary.partnerInquiries +
                overview.summary.sponsorInquiries +
                overview.summary.contactMessages}
            </p>
            <p className="text-xs text-white/45 mt-1">Partners, sponsors &amp; collabs</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0B0C10] border border-white/10 rounded-xl w-fit">
          {(
            [
              ['artist_links', `Artist Links (${overview.artistSubmissions.length})`],
              ['creator_posts', `Creator Posts (${overview.creatorPosts.length})`],
              ['creators', `Creators & 26th Payouts (${overview.creators.length})`],
              ['artists', `Artists (${overview.artists.length})`],
              ['inquiries', 'All Inquiries'],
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
                {overview.artistSubmissions.map((sub) => (
                  <div key={sub.id} className="py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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
                              ? 'Rejected'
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
                        className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-xs text-white w-44"
                      />
                      <button
                        type="button"
                        onClick={() => handleReviewArtistLink(sub.id, 'approved')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#25F4EE] px-3.5 py-2 text-xs font-extrabold text-black hover:bg-[#52F7F2]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Approve &amp; Count</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewArtistLink(sub.id, 'rejected')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#FE2C55]/50 px-3.5 py-2 text-xs font-bold text-[#FE2C55] hover:bg-[#FE2C55]/10"
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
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
                {overview.creatorPosts.map((post) => (
                  <div key={post.id} className="py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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
                              ? 'Rejected'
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
                        className="rounded-lg border border-white/15 bg-[#12141A] px-3 py-2 text-xs text-white w-44"
                      />
                      <button
                        type="button"
                        onClick={() => handleReviewCreatorPost(post.id, 'approved')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#25F4EE] px-3.5 py-2 text-xs font-extrabold text-black hover:bg-[#52F7F2]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Approve &amp; Count</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReviewCreatorPost(post.id, 'rejected')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#FE2C55]/50 px-3.5 py-2 text-xs font-bold text-[#FE2C55] hover:bg-[#FE2C55]/10"
                      >
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CREATORS & 26TH PAYOUTS */}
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

                    <div className="flex flex-wrap items-center gap-5 shrink-0">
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
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: ARTISTS DIRECTORY */}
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
                    <div className="text-right">
                      <p className="text-white/50">Links / Live Views</p>
                      <p className="font-mono font-bold tabular-nums text-[#25F4EE]">
                        {a.submissionCount} links · {a.liveViews.toLocaleString()} views
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: INQUIRIES */}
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
                  <div key={r.id} className="border-t border-white/10 pt-3 text-xs space-y-1">
                    <p className="font-semibold text-white">
                      {r.creatorName} — {r.requesterName} ({r.requesterEmail})
                    </p>
                    <p className="text-white/65">{r.campaignBrief}</p>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-3">
              <h2 className="font-display text-lg font-bold">
                Industry Partners &amp; Sponsors ({overview.industryPartners.length + overview.sponsorshipInquiries.length})
              </h2>
              {overview.industryPartners.map((p) => (
                <div key={p.id} className="border-t border-white/10 pt-3 text-xs space-y-1">
                  <p className="font-semibold text-[#25F4EE]">
                    Partner: {p.organizationName} ({p.organizationType})
                  </p>
                  <p className="text-white/75">
                    {p.contactPerson} · {p.email}
                  </p>
                  <p className="text-white/60">{p.proposedCollaboration}</p>
                </div>
              ))}
              {overview.sponsorshipInquiries.map((s) => (
                <div key={s.id} className="border-t border-white/10 pt-3 text-xs space-y-1">
                  <p className="font-semibold text-[#FE2C55]">
                    Sponsor: {s.companyName} ({s.programme})
                  </p>
                  <p className="text-white/75">
                    {s.contactPerson} · {s.email} · Budget: {s.proposedBudget || 'TBD'}
                  </p>
                  <p className="text-white/60">{s.message}</p>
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
