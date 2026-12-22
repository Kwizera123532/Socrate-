import React, { useCallback, useEffect, useState } from 'react';
import { Award, Medal, RefreshCw, Shield, Trophy } from 'lucide-react';
import { fetchJsonSafe } from '../lib/safeFetch';
import { Top20LeaderboardEntry } from '../types/platform';
import { VerifiedBadge } from './VerifiedBadge';

function formatCompactViews(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(val);
}

export function Top20Leaderboard() {
  const [entries, setEntries] = useState<Top20LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<{ leaderboard?: Top20LeaderboardEntry[] }>(
        '/api/leaderboard/top-creators',
      );
      if (res.ok && Array.isArray(data.leaderboard)) {
        setEntries(data.leaderboard);
      }
    } catch {
      // Transient fetch issue
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const topThree = entries.slice(0, 3);
  const rest = entries.slice(3);

  const getPodiumStyle = (rank: number) => {
    if (rank === 1) {
      return {
        border: 'border-amber-400/60 bg-gradient-to-b from-amber-500/20 via-[#15120A] to-[#0B0C10]',
        badge: 'bg-amber-400 text-black',
        icon: Trophy,
        accent: 'text-amber-300',
      };
    }
    if (rank === 2) {
      return {
        border: 'border-slate-300/45 bg-gradient-to-b from-slate-300/15 via-[#13151B] to-[#0B0C10]',
        badge: 'bg-slate-200 text-black',
        icon: Medal,
        accent: 'text-slate-200',
      };
    }
    return {
      border: 'border-orange-500/45 bg-gradient-to-b from-orange-500/15 via-[#17110C] to-[#0B0C10]',
      badge: 'bg-orange-400 text-black',
      icon: Award,
      accent: 'text-orange-300',
    };
  };

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3 px-1">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F1115] dark:text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" aria-hidden="true" />
            <span>Top 20 Creators Leaderboard</span>
          </h2>
          <p className="mt-0.5 text-xs text-black/60 dark:text-white/60 flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5 text-[#25F4EE] shrink-0" aria-hidden="true" />
            <span>Ranked by sound campaign payouts &amp; approved views. Private contact details stay hidden.</span>
          </p>
        </div>

        <button
          type="button"
          onClick={loadLeaderboard}
          aria-label="Refresh leaderboard"
          title="Refresh leaderboard"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-[#F1F1F2] dark:bg-[#1A1C23] text-[#0F1115] dark:text-white hover:bg-black/10 dark:hover:bg-white/15 shrink-0 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {loading ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-3xl bg-[#161922] animate-pulse border border-white/10" />
            ))}
          </div>
          <div className="h-48 rounded-3xl bg-[#161922] animate-pulse border border-white/10" />
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-black/15 dark:border-white/15 bg-[#F7F7F8] dark:bg-[#0B0C10] py-14 px-6 text-center space-y-2.5">
          <Trophy className="w-8 h-8 mx-auto text-amber-500/80" aria-hidden="true" />
          <p className="font-display text-lg font-extrabold text-[#0F1115] dark:text-white">
            Leaderboard is warming up
          </p>
          <p className="text-xs text-black/60 dark:text-white/60 max-w-md mx-auto">
            As creators submit approved TikTok sound videos and earn payouts, the Top 20 earners automatically rank here.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Top 3 Podium Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {topThree.map((entry) => {
              const style = getPodiumStyle(entry.rank);
              const Icon = style.icon;
              return (
                <div
                  key={`${entry.rank}-${entry.handle}`}
                  className={`rounded-3xl border ${style.border} text-white p-5 flex flex-col items-center text-center shadow-lg`}
                >
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${style.badge}`}
                  >
                    <Icon className="w-3 h-3" aria-hidden="true" />
                    <span>#{entry.rank}</span>
                  </span>

                  <div className="mt-3 w-16 h-16 rounded-full overflow-hidden border-2 border-white/25 bg-white/10 flex items-center justify-center font-display text-lg font-extrabold text-[#25F4EE]">
                    {entry.photoUrl ? (
                      <img
                        src={entry.photoUrl}
                        alt={entry.displayName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (entry.displayName || 'VY').slice(0, 2).toUpperCase()
                    )}
                  </div>

                  <p className="mt-2.5 font-display text-base font-extrabold inline-flex items-center gap-1 max-w-full">
                    <span className="truncate">{entry.displayName}</span>
                    {entry.isVerified && <VerifiedBadge size="sm" />}
                  </p>
                  <p className="text-[11px] font-mono text-white/60 truncate max-w-full">
                    {entry.handle.startsWith('@') ? entry.handle : `@${entry.handle}`}
                    {entry.country ? ` · ${entry.country}` : ''}
                  </p>

                  <p className={`mt-3 font-mono text-2xl font-extrabold tabular-nums ${style.accent}`}>
                    ${entry.totalEarningsUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                  <p className="text-[11px] text-white/65 tabular-nums mt-0.5">
                    {formatCompactViews(entry.totalViews)} views · {entry.approvedVideosCount} approved
                  </p>
                </div>
              );
            })}
          </div>

          {/* Ranks #4 - #20 */}
          {rest.length > 0 && (
            <div className="rounded-3xl border border-black/10 dark:border-white/15 bg-white dark:bg-[#0B0C10] overflow-hidden shadow-sm dark:shadow-none">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-black/10 dark:border-white/10 bg-[#F7F7F8] dark:bg-[#12141C] text-black/55 dark:text-white/55 font-bold uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="px-4 py-3 w-14">Rank</th>
                      <th className="px-4 py-3">Creator</th>
                      <th className="px-4 py-3 hidden sm:table-cell">Country</th>
                      <th className="px-4 py-3 text-right hidden md:table-cell">Approved</th>
                      <th className="px-4 py-3 text-right">Views</th>
                      <th className="px-4 py-3 text-right">Earned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5 dark:divide-white/10">
                    {rest.map((entry) => (
                      <tr
                        key={`${entry.rank}-${entry.handle}`}
                        className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="px-4 py-3 font-mono font-extrabold text-black/70 dark:text-white/75 tabular-nums">
                          #{entry.rank}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-full overflow-hidden bg-[#F1F1F2] dark:bg-[#1A1C23] border border-black/10 dark:border-white/15 flex items-center justify-center font-display text-xs font-extrabold text-[#0F1115] dark:text-[#25F4EE] shrink-0">
                              {entry.photoUrl ? (
                                <img
                                  src={entry.photoUrl}
                                  alt={entry.displayName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                (entry.displayName || 'VY').slice(0, 2).toUpperCase()
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-[#0F1115] dark:text-white inline-flex items-center gap-1 truncate max-w-[160px] sm:max-w-[220px]">
                                <span className="truncate">{entry.displayName}</span>
                                {entry.isVerified && <VerifiedBadge size="sm" />}
                              </p>
                              <p className="text-[11px] font-mono text-black/55 dark:text-white/55 truncate">
                                {entry.handle.startsWith('@') ? entry.handle : `@${entry.handle}`}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell text-black/65 dark:text-white/65">
                          {entry.country || 'Africa'}
                        </td>
                        <td className="px-4 py-3 text-right hidden md:table-cell tabular-nums text-black/70 dark:text-white/75">
                          {entry.approvedVideosCount}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-black/75 dark:text-white/80">
                          {formatCompactViews(entry.totalViews)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-extrabold tabular-nums text-emerald-700 dark:text-[#25F4EE]">
                          ${entry.totalEarningsUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
