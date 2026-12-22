import React, { useCallback, useEffect, useState } from 'react';
import { Award, ExternalLink, Music2, RefreshCw, Sparkles } from 'lucide-react';
import { fetchJsonSafe } from '../lib/safeFetch';
import { WinnerPostItem } from '../types/platform';
import { VerifiedBadge } from './VerifiedBadge';

function formatCompactViews(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(val);
}

export function WinnersFeedView() {
  const [winners, setWinners] = useState<WinnerPostItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadWinners = useCallback(async () => {
    setLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<{ winners?: WinnerPostItem[] }>('/api/winners');
      if (res.ok && Array.isArray(data.winners)) {
        setWinners(data.winners);
      }
    } catch {
      // Transient fetch issue
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWinners();
  }, [loadWinners]);

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 px-1">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F1115] dark:text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-[#25F4EE]" aria-hidden="true" />
            <span>Paid Sound Winners</span>
          </h2>
          <p className="mt-0.5 text-xs text-black/60 dark:text-white/60">
            Creators rewarded for top-quality TikTok videos using official VYBZ artist sounds.
          </p>
        </div>

        <button
          type="button"
          onClick={loadWinners}
          aria-label="Refresh winners"
          title="Refresh winners"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F1F1F2] dark:bg-[#1A1C23] text-[#0F1115] dark:text-white hover:bg-black/10 dark:hover:bg-white/15 shrink-0 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2].map((idx) => (
            <div
              key={idx}
              className="h-52 rounded-3xl bg-[#161922] animate-pulse border border-white/10"
            />
          ))}
        </div>
      ) : winners.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#0B0C10] py-14 px-6 text-center space-y-2.5">
          <Sparkles className="w-8 h-8 mx-auto text-[#25F4EE]" aria-hidden="true" />
          <p className="font-display text-lg font-extrabold text-[#0F1115] dark:text-white">
            Winners showcase coming soon
          </p>
          <p className="text-xs text-black/60 dark:text-white/60 max-w-md mx-auto">
            Once VYBZ Admin approves and pays out top sound campaign submissions, official winner cards appear here automatically.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {winners.map((winner) => (
            <article
              key={winner.id}
              className="rounded-3xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#0B0C10] p-5 flex flex-col justify-between gap-4 shadow-sm dark:shadow-none"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-full overflow-hidden border border-black/10 dark:border-white/20 bg-[#F1F1F2] dark:bg-[#1A1C23] flex items-center justify-center font-display text-sm font-extrabold text-[#0F1115] dark:text-[#25F4EE] shrink-0">
                    {winner.photoUrl ? (
                      <img
                        src={winner.photoUrl}
                        alt={winner.creatorName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (winner.creatorName || 'VY').slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-extrabold text-[#0F1115] dark:text-white inline-flex items-center gap-1 max-w-full">
                      <span className="truncate">{winner.creatorName}</span>
                      {winner.isVerified && <VerifiedBadge size="sm" />}
                    </h3>
                    <p className="text-[11px] font-mono text-black/55 dark:text-white/55 truncate">
                      {winner.handle.startsWith('@') ? winner.handle : `@${winner.handle}`}
                      {winner.country ? ` · ${winner.country}` : ''}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-[#25F4EE]">
                    Won
                  </p>
                  <p className="font-mono text-xl font-extrabold tabular-nums text-emerald-700 dark:text-[#25F4EE]">
                    ${winner.amountWonUsd.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border border-black/5 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#12141C] p-3.5 space-y-1">
                <p className="text-xs font-bold text-[#0F1115] dark:text-white line-clamp-1">
                  {winner.campaignTitle}
                </p>
                <p className="text-[11px] text-black/65 dark:text-white/65 flex items-center gap-1.5">
                  <Music2 className="w-3.5 h-3.5 text-[#FE2C55] dark:text-[#25F4EE] shrink-0" aria-hidden="true" />
                  <span className="truncate">{winner.soundTitle}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums shrink-0">
                    {formatCompactViews(winner.viewsCount)} views
                  </span>
                </p>
              </div>

              {winner.quote && (
                <p className="text-xs text-black/75 dark:text-white/75 italic leading-relaxed">
                  &ldquo;{winner.quote}&rdquo;
                </p>
              )}

              <div className="flex items-center justify-between gap-2 pt-1 text-[11px]">
                <span className="font-mono text-black/50 dark:text-white/50">
                  {winner.awardedAt
                    ? new Date(winner.awardedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : 'Verified Payout'}
                </span>

                {winner.videoUrl && (
                  <a
                    href={winner.videoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-[#FE2C55] dark:text-[#25F4EE] hover:underline"
                  >
                    <span>Watch TikTok</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
