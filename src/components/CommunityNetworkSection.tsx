import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Gift,
  Landmark,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  AffiliationDashboardData,
  CommunityUserDetail,
  CommunityUserSummary,
  DirectMessageRecord,
  DirectMessageThreadSummary,
  WithdrawalMethod,
} from '../types/platform';

interface TikTokProfileHeaderProps {
  role: 'creator' | 'artist';
  displayName: string;
  fullName: string;
  handle: string;
  referenceId: string;
  bio: string;
  country: string;
  photoUrl?: string;
  referralCode?: string;
  followingCount: number;
  followersCount: number;
  totalViews: number;
  syncing?: boolean;
  onSync: () => void;
  onSignOut: () => void;
  onToggleEdit: () => void;
  editing: boolean;
  onUploadPhoto: (dataUrl: string) => Promise<void>;
}

export function TikTokProfileHeader({
  role,
  displayName,
  fullName,
  handle,
  referenceId,
  bio,
  country,
  photoUrl,
  referralCode,
  followingCount,
  followersCount,
  totalViews,
  syncing,
  onSync,
  onSignOut,
  onToggleEdit,
  editing,
  onUploadPhoto,
}: TikTokProfileHeaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const normalizedHandle = handle.startsWith('@') ? handle : `@${handle}`;
  const inviteUrl =
    typeof window !== 'undefined' && referralCode
      ? `${window.location.origin}/?ref=${encodeURIComponent(referralCode)}`
      : '';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Photo must be JPEG, PNG, or WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError('Profile photo must be 2 MB or smaller.');
      return;
    }
    setPhotoError(null);
    setUploadingPhoto(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        if (typeof reader.result === 'string') {
          await onUploadPhoto(reader.result);
        }
      } catch (err) {
        setPhotoError(err instanceof Error ? err.message : 'Unable to save photo.');
      } finally {
        setUploadingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="rounded-3xl border border-white/15 bg-gradient-to-b from-[#0E1017] to-[#08090D] p-6 sm:p-8">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6">
          {/* Circular TikTok-style Official Profile Photo */}
          <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={displayName}
                className="w-full h-full rounded-full object-cover border-2 border-[#25F4EE] shadow-[0_0_24px_rgba(37,244,238,0.22)]"
              />
            ) : (
              <div className="w-full h-full rounded-full bg-[#161922] border-2 border-[#25F4EE]/60 flex items-center justify-center font-display text-3xl font-extrabold text-[#25F4EE]">
                {(displayName || 'VY').slice(0, 2).toUpperCase()}
              </div>
            )}
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Upload official profile photo"
              title="Upload official profile photo"
              className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#25F4EE] text-black flex items-center justify-center border-2 border-[#08090D] hover:bg-[#52F7F2] disabled:opacity-60 transition-colors"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="sr-only"
            />
          </div>

          {/* Identity & Bio */}
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-[#25F4EE]">
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                {role === 'creator' ? 'Verified Creator' : 'Verified Artist'}
              </span>
              <span className="text-white/35" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-white/60">{referenceId}</span>
              {country && (
                <>
                  <span className="text-white/35" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-white/65">{country}</span>
                </>
              )}
            </div>

            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white truncate">
                {displayName}
              </h1>
              <p className="text-sm font-mono text-[#25F4EE]">{normalizedHandle}</p>
              {fullName && fullName !== displayName && (
                <p className="text-xs text-white/55 mt-0.5">{fullName}</p>
              )}
            </div>

            {bio ? (
              <p className="text-sm text-white/80 max-w-2xl leading-relaxed">{bio}</p>
            ) : (
              <p className="text-xs text-white/45 italic">
                Add a short bio and profile photo via Edit Profile so creators &amp; artists recognize you.
              </p>
            )}

            {/* TikTok 3-column engagement metrics */}
            <div className="pt-2 flex flex-wrap items-center gap-6 sm:gap-8">
              <div>
                <span className="font-display text-lg font-extrabold tabular-nums text-white">
                  {followingCount.toLocaleString()}
                </span>
                <span className="ml-1.5 text-xs text-white/55">Following</span>
              </div>
              <div>
                <span className="font-display text-lg font-extrabold tabular-nums text-white">
                  {followersCount.toLocaleString()}
                </span>
                <span className="ml-1.5 text-xs text-white/55">Followers</span>
              </div>
              <div>
                <span className="font-display text-lg font-extrabold tabular-nums text-[#25F4EE]">
                  {totalViews.toLocaleString()}
                </span>
                <span className="ml-1.5 text-xs text-white/55">Views</span>
              </div>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {inviteUrl && (
            <button
              type="button"
              onClick={handleCopyInvite}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#25F4EE]/40 bg-[#25F4EE]/10 px-3.5 py-2 text-xs font-bold text-[#25F4EE] hover:bg-[#25F4EE]/20 transition-colors"
            >
              {copiedInvite ? (
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copiedInvite ? 'Invite Copied' : 'Invite Link'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleEdit}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors ${
              editing
                ? 'border-[#25F4EE] bg-[#25F4EE] text-black'
                : 'border-white/20 text-white hover:bg-white/10'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{editing ? 'Close Editor' : 'Edit Profile'}</span>
          </button>
          <button
            type="button"
            onClick={onSync}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-white/85 hover:bg-white/10 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Sync</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#FE2C55]/45 px-3.5 py-2 text-xs font-semibold text-[#FE2C55] hover:bg-[#FE2C55]/10 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {uploadingPhoto && (
        <p className="mt-3 text-xs text-[#25F4EE]">Saving official profile photo permanently...</p>
      )}
      {photoError && <p className="mt-3 text-xs text-[#FE2C55]">{photoError}</p>}
    </div>
  );
}

interface CommunityDiscoveryProps {
  token: string;
  currentUserId: string;
  onStartChatWithPeer: (peer: CommunityUserSummary) => void;
  onFollowStatsChanged?: () => void;
}

export function CommunityDiscoveryPanel({
  token,
  currentUserId,
  onStartChatWithPeer,
  onFollowStatsChanged,
}: CommunityDiscoveryProps) {
  const [users, setUsers] = useState<CommunityUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'creator' | 'artist'>('all');
  const [selectedDetail, setSelectedDetail] = useState<CommunityUserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    try {
      const q = search.trim() ? `?q=${encodeURIComponent(search.trim())}` : '';
      const res = await fetch(`/api/community/users${q}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.users)) {
        setUsers(data.users);
      }
    } finally {
      setLoading(false);
    }
  }, [token, search]);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const handleOpenProfile = async (userId: string) => {
    setDetailLoading(true);
    try {
      const res = await fetch(`/api/community/users/${encodeURIComponent(userId)}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as CommunityUserDetail;
      setSelectedDetail(data);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleFollow = async (targetUser: CommunityUserSummary) => {
    setTogglingId(targetUser.id);
    try {
      const res = await fetch(`/api/community/follow/${encodeURIComponent(targetUser.id)}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const nextFollowing = Boolean(data.following);
      const followersDelta = nextFollowing === targetUser.isFollowing ? 0 : nextFollowing ? 1 : -1;

      setUsers((prev) =>
        prev.map((u) =>
          u.id === targetUser.id
            ? {
                ...u,
                isFollowing: nextFollowing,
                followersCount: Math.max(0, u.followersCount + followersDelta),
              }
            : u,
        ),
      );
      setSelectedDetail((prev) =>
        prev && prev.user.id === targetUser.id
          ? {
              ...prev,
              user: {
                ...prev.user,
                isFollowing: nextFollowing,
                followersCount: Math.max(0, prev.user.followersCount + followersDelta),
              },
            }
          : prev,
      );
      onFollowStatsChanged?.();
    } finally {
      setTogglingId(null);
    }
  };

  const visibleUsers = users.filter((u) => {
    if (u.id === currentUserId) return false;
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#25F4EE]">
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>VYBZ Community Network</span>
            </div>
            <h2 className="mt-1 font-display text-xl font-bold text-white">
              Discover Creators &amp; Artists · Follow &amp; Collaborate
            </h2>
            <p className="text-xs text-white/60 mt-0.5">
              Tap any profile to see their TikTok-style portfolio, approved links, follow them, or start a direct chat.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'creator', 'artist'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  roleFilter === r
                    ? 'bg-[#25F4EE] text-black'
                    : 'bg-[#12141A] text-white/75 border border-white/15 hover:text-white'
                }`}
              >
                {r === 'all' ? 'All Members' : r === 'creator' ? 'Creators' : 'Artists'}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by stage name, @handle, country, or bio..."
            className="w-full rounded-xl border border-white/15 bg-[#12141A] pl-10 pr-4 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
          />
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-white/55">Loading community profiles...</p>
        ) : visibleUsers.length === 0 ? (
          <p className="py-10 text-center text-sm text-white/55">
            No other member accounts match your filter yet. Invite friends using your Referral Link!
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleUsers.map((member) => (
              <div
                key={member.id}
                className="rounded-2xl border border-white/10 bg-[#12141A] p-5 flex flex-col justify-between gap-4 hover:border-[#25F4EE]/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => handleOpenProfile(member.id)}
                  className="text-left space-y-3 group"
                >
                  <div className="flex items-center gap-3.5">
                    {member.photoUrl ? (
                      <img
                        src={member.photoUrl}
                        alt={member.displayName}
                        className="w-14 h-14 rounded-full object-cover border border-[#25F4EE]/50 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-[#1C202B] border border-white/15 flex items-center justify-center font-display text-lg font-extrabold text-[#25F4EE] shrink-0">
                        {member.displayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="font-display text-base font-bold text-white truncate group-hover:text-[#25F4EE] transition-colors">
                        {member.displayName}
                      </p>
                      <p className="text-xs font-mono text-[#25F4EE] truncate">
                        {member.handle.startsWith('@') ? member.handle : `@${member.handle}`}
                      </p>
                      <p className="text-[11px] text-white/55 mt-0.5">
                        {member.role === 'creator' ? 'Creator' : 'Artist'}
                        {member.country ? ` · ${member.country}` : ''}
                      </p>
                    </div>
                  </div>

                  {member.bio && (
                    <p className="text-xs text-white/75 line-clamp-2 leading-relaxed">{member.bio}</p>
                  )}

                  <div className="flex items-center gap-4 text-[11px] text-white/60 pt-1 tabular-nums">
                    <span>
                      <strong className="text-white">{member.followersCount}</strong> Followers
                    </span>
                    <span>
                      <strong className="text-white">{member.followingCount}</strong> Following
                    </span>
                    <span>
                      <strong className="text-[#25F4EE]">{member.totalViews.toLocaleString()}</strong> Views
                    </span>
                  </div>
                </button>

                <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    disabled={togglingId === member.id}
                    onClick={() => handleToggleFollow(member)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold transition-colors ${
                      member.isFollowing
                        ? 'border border-white/20 bg-white/5 text-white hover:bg-white/10'
                        : 'bg-[#FE2C55] text-white hover:bg-[#ff4066]'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{member.isFollowing ? 'Following' : 'Follow'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartChatWithPeer(member)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#25F4EE]/40 bg-[#25F4EE]/10 px-3 py-2 text-xs font-bold text-[#25F4EE] hover:bg-[#25F4EE]/20 transition-colors"
                  >
                    <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Message</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* TikTok-Style Public Profile Modal */}
      {(selectedDetail || detailLoading) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl border border-white/15 bg-[#0B0C10] p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#25F4EE]">Member Profile</span>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Close profile preview"
                className="rounded-lg border border-white/15 p-1.5 text-white/70 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading && !selectedDetail ? (
              <p className="py-10 text-center text-sm text-white/60">Loading profile...</p>
            ) : (
              selectedDetail && (
                <>
                  <div className="flex flex-col items-center text-center space-y-3">
                    {selectedDetail.user.photoUrl ? (
                      <img
                        src={selectedDetail.user.photoUrl}
                        alt={selectedDetail.user.displayName}
                        className="w-24 h-24 rounded-full object-cover border-2 border-[#25F4EE]"
                      />
                    ) : (
                      <div className="w-24 h-24 rounded-full bg-[#161922] border-2 border-[#25F4EE]/50 flex items-center justify-center font-display text-3xl font-extrabold text-[#25F4EE]">
                        {selectedDetail.user.displayName.slice(0, 2).toUpperCase()}
                      </div>
                    )}

                    <div>
                      <h3 className="font-display text-2xl font-extrabold text-white">
                        {selectedDetail.user.displayName}
                      </h3>
                      <p className="text-xs font-mono text-[#25F4EE]">
                        {selectedDetail.user.handle.startsWith('@')
                          ? selectedDetail.user.handle
                          : `@${selectedDetail.user.handle}`}
                      </p>
                      <p className="text-xs text-white/55 mt-1">
                        {selectedDetail.user.role === 'creator' ? 'Creator' : 'Artist'}
                        {selectedDetail.user.country ? ` · ${selectedDetail.user.country}` : ''}
                      </p>
                    </div>

                    {selectedDetail.user.bio && (
                      <p className="text-sm text-white/80 max-w-md leading-relaxed">
                        {selectedDetail.user.bio}
                      </p>
                    )}

                    <div className="flex items-center justify-center gap-8 pt-2">
                      <div>
                        <p className="font-display text-lg font-extrabold tabular-nums text-white">
                          {selectedDetail.user.followingCount}
                        </p>
                        <p className="text-[11px] text-white/55">Following</p>
                      </div>
                      <div>
                        <p className="font-display text-lg font-extrabold tabular-nums text-white">
                          {selectedDetail.user.followersCount}
                        </p>
                        <p className="text-[11px] text-white/55">Followers</p>
                      </div>
                      <div>
                        <p className="font-display text-lg font-extrabold tabular-nums text-[#25F4EE]">
                          {selectedDetail.user.totalViews.toLocaleString()}
                        </p>
                        <p className="text-[11px] text-white/55">Total Views</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 w-full max-w-xs pt-2">
                      <button
                        type="button"
                        onClick={() => handleToggleFollow(selectedDetail.user)}
                        className={`flex-1 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-colors ${
                          selectedDetail.user.isFollowing
                            ? 'border border-white/25 bg-white/10 text-white'
                            : 'bg-[#FE2C55] text-white hover:bg-[#ff4066]'
                        }`}
                      >
                        {selectedDetail.user.isFollowing ? 'Following' : 'Follow'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const target = selectedDetail.user;
                          setSelectedDetail(null);
                          onStartChatWithPeer(target);
                        }}
                        className="flex-1 rounded-xl border border-[#25F4EE]/50 bg-[#25F4EE]/15 px-4 py-2.5 text-xs font-extrabold text-[#25F4EE] hover:bg-[#25F4EE]/25"
                      >
                        Message
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-white/10 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-white">Approved Content Links</span>
                      <span className="font-mono text-white/50">
                        {selectedDetail.content.length} posts
                      </span>
                    </div>
                    {selectedDetail.content.length === 0 ? (
                      <p className="text-xs text-white/50 py-4 text-center">
                        No approved content links published yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-white/10">
                        {selectedDetail.content.map((item) => (
                          <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-white truncate">{item.title}</p>
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-[#25F4EE] hover:underline truncate max-w-xs"
                              >
                                <span>{item.platform}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                              </a>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-mono text-xs font-bold tabular-nums text-white">
                                {item.liveViews.toLocaleString()}
                              </p>
                              <p className="text-[10px] text-white/45">views</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface CommunityMessagesPanelProps {
  token: string;
  currentUserId: string;
  initialPeer: CommunityUserSummary | null;
}

export function CommunityMessagesPanel({
  token,
  currentUserId,
  initialPeer,
}: CommunityMessagesPanelProps) {
  const [threads, setThreads] = useState<DirectMessageThreadSummary[]>([]);
  const [selectedPeer, setSelectedPeer] = useState<CommunityUserSummary | null>(initialPeer);
  const [messages, setMessages] = useState<DirectMessageRecord[]>([]);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollBottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialPeer) {
      setSelectedPeer(initialPeer);
    }
  }, [initialPeer]);

  const loadThreads = useCallback(async () => {
    try {
      const res = await fetch('/api/community/messages', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.threads)) {
        setThreads(data.threads);
      }
    } catch {
      // Silent retry
    }
  }, [token]);

  const loadConversation = useCallback(
    async (peerId: string) => {
      try {
        const res = await fetch(`/api/community/messages/${encodeURIComponent(peerId)}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.peer) setSelectedPeer(data.peer);
        if (Array.isArray(data.messages)) {
          setMessages(data.messages);
        }
      } catch {
        // Silent retry
      }
    },
    [token],
  );

  useEffect(() => {
    loadThreads();
    if (selectedPeer) {
      loadConversation(selectedPeer.id);
    }
    const timer = window.setInterval(() => {
      loadThreads();
      if (selectedPeer) {
        loadConversation(selectedPeer.id);
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [loadThreads, loadConversation, selectedPeer?.id]);

  useEffect(() => {
    scrollBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPeer || !draftText.trim()) return;
    setErrorMsg(null);
    setSending(true);
    try {
      const res = await fetch('/api/community/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientId: selectedPeer.id,
          text: draftText.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send message.');
      setDraftText('');
      if (data.message) {
        setMessages((prev) => [...prev, data.message]);
      }
      loadThreads();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#0B0C10] overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[520px]">
      {/* Conversation Inbox List */}
      <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col">
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-white">Direct Messages</h2>
            <p className="text-[11px] text-white/55">Chat directly with creators &amp; artists</p>
          </div>
          <MessageCircle className="w-4 h-4 text-[#25F4EE]" aria-hidden="true" />
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-white/10">
          {threads.length === 0 ? (
            <div className="p-6 text-center text-xs text-white/55 space-y-2">
              <p>No conversations started yet.</p>
              <p className="text-white/40">
                Open the <strong>Discover &amp; Follow</strong> tab and tap Message on any profile.
              </p>
            </div>
          ) : (
            threads.map((t) => {
              const active = selectedPeer?.id === t.peer.id;
              return (
                <button
                  key={t.peer.id}
                  type="button"
                  onClick={() => {
                    setSelectedPeer(t.peer);
                    loadConversation(t.peer.id);
                  }}
                  className={`w-full text-left p-4 flex items-center gap-3 transition-colors ${
                    active ? 'bg-[#161924]' : 'hover:bg-white/5'
                  }`}
                >
                  {t.peer.photoUrl ? (
                    <img
                      src={t.peer.photoUrl}
                      alt={t.peer.displayName}
                      className="w-11 h-11 rounded-full object-cover border border-white/20 shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-[#1C202B] border border-white/15 flex items-center justify-center text-xs font-bold text-[#25F4EE] shrink-0">
                      {t.peer.displayName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-white truncate">{t.peer.displayName}</p>
                      {t.unreadCount > 0 && (
                        <span className="font-mono text-[10px] font-bold text-[#25F4EE]">
                          {t.unreadCount} new
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-white/55 truncate mt-0.5">
                      {t.lastMessage ? t.lastMessage.text : t.peer.handle}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Chat Thread */}
      <div className="lg:col-span-8 flex flex-col">
        {selectedPeer ? (
          <>
            <div className="p-4 sm:p-5 border-b border-white/10 flex items-center gap-3 bg-[#101219]">
              {selectedPeer.photoUrl ? (
                <img
                  src={selectedPeer.photoUrl}
                  alt={selectedPeer.displayName}
                  className="w-10 h-10 rounded-full object-cover border border-[#25F4EE]/50"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#1C202B] flex items-center justify-center text-xs font-bold text-[#25F4EE]">
                  {selectedPeer.displayName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <p className="font-display text-sm font-bold text-white">
                  {selectedPeer.displayName}
                </p>
                <p className="text-[11px] font-mono text-[#25F4EE]">
                  {selectedPeer.handle.startsWith('@')
                    ? selectedPeer.handle
                    : `@${selectedPeer.handle}`}{' '}
                  · {selectedPeer.role === 'creator' ? 'Creator' : 'Artist'}
                </p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-3 max-h-[420px]">
              {messages.length === 0 ? (
                <p className="text-center text-xs text-white/50 py-12">
                  Say hello to {selectedPeer.displayName}. Start your collaboration chat below.
                </p>
              ) : (
                messages.map((m) => {
                  const mine = m.senderId === currentUserId;
                  return (
                    <div
                      key={m.id}
                      className={`flex ${mine ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                          mine
                            ? 'bg-[#25F4EE] text-black font-medium rounded-br-sm'
                            : 'bg-[#171A23] text-white border border-white/10 rounded-bl-sm'
                        }`}
                      >
                        <p>{m.text}</p>
                        <p
                          className={`text-[10px] mt-1 ${
                            mine ? 'text-black/60 text-right' : 'text-white/45'
                          }`}
                        >
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={scrollBottomRef} />
            </div>

            {errorMsg && (
              <p className="px-5 pb-2 text-xs text-[#FE2C55]">{errorMsg}</p>
            )}

            <form
              onSubmit={handleSend}
              className="p-4 border-t border-white/10 bg-[#101219] flex items-center gap-3"
            >
              <input
                type="text"
                value={draftText}
                onChange={(e) => setDraftText(e.target.value)}
                placeholder={`Write a message to ${selectedPeer.displayName}...`}
                className="flex-1 rounded-xl border border-white/15 bg-[#090A0F] px-4 py-2.5 text-sm text-white focus:border-[#25F4EE] focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !draftText.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25F4EE] px-4 py-2.5 text-xs font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50 transition-colors"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{sending ? 'Sending' : 'Send'}</span>
              </button>
            </form>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-sm text-white/55">
            <MessageCircle className="w-8 h-8 text-[#25F4EE]/60 mb-3" aria-hidden="true" />
            <p className="font-semibold text-white/80">Select a conversation</p>
            <p className="text-xs text-white/45 mt-1 max-w-xs">
              Pick a member on the left or go to <strong>Discover &amp; Follow</strong> to message any creator or artist on VYBZ NETWORK.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

interface AffiliationPanelProps {
  token: string;
}

export function AffiliationMonetizationPanel({ token }: AffiliationPanelProps) {
  const [aff, setAff] = useState<AffiliationDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [method, setMethod] = useState<WithdrawalMethod>('mpesa');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [details, setDetails] = useState({
    mpesaFullName: '',
    mpesaPhone: '',
    mpesaNetwork: 'Safaricom M-Pesa (Kenya)',
    bankAccountName: '',
    bankName: '',
    bankAccountNumber: '',
    bankSwiftCode: '',
    bankCountry: '',
    paypalEmail: '',
    paypalAccountName: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadAffiliation = useCallback(async () => {
    try {
      const res = await fetch('/api/affiliation/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = (await res.json()) as AffiliationDashboardData;
      setAff(data);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAffiliation();
  }, [loadAffiliation]);

  const inviteUrl =
    typeof window !== 'undefined' && aff
      ? `${window.location.origin}${aff.invitePath}`
      : aff?.invitePath || '';

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aff) return;
    setStatusMsg(null);
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setStatusMsg({ type: 'err', text: 'Enter a valid USD amount greater than $0.00.' });
      return;
    }
    if (num > aff.availableBalanceUsd + 0.001) {
      setStatusMsg({
        type: 'err',
        text: `Requested amount exceeds your affiliate balance ($${aff.availableBalanceUsd.toFixed(2)}).`,
      });
      return;
    }

    const paymentDetails =
      method === 'mpesa'
        ? {
            mpesaFullName: details.mpesaFullName.trim(),
            mpesaPhone: details.mpesaPhone.trim(),
            mpesaNetwork: details.mpesaNetwork.trim(),
          }
        : method === 'wire_transfer'
          ? {
              bankAccountName: details.bankAccountName.trim(),
              bankName: details.bankName.trim(),
              bankAccountNumber: details.bankAccountNumber.trim(),
              bankSwiftCode: details.bankSwiftCode.trim(),
              bankCountry: details.bankCountry.trim(),
            }
          : {
              paypalEmail: details.paypalEmail.trim(),
              paypalAccountName: details.paypalAccountName.trim(),
            };

    setSubmitting(true);
    try {
      const res = await fetch('/api/affiliation/withdraw', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          amountUsd: Number(num.toFixed(2)),
          method,
          paymentDetails,
          note: note.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not process affiliate withdrawal.');
      setStatusMsg({
        type: 'ok',
        text:
          data.message ||
          'Affiliate withdrawal submitted! No minimum limit — Admin processes anytime requests.',
      });
      setAmount('');
      setNote('');
      loadAffiliation();
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit affiliate withdrawal.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !aff) {
    return (
      <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 text-sm text-white/60">
        Loading Affiliation Program...
      </div>
    );
  }

  const progressPct = Math.min(100, Math.round((aff.currentCycleProgress / aff.milestoneSize) * 100));

  return (
    <div className="space-y-6">
      {/* Header Banner + Referral Link */}
      <div className="rounded-2xl border border-[#25F4EE]/30 bg-gradient-to-br from-[#0B0F16] to-[#0B0C10] p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#25F4EE]">
              <Gift className="w-4 h-4" aria-hidden="true" />
              <span>VYBZ Affiliation Program · No Minimum Withdrawal</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-white">
              Earn $10 Directly for Every 5 Qualified Creators/Artists
            </h2>
            <p className="text-xs text-white/70 max-w-2xl leading-relaxed">
              Invite 5 users with your link. Once each invited member submits content and it is
              approved by Admin, <strong>$10.00</strong> unlocks immediately. Withdraw anytime with{' '}
              <strong>$0 minimum</strong>.
            </p>
          </div>
          <div className="rounded-xl border border-white/15 bg-black/60 px-4 py-3 text-right shrink-0">
            <p className="text-[11px] text-white/55">Your Referral Code</p>
            <p className="font-mono text-base font-extrabold text-[#25F4EE]">{aff.referralCode}</p>
          </div>
        </div>

        {/* Invite Link Copy Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            readOnly
            value={inviteUrl}
            aria-label="Your Affiliation Invite Link"
            className="flex-1 rounded-xl border border-white/15 bg-[#12141A] px-4 py-2.5 text-xs font-mono text-white/90"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25F4EE] px-5 py-2.5 text-xs font-extrabold text-black hover:bg-[#52F7F2] transition-colors shrink-0"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Link Copied' : 'Copy Invite Link'}</span>
          </button>
        </div>

        {/* Milestone Progress Bar */}
        <div className="rounded-xl border border-white/10 bg-[#12141A] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white">
              Current Cycle Progress: {aff.currentCycleProgress} / {aff.milestoneSize} qualified
            </span>
            <span className="font-mono text-[#25F4EE]">
              {aff.remainingForNextBonus} more for next +${aff.milestoneBonusUsd.toFixed(2)}
            </span>
          </div>
          <div className="h-2.5 rounded-full bg-black overflow-hidden border border-white/10">
            <div
              className="h-full bg-gradient-to-r from-[#25F4EE] to-[#FE2C55] transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-white/10 bg-black/40 p-4">
            <p className="text-[11px] text-white/55">Referred Users</p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-white">
              {aff.totalReferred}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/40 p-4">
            <p className="text-[11px] text-white/55">Qualified (Approved Link)</p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#25F4EE]">
              {aff.qualifiedCount}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-black/40 p-4">
            <p className="text-[11px] text-white/55">Total Affiliate Earned</p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-white">
              ${aff.totalBonusEarnedUsd.toFixed(2)}
            </p>
          </div>
          <div className="rounded-xl border border-[#25F4EE]/40 bg-[#0B1B1D] p-4">
            <p className="text-[11px] text-[#25F4EE]">Available Anytime ($0 Min)</p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#25F4EE]">
              ${aff.availableBalanceUsd.toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      {/* Withdraw Anytime Form + Referrals & History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-white">Withdraw Affiliate Bonus</h3>
            <span className="font-mono text-xs text-[#25F4EE] tabular-nums">
              Anytime · Min $0
            </span>
          </div>
          <p className="text-xs text-white/60">
            No minimum threshold required. Request your affiliate earnings anytime via M-Pesa, Wire
            Transfer, or PayPal.
          </p>

          {statusMsg && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-xs border ${
                statusMsg.type === 'ok'
                  ? 'bg-emerald-500/10 border-emerald-400/40 text-emerald-300'
                  : 'bg-[#FE2C55]/10 border-[#FE2C55]/40 text-[#FE2C55]'
              }`}
            >
              {statusMsg.text}
            </div>
          )}

          <form onSubmit={handleWithdraw} className="space-y-4">
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  ['mpesa', 'M-Pesa', Smartphone],
                  ['wire_transfer', 'Wire', Landmark],
                  ['paypal', 'PayPal', Wallet],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setMethod(key)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-bold transition-colors ${
                    method === key
                      ? 'bg-[#25F4EE] text-black border-[#25F4EE]'
                      : 'bg-[#12141A] text-white/80 border-white/15'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="affAmount" className="text-xs font-semibold text-white/80">
                  Amount (USD, no minimum) *
                </label>
                <button
                  type="button"
                  disabled={aff.availableBalanceUsd <= 0}
                  onClick={() => setAmount(aff.availableBalanceUsd.toFixed(2))}
                  className="text-[11px] font-bold text-[#25F4EE] hover:underline disabled:opacity-40"
                >
                  Use Max (${aff.availableBalanceUsd.toFixed(2)})
                </button>
              </div>
              <input
                id="affAmount"
                type="number"
                step="0.01"
                min="0.01"
                max={aff.availableBalanceUsd > 0 ? aff.availableBalanceUsd : undefined}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2 text-sm font-mono tabular-nums text-white focus:border-[#25F4EE] focus:outline-none"
              />
            </div>

            {method === 'mpesa' && (
              <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#12141A] p-3.5 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Registered M-Pesa Full Name *"
                  value={details.mpesaFullName}
                  onChange={(e) => setDetails({ ...details, mpesaFullName: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <input
                  type="tel"
                  required
                  placeholder="M-Pesa Phone (+254 / +255...) *"
                  value={details.mpesaPhone}
                  onChange={(e) => setDetails({ ...details, mpesaPhone: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Network (e.g. Safaricom M-Pesa)"
                  value={details.mpesaNetwork}
                  onChange={(e) => setDetails({ ...details, mpesaNetwork: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
              </div>
            )}

            {method === 'wire_transfer' && (
              <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#12141A] p-3.5 text-xs">
                <input
                  type="text"
                  required
                  placeholder="Account Holder Name *"
                  value={details.bankAccountName}
                  onChange={(e) => setDetails({ ...details, bankAccountName: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Bank Name *"
                  value={details.bankName}
                  onChange={(e) => setDetails({ ...details, bankName: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    placeholder="Account / IBAN *"
                    value={details.bankAccountNumber}
                    onChange={(e) =>
                      setDetails({ ...details, bankAccountNumber: e.target.value })
                    }
                    className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="SWIFT / BIC *"
                    value={details.bankSwiftCode}
                    onChange={(e) => setDetails({ ...details, bankSwiftCode: e.target.value })}
                    className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                  />
                </div>
                <input
                  type="text"
                  required
                  placeholder="Bank Country *"
                  value={details.bankCountry}
                  onChange={(e) => setDetails({ ...details, bankCountry: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
              </div>
            )}

            {method === 'paypal' && (
              <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#12141A] p-3.5 text-xs">
                <input
                  type="email"
                  required
                  placeholder="PayPal Email Address *"
                  value={details.paypalEmail}
                  onChange={(e) => setDetails({ ...details, paypalEmail: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="PayPal Account Holder Name *"
                  value={details.paypalAccountName}
                  onChange={(e) => setDetails({ ...details, paypalAccountName: e.target.value })}
                  className="w-full rounded-lg border border-white/15 bg-black px-3 py-2 text-white"
                />
              </div>
            )}

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Optional note for Admin"
              className="w-full rounded-lg border border-white/15 bg-[#12141A] px-3.5 py-2 text-xs text-white"
            />

            <button
              type="submit"
              disabled={submitting || aff.availableBalanceUsd <= 0}
              className="w-full rounded-xl bg-[#D91B47] px-5 py-3 text-sm font-extrabold text-white hover:bg-[#FE2C55] disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Submitting...' : 'Withdraw Affiliate Bonus Anytime'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-6">
          {/* Referred Members List */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">Invited Members Tracker</h3>
              <span className="font-mono text-xs text-white/55">{aff.referrals.length} referred</span>
            </div>
            {aff.referrals.length === 0 ? (
              <p className="text-xs text-white/55 py-6 text-center border-t border-white/10">
                No referred signups yet. Share your link above — every 5 friends whose links are approved unlock $10.00.
              </p>
            ) : (
              <div className="divide-y divide-white/10 border-t border-white/10 text-xs">
                {aff.referrals.map((r) => (
                  <div key={r.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-white">
                        {r.referredName}{' '}
                        <span className="font-normal text-white/50">
                          · {r.referredRole === 'creator' ? 'Creator' : 'Artist'} · {r.referredEmailMasked}
                        </span>
                      </p>
                      <p className="text-white/50 mt-0.5">
                        Content submitted: {r.totalContentCount} · Approved: {r.approvedContentCount}
                      </p>
                    </div>
                    <span
                      className={`font-bold shrink-0 ${
                        r.status === 'qualified'
                          ? 'text-[#25F4EE]'
                          : r.status === 'pending_content'
                            ? 'text-amber-300'
                            : 'text-white/60'
                      }`}
                    >
                      {r.status === 'qualified'
                        ? 'Qualified'
                        : r.status === 'pending_content'
                          ? 'Pending Approval'
                          : 'Needs Content Link'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Affiliation Withdrawals History */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-white">
                Affiliate Withdrawals History
              </h3>
              <span className="font-mono text-xs text-white/55">
                {aff.withdrawals.length} requests
              </span>
            </div>
            {aff.withdrawals.length === 0 ? (
              <p className="text-xs text-white/55 py-4 border-t border-white/10">
                No affiliate withdrawal requests yet.
              </p>
            ) : (
              <div className="divide-y divide-white/10 border-t border-white/10 text-xs">
                {aff.withdrawals.map((w) => (
                  <div key={w.id} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-bold text-white">
                        <span className="font-mono text-white/55">{w.referenceId}</span> ·{' '}
                        {w.method.toUpperCase()} ·{' '}
                        <span
                          className={
                            w.status === 'completed'
                              ? 'text-emerald-400'
                              : w.status === 'approved'
                                ? 'text-[#25F4EE]'
                                : w.status === 'declined'
                                  ? 'text-[#FE2C55]'
                                  : 'text-amber-300'
                          }
                        >
                          {w.status}
                        </span>
                      </p>
                      {w.transactionRef && (
                        <p className="font-mono text-emerald-300 mt-0.5">Tx: {w.transactionRef}</p>
                      )}
                      {w.adminNote && <p className="text-white/55 mt-0.5">{w.adminNote}</p>}
                    </div>
                    <p className="font-mono text-base font-extrabold tabular-nums text-[#25F4EE]">
                      ${w.amountUsd.toFixed(2)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
