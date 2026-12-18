import React, { useEffect, useState } from 'react';
import { Search, X, ShieldAlert, ArrowRight } from 'lucide-react';
import {
  ApiSubmissionSuccess,
  PublicCreatorProfile,
  RoutePath,
  SiteContentConfig,
} from '../types/platform';
import { AFRICAN_COUNTRIES, DEFAULT_SITE_CONFIG } from '../content/platformContent';
import { EditorialImage } from '../components/EditorialImage';
import { FormStatusBanner } from '../components/FormStatusBanner';
import { VerifiedBadge } from '../components/VerifiedBadge';

interface FeaturedCreatorsPageProps {
  onNavigate: (path: RoutePath) => void;
  initialCreators: PublicCreatorProfile[];
  siteConfig?: SiteContentConfig;
}

const FILTER_CATEGORIES = ['All', 'Dance', 'Comedy', 'Entertainment', 'Inspirational Content'];

export function FeaturedCreatorsPage({
  onNavigate,
  initialCreators,
  siteConfig,
}: FeaturedCreatorsPageProps) {
  const pageCopy = siteConfig?.pages?.featuredCreators ?? DEFAULT_SITE_CONFIG.pages.featuredCreators;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [creators, setCreators] = useState<PublicCreatorProfile[]>(initialCreators);
  const [loading, setLoading] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<PublicCreatorProfile | null>(null);
  const [bookingCreator, setBookingCreator] = useState<PublicCreatorProfile | null>(null);

  const [collabForm, setCollabForm] = useState({
    requesterName: '',
    requesterEmail: '',
    requesterOrganization: '',
    country: '',
    collaborationFormat: '',
    campaignBrief: '',
    proposedTimeline: '',
    proposedBudget: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState<ApiSubmissionSuccess | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!query.trim() && category === 'All') {
      setCreators(initialCreators);
    }
  }, [initialCreators, query, category]);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const fetchProfiles = async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (category !== 'All') params.set('category', category);
        const res = await fetch(`/api/creators/public?${params.toString()}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = await res.json();
        if (active && Array.isArray(data.profiles)) {
          setCreators(data.profiles);
        }
      } catch {
        // Ignore abort errors and keep client-filtered state as fallback
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchProfiles();
    return () => {
      active = false;
      controller.abort();
    };
  }, [query, category]);

  const hasIllustrativeSamples = creators.some((c) => c.isIllustrativeSample);
  const dynamicCategories = Array.from(
    new Set([
      ...FILTER_CATEGORIES,
      ...initialCreators.flatMap((c) => c.categories || []),
    ]),
  );

  const openBookingModal = (creator: PublicCreatorProfile) => {
    setSelectedProfile(null);
    setBookingCreator(creator);
    setSubmitSuccess(null);
    setSubmitError(null);
    setCollabForm((prev) => ({
      ...prev,
      collaborationFormat: creator.availableFormats[0] || 'Custom Collaboration',
    }));
  };

  const handleCollaborationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingCreator) return;
    setSubmitError(null);
    setSubmitSuccess(null);

    if (!collabForm.requesterName.trim() || !collabForm.requesterEmail.trim() || !collabForm.campaignBrief.trim()) {
      setSubmitError('Please enter your name, valid email address, and campaign brief.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/collaborations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          creatorId: bookingCreator.id,
          creatorName: bookingCreator.name,
          ...collabForm,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not submit collaboration request.');
      }
      setSubmitSuccess(data as ApiSubmissionSuccess);
      setCollabForm({
        requesterName: '',
        requesterEmail: '',
        requesterOrganization: '',
        country: '',
        collaborationFormat: bookingCreator.availableFormats[0] || '',
        campaignBrief: '',
        proposedTimeline: '',
        proposedBudget: '',
      });
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Network error submitting request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <section className="bg-[#000000] text-white py-14 lg:py-20 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className={pageCopy.imageUrl ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-center' : ''}>
            <div className={pageCopy.imageUrl ? 'lg:col-span-7' : 'max-w-3xl'}>
              <p className="text-xs font-bold text-[#25F4EE]">{pageCopy.eyebrow}</p>
              <h1 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
                {pageCopy.title}
              </h1>
              <p className="mt-4 text-base text-white/75 leading-relaxed">
                {pageCopy.subtitle}
              </p>
            </div>
            {pageCopy.imageUrl && (
              <div className="lg:col-span-5">
                <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-white/15">
                  <EditorialImage
                    src={pageCopy.imageUrl}
                    alt={pageCopy.title}
                    className="w-full h-full object-cover"
                    fallbackTitle={pageCopy.title}
                    fallbackSubtitle={pageCopy.eyebrow}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Explicit separation of the two models */}
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-white/15 bg-[#0E1015] p-6">
              <p className="text-xs font-semibold text-[#25F4EE]">Model 01 · Creator Network</p>
              <h2 className="mt-1.5 font-display text-xl font-bold text-white">
                Creator Network Campaigns
              </h2>
              <p className="mt-2 text-sm text-white/70 leading-relaxed">
                Creators register accounts, post promotional video links, earn transparently from
                approved live counts, and get paid on the 26th of every month.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/creator-network')}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#25F4EE] hover:underline"
              >
                <span>Open Creator Portal</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#FE2C55]/45 bg-[#120E14] p-6">
              <p className="text-xs font-semibold text-[#FE2C55]">Model 02 · Custom Collaborations</p>
              <h2 className="mt-1.5 font-display text-xl font-bold text-white">
                Featured Talent Collaborations
              </h2>
              <p className="mt-2 text-sm text-white/70 leading-relaxed">
                Individually negotiated collaborations with standout creators. VYBZ reviews every
                request manually to confirm availability, deliverables, guardian safeguarding where
                applicable, written agreement, and custom terms.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Optional Illustrative Sample Notice + Search & Filter */}
      <section className="bg-[#F7F7F8] text-[#111215] py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {hasIllustrativeSamples && (
            <div className="rounded-xl border border-amber-700/25 bg-amber-50 p-5 text-xs sm:text-sm text-amber-950 mb-8 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold">Illustrative Sample Profiles Notice</p>
                <p className="mt-1 leading-relaxed text-amber-900">
                  Profiles marked as Sample Profile below are illustrative examples demonstrating marketplace structure. Edited or added creators replace sample notices automatically.
                </p>
              </div>
            </div>
          )}

          {/* Search and Category Filter Controls */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 pb-8 border-b border-black/10">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-[#111215]/45 absolute left-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search creators or styles..."
                aria-label="Search featured creators"
                className="w-full rounded-lg border border-black/15 bg-white pl-10 pr-4 py-2.5 text-sm text-[#111215] focus:border-[#1447E6] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-black/5 rounded-lg" role="group" aria-label="Filter by creator category">
              {dynamicCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    category === cat
                      ? 'bg-white text-[#111215] shadow-sm'
                      : 'text-[#111215]/70 hover:text-[#111215]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Grid */}
          {loading ? (
            <div className="py-16 text-center text-sm text-[#111215]/60">
              Loading creator marketplace profiles...
            </div>
          ) : creators.length === 0 ? (
            <div className="py-16 text-center rounded-2xl border border-black/10 bg-white mt-8 p-8">
              <p className="font-display text-lg font-bold text-[#111215]">
                No creators match your filter
              </p>
              <p className="mt-2 text-sm text-[#111215]/70">
                Try clearing the search query or switching back to All categories.
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('All');
                }}
                className="mt-4 rounded-lg bg-[#111215] px-4 py-2 text-xs font-bold text-white"
              >
                Reset filters
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {creators.map((creator) => (
                <article
                  key={creator.id}
                  className="rounded-2xl bg-white border border-black/10 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[3/4] w-full bg-[#121418] overflow-hidden">
                      <EditorialImage
                        src={creator.imageUrl}
                        alt={`${creator.name} — ${creator.primaryRole}`}
                        className="w-full h-full object-cover"
                        fallbackTitle={creator.name}
                        fallbackSubtitle={creator.primaryRole}
                        badgeLabel={
                          creator.isIllustrativeSample
                            ? 'ILLUSTRATIVE SAMPLE'
                            : creator.isVerified
                              ? 'VERIFIED CREATOR'
                              : 'FEATURED CREATOR'
                        }
                        tone={creator.portraitTone}
                      />
                    </div>
                    <div className="p-5">
                      <p className="text-xs font-medium text-[#1447E6]">
                        {creator.isIllustrativeSample
                          ? 'Sample Profile · Illustrative Only'
                          : creator.isVerified
                            ? `${creator.categories?.[0] || 'Creator'} · Verified`
                            : creator.categories?.[0] || 'Featured Creator'}
                      </p>
                      <h3 className="mt-1.5 font-display text-xl font-bold text-[#111215] flex items-center gap-1.5">
                        <span className="truncate">{creator.name}</span>
                        {creator.isVerified && <VerifiedBadge size="md" />}
                      </h3>
                      <p className="mt-1 text-xs font-medium text-[#111215]/75">
                        {creator.primaryRole}
                      </p>
                      <p className="mt-3 text-xs text-[#111215]/65 leading-relaxed">
                        {creator.portfolioSummary}
                      </p>
                      <div className="mt-4 pt-3 border-t border-black/10 space-y-1 text-xs text-[#111215]/65">
                        <p>Country: {creator.countryLabel}</p>
                        <p>Stats: {creator.audienceStatsLabel}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-5 pt-0 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedProfile(creator)}
                      className="w-full rounded-lg border border-black/15 px-4 py-2 text-xs font-semibold text-[#111215] hover:bg-black/5 transition-colors"
                    >
                      View Profile Details
                    </button>
                    <button
                      type="button"
                      onClick={() => openBookingModal(creator)}
                      className="w-full rounded-lg bg-[#111215] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#272A30] transition-colors"
                    >
                      Request Collaboration
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Profile Detail Modal */}
      {selectedProfile && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
        >
          <div className="bg-white text-[#111215] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-black/15 shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-black/10 sticky top-0 bg-white z-10">
              <div>
                <p className="text-xs font-semibold text-[#1447E6]">
                  {selectedProfile.isIllustrativeSample
                    ? 'Illustrative Sample Profile'
                    : selectedProfile.primaryRole}
                </p>
                <h2
                  id="profile-modal-title"
                  className="font-display text-xl font-bold inline-flex items-center gap-1.5"
                >
                  <span>{selectedProfile.name}</span>
                  {selectedProfile.isVerified && <VerifiedBadge size="md" showLabel />}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                aria-label="Close profile details"
                className="w-10 h-10 rounded-lg border border-black/10 flex items-center justify-center hover:bg-black/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5 text-sm">
              {selectedProfile.isIllustrativeSample && selectedProfile.disclaimer && (
                <p className="text-xs text-amber-900 bg-amber-50 border border-amber-700/20 rounded-lg p-3.5">
                  {selectedProfile.disclaimer}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl bg-[#F6F6F3] p-4 border border-black/5">
                  <p className="text-[#111215]/55">Content Categories</p>
                  <p className="mt-1 font-semibold text-[#111215]">
                    {selectedProfile.categories.join(' · ')}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F6F6F3] p-4 border border-black/5">
                  <p className="text-[#111215]/55">Country &amp; Languages</p>
                  <p className="mt-1 font-semibold text-[#111215]">
                    {selectedProfile.countryLabel} · {selectedProfile.languagesLabel}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F6F6F3] p-4 border border-black/5">
                  <p className="text-[#111215]/55">Audience Statistics</p>
                  <p className="mt-1 font-semibold text-[#111215]">
                    {selectedProfile.audienceStatsLabel}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F6F6F3] p-4 border border-black/5">
                  <p className="text-[#111215]/55">Previous VYBZ Campaigns</p>
                  <p className="mt-1 font-semibold text-[#111215]">
                    {selectedProfile.previousCampaignsLabel}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="font-display font-bold text-base">Portfolio Overview</h3>
                <p className="mt-1.5 text-sm text-[#111215]/75 leading-relaxed">
                  {selectedProfile.portfolioSummary}
                </p>
              </div>

              <div>
                <h3 className="font-display font-bold text-base">Available Collaboration Formats</h3>
                <ul className="mt-2 space-y-1.5 text-sm text-[#111215]/80">
                  {selectedProfile.availableFormats.map((fmt) => (
                    <li key={fmt}>· {fmt}</li>
                  ))}
                </ul>
              </div>

              {selectedProfile.safeguardingNote && (
                <div className="rounded-xl border border-black/10 bg-[#F6F6F3] p-4 text-xs text-[#111215]/75">
                  <strong className="text-[#111215]">Safeguarding &amp; Booking Review:</strong>{' '}
                  {selectedProfile.safeguardingNote}
                </div>
              )}

              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedProfile(null)}
                  className="rounded-lg border border-black/15 px-4 py-2.5 text-xs font-semibold"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => openBookingModal(selectedProfile)}
                  className="rounded-lg bg-[#111215] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#272A30]"
                >
                  Request Collaboration
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Collaboration Request Modal */}
      {bookingCreator && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="collab-modal-title"
        >
          <div className="bg-white text-[#111215] rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto border border-black/15 shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-black/10 sticky top-0 bg-white z-10">
              <div>
                <p className="text-xs font-semibold text-[#1447E6]">Manual Review Request</p>
                <h2
                  id="collab-modal-title"
                  className="font-display text-lg font-bold inline-flex items-center gap-1.5"
                >
                  <span>Request Collaboration — {bookingCreator.name}</span>
                  {bookingCreator.isVerified && <VerifiedBadge size="md" />}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setBookingCreator(null)}
                aria-label="Close collaboration request"
                className="w-10 h-10 rounded-lg border border-black/10 flex items-center justify-center hover:bg-black/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-[#111215]/70 bg-[#F6F6F3] rounded-lg p-3.5 border border-black/5 leading-relaxed">
                This submits a collaboration inquiry for manual review. Bookings are never
                automatically confirmed—VYBZ verifies creator availability, guardian consent where
                applicable, deliverables, written agreement, and negotiated price first.
              </p>

              <FormStatusBanner
                success={submitSuccess}
                error={submitError}
                onReset={() => setSubmitSuccess(null)}
              />

              <form onSubmit={handleCollaborationSubmit} className="space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="requesterName" className="block text-xs font-semibold mb-1">
                      Your name *
                    </label>
                    <input
                      id="requesterName"
                      type="text"
                      required
                      value={collabForm.requesterName}
                      onChange={(e) =>
                        setCollabForm({ ...collabForm, requesterName: e.target.value })
                      }
                      className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="requesterEmail" className="block text-xs font-semibold mb-1">
                      Email address *
                    </label>
                    <input
                      id="requesterEmail"
                      type="email"
                      required
                      value={collabForm.requesterEmail}
                      onChange={(e) =>
                        setCollabForm({ ...collabForm, requesterEmail: e.target.value })
                      }
                      className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="requesterOrg" className="block text-xs font-semibold mb-1">
                      Artist / label / brand name
                    </label>
                    <input
                      id="requesterOrg"
                      type="text"
                      value={collabForm.requesterOrganization}
                      onChange={(e) =>
                        setCollabForm({ ...collabForm, requesterOrganization: e.target.value })
                      }
                      className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="collabCountry" className="block text-xs font-semibold mb-1">
                      Country
                    </label>
                    <select
                      id="collabCountry"
                      value={collabForm.country}
                      onChange={(e) => setCollabForm({ ...collabForm, country: e.target.value })}
                      className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm bg-white focus:border-[#1447E6] focus:outline-none"
                    >
                      <option value="">Select country</option>
                      {AFRICAN_COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="collabFormat" className="block text-xs font-semibold mb-1">
                    Requested collaboration format
                  </label>
                  <select
                    id="collabFormat"
                    value={collabForm.collaborationFormat}
                    onChange={(e) =>
                      setCollabForm({ ...collabForm, collaborationFormat: e.target.value })
                    }
                    className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm bg-white focus:border-[#1447E6] focus:outline-none"
                  >
                    {bookingCreator.availableFormats.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt}
                      </option>
                    ))}
                    <option value="Custom Proposal">Custom Proposal</option>
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="proposedTimeline" className="block text-xs font-semibold mb-1">
                      Proposed timeline
                    </label>
                    <input
                      id="proposedTimeline"
                      type="text"
                      placeholder="e.g. Next month / release week"
                      value={collabForm.proposedTimeline}
                      onChange={(e) =>
                        setCollabForm({ ...collabForm, proposedTimeline: e.target.value })
                      }
                      className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="proposedBudget" className="block text-xs font-semibold mb-1">
                      Proposed budget range (negotiated)
                    </label>
                    <input
                      id="proposedBudget"
                      type="text"
                      placeholder="Custom negotiated budget"
                      value={collabForm.proposedBudget}
                      onChange={(e) =>
                        setCollabForm({ ...collabForm, proposedBudget: e.target.value })
                      }
                      className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="campaignBrief" className="block text-xs font-semibold mb-1">
                    Song / campaign brief *
                  </label>
                  <textarea
                    id="campaignBrief"
                    rows={3}
                    required
                    value={collabForm.campaignBrief}
                    onChange={(e) => setCollabForm({ ...collabForm, campaignBrief: e.target.value })}
                    placeholder="Share track link, creative direction, and deliverables you want reviewed..."
                    className="w-full rounded-lg border border-black/15 px-3 py-2 text-sm focus:border-[#1447E6] focus:outline-none"
                  />
                </div>

                <div className="pt-2 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setBookingCreator(null)}
                    className="rounded-lg border border-black/15 px-4 py-2.5 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#111215] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#272A30] disabled:opacity-60"
                  >
                    {submitting ? 'Submitting...' : 'Submit Collaboration Inquiry'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
