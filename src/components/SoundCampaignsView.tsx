import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Music2,
  RefreshCw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { fetchJsonSafe } from '../lib/safeFetch';
import { SoundCampaignItem } from '../types/platform';
import { VerifiedBadge } from './VerifiedBadge';

interface SoundCampaignsViewProps {
  token?: string | null;
  role?: 'creator' | 'artist' | 'public';
  isSuspended?: boolean;
  onSubmitted?: () => void;
  onRequiresPackage?: () => void;
}

const ACCENT_GRADIENT_MAP: Record<string, string> = {
  '#3d281f': 'bg-gradient-to-b from-[#4B3126] via-[#2B1B15] to-[#110C0A]',
  '#4a1522': 'bg-gradient-to-b from-[#5E1A2A] via-[#34101A] to-[#12080C]',
  '#2e3742': 'bg-gradient-to-b from-[#434D59] via-[#2C343F] to-[#161B22]',
  '#6e4418': 'bg-gradient-to-b from-[#8A541C] via-[#4C2E10] to-[#160F08]',
  '#0e3a42': 'bg-gradient-to-b from-[#134D58] via-[#0B2D34] to-[#071418]',
  '#141519': 'bg-gradient-to-b from-[#2A2D36] via-[#191B22] to-[#0A0B0E]',
};

function getAccentGradientClass(accentColor?: string): string {
  const key = (accentColor || '').trim().toLowerCase();
  return ACCENT_GRADIENT_MAP[key] || ACCENT_GRADIENT_MAP['#141519'];
}

function formatDeadlineBadge(daysRemaining: number | null): string {
  if (daysRemaining === null) return 'Open now';
  if (daysRemaining <= 0) return 'Ending soon';
  if (daysRemaining === 1) return 'Ends in 1 day';
  return `Ends in ${daysRemaining} days`;
}

export function SoundCampaignsView({
  token,
  role = 'creator',
  isSuspended = false,
  onSubmitted,
  onRequiresPackage,
}: SoundCampaignsViewProps) {
  const [campaigns, setCampaigns] = useState<SoundCampaignItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCampaign, setSelectedCampaign] = useState<SoundCampaignItem | null>(null);
  const [mutedMap, setMutedMap] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [videoTitle, setVideoTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoNotes, setVideoNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitMsg, setSubmitMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadCampaigns = useCallback(async () => {
    setLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<{ campaigns?: SoundCampaignItem[] }>(
        '/api/sound-campaigns',
      );
      if (res.ok && Array.isArray(data.campaigns)) {
        setCampaigns(data.campaigns);
      }
    } catch {
      // Transient fetch issue
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCampaigns();
  }, [loadCampaigns]);

  const handleCopySoundLink = async (campaign: SoundCampaignItem) => {
    try {
      await navigator.clipboard.writeText(campaign.soundUrl);
      setCopiedId(campaign.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === campaign.id ? null : prev)), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const openDetailModal = (campaign: SoundCampaignItem) => {
    setSelectedCampaign(campaign);
    setVideoTitle(`${campaign.soundTitle} — TikTok Video`);
    setVideoUrl('');
    setVideoNotes('');
    setSubmitMsg(null);
  };

  const handlePasteVideoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCampaign || !token) return;
    setSubmitMsg(null);
    const trimmedUrl = videoUrl.trim();
    if (!/^https?:\/\/\S+/i.test(trimmedUrl)) {
      setSubmitMsg({
        type: 'err',
        text: 'Please paste a valid TikTok video link starting with https://',
      });
      return;
    }

    setSubmitting(true);
    try {
      const { res, data } = await fetchJsonSafe<{
        error?: string;
        message?: string;
        requiresPackage?: boolean;
      }>('/api/creators/me/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: videoTitle.trim() || `${selectedCampaign.soundTitle} — TikTok Video`,
          platform: 'TikTok',
          contentUrl: trimmedUrl,
          songOrCampaign: `${selectedCampaign.artistStageName} — ${selectedCampaign.soundTitle}`,
          campaignId: selectedCampaign.id,
          soundTitle: selectedCampaign.soundTitle,
          notes: videoNotes.trim(),
        }),
      });

      if (res.status === 402 || data.requiresPackage) {
        setSelectedCampaign(null);
        onRequiresPackage?.();
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || 'Could not submit your TikTok video link.');
      }

      setSubmitMsg({
        type: 'ok',
        text:
          data.message ||
          'TikTok video submitted! VYBZ Admin will inspect video quality and update your approval status.',
      });
      setVideoUrl('');
      setVideoNotes('');
      onSubmitted?.();
      loadCampaigns();
    } catch (err) {
      setSubmitMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit video right now.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header matching TikTok "Work with Artists" */}
      <div className="flex items-center justify-between gap-3 px-1">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F1115] dark:text-white flex items-center gap-2">
            <Music2 className="w-5 h-5 text-[#FE2C55] dark:text-[#25F4EE]" aria-hidden="true" />
            <span>Work with Artists</span>
          </h2>
          <p className="mt-0.5 text-xs text-black/60 dark:text-white/60">
            Pick an artist sound, create your TikTok video, then paste your link for Admin quality review &amp; rewards.
          </p>
        </div>

        <button
          type="button"
          onClick={loadCampaigns}
          title="Refresh sound campaigns"
          aria-label="Refresh sound campaigns"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F1F1F2] dark:bg-[#1A1C23] text-[#0F1115] dark:text-white hover:bg-black/10 dark:hover:bg-white/15 shrink-0 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((idx) => (
            <div
              key={idx}
              className="h-[420px] rounded-[28px] bg-[#161922] animate-pulse border border-white/10"
            />
          ))}
        </div>
      ) : campaigns.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#0B0C10] py-14 px-6 text-center space-y-3">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FE2C55]/10 dark:bg-[#25F4EE]/10 flex items-center justify-center">
            <Music2 className="w-7 h-7 text-[#FE2C55] dark:text-[#25F4EE]" aria-hidden="true" />
          </div>
          <p className="font-display text-lg font-extrabold text-[#0F1115] dark:text-white">
            No active sound campaigns yet
          </p>
          <p className="text-xs text-black/60 dark:text-white/60 max-w-md mx-auto leading-relaxed">
            New artist sound challenges appear here as soon as VYBZ Admin approves them. Check back soon or submit your latest TikTok content using the <strong>+</strong> button.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {campaigns.map((campaign) => {
            const gradientClass = getAccentGradientClass(campaign.accentColor);
            const isMuted = mutedMap[campaign.id] !== false;
            const hasMultiSounds = campaign.soundsCount > 1;

            return (
              <article
                key={campaign.id}
                className={`relative overflow-hidden rounded-[28px] ${gradientClass} text-white p-5 sm:p-6 flex flex-col justify-between min-h-[410px] border border-white/10 shadow-xl`}
              >
                {/* Top Row: Sounds Count Badge + Audio Toggle */}
                <div className="flex items-center justify-between gap-2 z-10">
                  <div>
                    {hasMultiSounds && (
                      <span className="inline-flex items-center rounded-md bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0F1115] shadow-sm">
                        {campaign.soundsCount} sounds
                      </span>
                    )}
                    {!hasMultiSounds && campaign.isFeatured && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-black/35 backdrop-blur-sm px-2.5 py-1 text-[11px] font-bold text-[#25F4EE]">
                        <Sparkles className="w-3 h-3" aria-hidden="true" />
                        <span>Featured</span>
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setMutedMap((prev) => ({
                        ...prev,
                        [campaign.id]: !isMuted,
                      }))
                    }
                    aria-label={isMuted ? 'Unmute sound indicator' : 'Mute sound indicator'}
                    className="w-8 h-8 rounded-full bg-black/35 hover:bg-black/50 backdrop-blur-sm flex items-center justify-center text-white transition-colors"
                  >
                    {isMuted ? (
                      <VolumeX className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-[#25F4EE]" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Centered Square Cover Artwork (with stacked rear cards for multi-sound packs) */}
                <div className="relative flex items-center justify-center my-6">
                  {hasMultiSounds && (
                    <>
                      <div
                        aria-hidden="true"
                        className="absolute w-44 h-44 sm:w-48 sm:h-48 rounded-2xl bg-white/15 border border-white/20 -rotate-6 -translate-x-2"
                      />
                      <div
                        aria-hidden="true"
                        className="absolute w-44 h-44 sm:w-48 sm:h-48 rounded-2xl bg-white/10 border border-white/15 rotate-6 translate-x-2"
                      />
                    </>
                  )}
                  <div className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-2xl overflow-hidden bg-black/35 shadow-2xl border border-white/15">
                    {campaign.coverImageUrl ? (
                      <img
                        src={campaign.coverImageUrl}
                        alt={campaign.soundTitle}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-white/5 text-white/60">
                        <Music2 className="w-10 h-10" aria-hidden="true" />
                        <span className="text-[11px] font-bold px-3 text-center line-clamp-1">
                          {campaign.soundTitle}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Details matching attached video */}
                <div className="space-y-3 z-10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-md bg-black/45 backdrop-blur-sm px-2.5 py-1 text-[11px] font-bold text-white">
                      {formatDeadlineBadge(campaign.daysRemaining)}
                    </span>
                    <span className="text-[11px] font-semibold text-white/75 tabular-nums">
                      {campaign.submissionsCount} submitted
                    </span>
                  </div>

                  <div>
                    <p className="text-sm font-semibold text-white/90">
                      Up to{' '}
                      <span className="font-display text-3xl sm:text-4xl font-extrabold text-white tabular-nums tracking-tight ml-0.5">
                        ${campaign.prizePoolUsd.toLocaleString()}
                      </span>
                    </p>
                    <h3 className="mt-1.5 text-sm sm:text-base font-bold text-white line-clamp-1">
                      {campaign.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-white/75 flex items-center gap-1.5 truncate">
                      <Music2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{campaign.soundTitle}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => openDetailModal(campaign)}
                    className="w-full rounded-full bg-white/20 hover:bg-white/30 backdrop-blur-md py-3 text-xs sm:text-sm font-extrabold text-white transition-colors"
                  >
                    View details
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Campaign Detail & Paste TikTok Link Modal */}
      {selectedCampaign && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
        >
          <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl border border-white/15 bg-[#0B0C10] text-white shadow-2xl">
            {/* Top artwork header */}
            <div
              className={`${getAccentGradientClass(selectedCampaign.accentColor)} p-5 sm:p-6 relative`}
            >
              <button
                type="button"
                onClick={() => setSelectedCampaign(null)}
                aria-label="Close campaign details"
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/45 hover:bg-black/65 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-4 pr-10">
                <div className="w-20 h-20 rounded-2xl overflow-hidden bg-black/35 border border-white/15 shrink-0">
                  {selectedCampaign.coverImageUrl ? (
                    <img
                      src={selectedCampaign.coverImageUrl}
                      alt={selectedCampaign.soundTitle}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/60">
                      <Music2 className="w-7 h-7" aria-hidden="true" />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-black/45 px-2 py-0.5 text-[10px] font-bold">
                      {formatDeadlineBadge(selectedCampaign.daysRemaining)}
                    </span>
                    <span className="text-xs font-semibold text-white/85 inline-flex items-center gap-1">
                      <span>{selectedCampaign.artistStageName}</span>
                    </span>
                  </div>
                  <h3 className="mt-1 font-display text-lg sm:text-xl font-extrabold leading-tight">
                    {selectedCampaign.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-white/80 flex items-center gap-1 truncate">
                    <Music2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{selectedCampaign.soundTitle}</span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-white/15">
                <div>
                  <p className="text-[11px] text-white/70">Reward Pool</p>
                  <p className="font-display text-2xl font-extrabold tabular-nums">
                    Up to ${selectedCampaign.prizePoolUsd.toLocaleString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopySoundLink(selectedCampaign)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 px-3.5 py-2 text-xs font-bold transition-colors"
                  >
                    {copiedId === selectedCampaign.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy Sound</span>
                      </>
                    )}
                  </button>

                  <a
                    href={selectedCampaign.soundUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-white text-black hover:bg-white/90 px-4 py-2 text-xs font-extrabold transition-colors"
                  >
                    <span>Open Sound on TikTok</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>

            {/* Body: Brief + Paste TikTok Link Form */}
            <div className="p-5 sm:p-6 space-y-5">
              {selectedCampaign.requirements && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-[#25F4EE]">Campaign Brief &amp; Rules</p>
                  <p className="text-xs sm:text-sm text-white/80 leading-relaxed whitespace-pre-line">
                    {selectedCampaign.requirements}
                  </p>
                </div>
              )}

              {selectedCampaign.inspirationNotes && (
                <div className="rounded-2xl border border-white/10 bg-[#141720] p-4 space-y-1">
                  <p className="text-xs font-bold text-amber-300">Creative Inspiration</p>
                  <p className="text-xs text-white/75 leading-relaxed whitespace-pre-line">
                    {selectedCampaign.inspirationNotes}
                  </p>
                </div>
              )}

              {role === 'creator' && token && (
                <form
                  onSubmit={handlePasteVideoSubmit}
                  className="rounded-2xl border border-[#25F4EE]/35 bg-[#10161B] p-4 sm:p-5 space-y-3.5"
                >
                  <div>
                    <h4 className="font-display text-sm sm:text-base font-extrabold text-white">
                      Paste Your TikTok Video Link
                    </h4>
                    <p className="text-[11px] text-white/65 mt-0.5">
                      After posting your video on TikTok using <strong>{selectedCampaign.soundTitle}</strong>, copy the TikTok link and paste it below for Admin quality review.
                    </p>
                  </div>

                  {submitMsg && (
                    <div
                      role="status"
                      className={`rounded-xl px-3.5 py-2.5 text-xs border ${
                        submitMsg.type === 'ok'
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                          : 'bg-[#FE2C55]/15 border-[#FE2C55]/45 text-[#FE2C55]'
                      }`}
                    >
                      {submitMsg.text}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="campaignVideoUrl"
                      className="block text-[11px] font-semibold text-white/75 mb-1"
                    >
                      TikTok Video Link *
                    </label>
                    <input
                      id="campaignVideoUrl"
                      type="url"
                      required
                      value={videoUrl}
                      onChange={(e) => setVideoUrl(e.target.value)}
                      placeholder="https://www.tiktok.com/@yourhandle/video/..."
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-white/35 focus:border-[#25F4EE] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="campaignVideoTitle"
                      className="block text-[11px] font-semibold text-white/75 mb-1"
                    >
                      Video Title
                    </label>
                    <input
                      id="campaignVideoTitle"
                      type="text"
                      value={videoTitle}
                      onChange={(e) => setVideoTitle(e.target.value)}
                      placeholder="Short title for your video"
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#25F4EE] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="campaignVideoNotes"
                      className="block text-[11px] font-semibold text-white/75 mb-1"
                    >
                      Notes for Admin Reviewer (optional)
                    </label>
                    <textarea
                      id="campaignVideoNotes"
                      rows={2}
                      value={videoNotes}
                      onChange={(e) => setVideoNotes(e.target.value)}
                      placeholder="Hook timestamp, video style, or anything Admin should check..."
                      className="w-full rounded-xl border border-white/15 bg-black/50 px-3.5 py-2 text-xs text-white placeholder:text-white/35 focus:border-[#25F4EE] focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || isSuspended}
                    className="w-full rounded-xl bg-[#25F4EE] hover:bg-[#52F7F2] text-black py-3 text-xs sm:text-sm font-extrabold disabled:opacity-50 transition-colors"
                  >
                    {submitting ? 'Submitting Video...' : 'Submit TikTok Video for Review'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
