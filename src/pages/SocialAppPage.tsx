import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Compass,
  Flame,
  Home,
  Link2,
  MapPin,
  Menu,
  MessageCircle,
  Music2,
  Plus,
  Search,
  Sparkles,
  User,
  Users,
  Video,
} from 'lucide-react';
import { fetchJsonSafe } from '../lib/safeFetch';
import type { RoutePath } from '../types/platform';
import {
  SocialMusicCampaign,
  SocialPost,
  SocialProfile,
  SocialStory,
  SocialUnreadCounts,
} from '../types/social';
import { SocialAuthView } from '../components/social/SocialAuthView';
import { SocialAvatar, SocialVerifiedTick } from '../components/social/SocialAvatar';
import { SocialPostCard } from '../components/social/SocialPostCard';
import {
  CreatePostModal,
  CreateStoryModal,
  EditProfileModal,
  ReportModal,
  StoryViewerModal,
} from '../components/social/SocialModals';
import {
  CommunityHubView,
  CreatorDashboardView,
  FriendsView,
  MenuGridView,
  MessagesView,
  MusicHubView,
  NotificationsView,
  SearchView,
} from '../components/social/SocialSecondaryViews';

type SocialViewId =
  | 'home'
  | 'friends'
  | 'notifications'
  | 'profile'
  | 'messages'
  | 'search'
  | 'menu'
  | 'videos'
  | 'music'
  | 'groups'
  | 'pages'
  | 'events'
  | 'marketplace'
  | 'dashboard'
  | 'saved';

type FeedFilterTab = 'for_you' | 'following' | 'friends' | 'trending' | 'music';

interface SocialAppPageProps {
  token: string | null;
  onAuthToken: (token: string | null) => void;
  onNavigateWebsite: (path: RoutePath) => void;
}

export function SocialAppPage({ token, onAuthToken, onNavigateWebsite }: SocialAppPageProps) {
  const [me, setMe] = useState<SocialProfile | null>(null);
  const [counts, setCounts] = useState<SocialUnreadCounts>({
    unreadNotifications: 0,
    pendingFriendRequests: 0,
    unreadMessages: 0,
  });
  const [activeView, setActiveView] = useState<SocialViewId>('home');
  const [feedTab, setFeedTab] = useState<FeedFilterTab>('for_you');
  const [activeHashtag, setActiveHashtag] = useState<string | null>(null);

  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [trendingHashtags, setTrendingHashtags] = useState<Array<{ tag: string; count: number }>>([]);
  const [stories, setStories] = useState<SocialStory[]>([]);
  const [liveCampaigns, setLiveCampaigns] = useState<SocialMusicCampaign[]>([]);
  const [feedLoading, setFeedLoading] = useState(false);

  const [viewedProfile, setViewedProfile] = useState<SocialProfile | null>(null);
  const [profilePosts, setProfilePosts] = useState<SocialPost[]>([]);
  const [profileTab, setProfileTab] = useState<'posts' | 'videos' | 'photos' | 'music'>('posts');
  const [activeConvId, setActiveConvId] = useState<string | null>(null);

  const [showCreatePost, setShowCreatePost] = useState(false);
  const [showCreateStory, setShowCreateStory] = useState(false);
  const [viewingStory, setViewingStory] = useState<SocialStory | null>(null);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    type: 'user' | 'post' | 'comment' | 'message' | 'group' | 'page' | 'listing';
    id: string;
  } | null>(null);

  const refreshMe = useCallback(async () => {
    if (!token) return;
    const { res, data } = await fetchJsonSafe<{
      profile?: SocialProfile;
      counts?: SocialUnreadCounts;
    }>('/api/social/me', { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401) {
      onAuthToken(null);
      setMe(null);
      return;
    }
    if (res.ok) {
      if (data.profile) setMe(data.profile);
      if (data.counts) setCounts(data.counts);
    }
  }, [token, onAuthToken]);

  const loadFeed = useCallback(async () => {
    if (!token) return;
    setFeedLoading(true);
    try {
      const tabParam =
        activeView === 'videos' ? 'videos' : activeView === 'saved' ? 'saved' : feedTab;
      const qs = new URLSearchParams({ tab: tabParam, limit: '30' });
      if (activeHashtag) qs.set('hashtag', activeHashtag);
      const { res, data } = await fetchJsonSafe<{
        posts?: SocialPost[];
        trendingHashtags?: Array<{ tag: string; count: number }>;
      }>(`/api/social/feed?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setPosts(data.posts || []);
        setTrendingHashtags(data.trendingHashtags || []);
      }
    } finally {
      setFeedLoading(false);
    }
  }, [token, activeView, feedTab, activeHashtag]);

  const loadStories = useCallback(async () => {
    if (!token) return;
    const { res, data } = await fetchJsonSafe<{ stories?: SocialStory[] }>('/api/social/stories', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok && Array.isArray(data.stories)) setStories(data.stories);
  }, [token]);

  const loadMusicSidebar = useCallback(async () => {
    const { res, data } = await fetchJsonSafe<{ campaigns?: SocialMusicCampaign[] }>(
      '/api/social/music',
    );
    if (res.ok && Array.isArray(data.campaigns)) setLiveCampaigns(data.campaigns.slice(0, 4));
  }, []);

  useEffect(() => {
    if (!token) return;
    refreshMe();
    loadStories();
    loadMusicSidebar();
  }, [token, refreshMe, loadStories, loadMusicSidebar]);

  useEffect(() => {
    if (!token) return;
    if (activeView === 'home' || activeView === 'videos' || activeView === 'saved') {
      loadFeed();
    }
  }, [token, activeView, loadFeed]);

  // Lightweight live sync polling for unread messages & alerts
  useEffect(() => {
    if (!token) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        refreshMe();
      }
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [token, refreshMe]);

  const openProfile = async (usernameOrId: string) => {
    if (!token) return;
    const targetKey = usernameOrId || me?.username || me?.id;
    if (!targetKey) return;
    setActiveView('profile');
    setProfileTab('posts');
    const { res, data } = await fetchJsonSafe<{ profile?: SocialProfile }>(
      `/api/social/profiles/${encodeURIComponent(targetKey)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (res.ok && data.profile) {
      setViewedProfile(data.profile);
      const postsRes = await fetchJsonSafe<{ posts?: SocialPost[] }>(
        `/api/social/profiles/${encodeURIComponent(data.profile.id)}/posts`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      setProfilePosts(postsRes.data.posts || []);
    }
  };

  const openMyProfile = () => {
    if (!me) return;
    setViewedProfile(me);
    setActiveView('profile');
    setProfileTab('posts');
    if (token) {
      fetchJsonSafe<{ posts?: SocialPost[] }>(
        `/api/social/profiles/${encodeURIComponent(me.id)}/posts`,
        { headers: { Authorization: `Bearer ${token}` } },
      ).then(({ res, data }) => {
        if (res.ok) setProfilePosts(data.posts || []);
      });
    }
  };

  const handleMessageUser = async (peerId: string) => {
    if (!token) return;
    const { res, data } = await fetchJsonSafe<{ conversationId?: string }>(
      '/api/social/conversations',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ type: 'direct', peerId }),
      },
    );
    if (res.ok && data.conversationId) {
      setActiveConvId(data.conversationId);
      setActiveView('messages');
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetchJsonSafe('/api/social/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    }
    onAuthToken(null);
    setMe(null);
    setPosts([]);
    setActiveView('home');
  };

  if (!token || !me) {
    return (
      <SocialAuthView
        onAuthenticated={(newToken, profile, nextCounts) => {
          onAuthToken(newToken);
          setMe(profile);
          setCounts(nextCounts);
          setActiveView('home');
        }}
        onExitToWebsite={() => onNavigateWebsite('/')}
      />
    );
  }

  const displayProfile = viewedProfile || me;
  const isOwnProfile = displayProfile.id === me.id;
  const filteredProfilePosts = profilePosts.filter((p) => {
    if (profileTab === 'videos') return p.media.some((m) => m.type === 'video');
    if (profileTab === 'photos') return p.media.some((m) => m.type === 'image');
    if (profileTab === 'music')
      return Boolean(p.musicLink) || p.media.some((m) => m.type === 'audio');
    return true;
  });

  const leftNavItems: Array<{
    id: SocialViewId;
    label: string;
    icon: typeof Home;
    badge?: number;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'friends', label: 'Friends', icon: Users, badge: counts.pendingFriendRequests },
    { id: 'messages', label: 'Messages', icon: MessageCircle, badge: counts.unreadMessages },
    { id: 'notifications', label: 'Alerts', icon: Bell, badge: counts.unreadNotifications },
    { id: 'videos', label: 'Reels', icon: Video },
    { id: 'music', label: 'Music Hub', icon: Music2 },
    { id: 'groups', label: 'Groups', icon: Compass },
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  ];

  const handleOpenStory = async (story: SocialStory) => {
    setViewingStory(story);
    await fetchJsonSafe(`/api/social/stories/${encodeURIComponent(story.id)}/view`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    setStories((prev) =>
      prev.map((s) => (s.id === story.id ? { ...s, hasViewed: true } : s)),
    );
  };

  return (
    <div className="min-h-screen bg-[#000000] text-white flex flex-col">
      {/* Top App Header */}
      <header className="sticky top-0 z-40 h-14 bg-[#000000]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveHashtag(null);
              setActiveView('home');
            }}
            className="flex items-center gap-2 shrink-0 min-h-[44px]"
          >
            <img
              src="/assets/vybz-mark.png"
              alt="VYBZ"
              className="w-8 h-8 object-contain"
            />
            <span className="font-display font-bold text-lg tracking-tight text-white">
              VYBZ
            </span>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveView('search')}
              aria-label="Search"
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                activeView === 'search' ? 'bg-[#25F4EE] text-black' : 'text-white/80 hover:bg-white/10'
              }`}
            >
              <Search className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setActiveView('messages')}
              aria-label="Messages"
              className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                activeView === 'messages' ? 'bg-[#25F4EE] text-black' : 'text-white/80 hover:bg-white/10'
              }`}
            >
              <MessageCircle className="w-5 h-5" />
              {counts.unreadMessages > 0 && (
                <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#FE2C55] text-white text-[10px] font-bold flex items-center justify-center">
                  {counts.unreadMessages}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('menu')}
              aria-label="Menu"
              className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                activeView === 'menu' ? 'bg-[#25F4EE] text-black' : 'text-white/80 hover:bg-white/10'
              }`}
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main 3-Column Responsive Workspace */}
      <div className="max-w-7xl w-full mx-auto flex-1 grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)_290px] gap-6 px-3 sm:px-5 pt-4 pb-24 lg:pb-10">
        {/* Desktop Left Rail */}
        <aside className="hidden lg:flex flex-col gap-1 sticky top-[72px] self-start">
          {leftNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveHashtag(null);
                  setActiveView(item.id);
                }}
                className={`min-h-[44px] px-3.5 rounded-xl flex items-center justify-between text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#25F4EE]/15 text-[#25F4EE]'
                    : 'text-white/75 hover:text-white hover:bg-white/8'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-5 h-5" />
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#FE2C55] text-white text-[10px] font-bold tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}

          <button
            type="button"
            onClick={openMyProfile}
            className={`min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors ${
              activeView === 'profile' && isOwnProfile
                ? 'bg-[#25F4EE]/15 text-[#25F4EE]'
                : 'text-white/75 hover:text-white hover:bg-white/8'
            }`}
          >
            <User className="w-5 h-5" /> Profile
          </button>

          <button
            type="button"
            onClick={() => setShowCreatePost(true)}
            className="mt-3 min-h-[46px] rounded-xl bg-[#25F4EE] text-black font-bold text-sm flex items-center justify-center gap-2 hover:brightness-110 transition-all"
          >
            <Plus className="w-4 h-4" /> Create Post
          </button>

          <button
            type="button"
            onClick={() => onNavigateWebsite('/')}
            className="mt-4 min-h-[38px] px-3.5 rounded-xl text-xs text-white/50 hover:text-white flex items-center gap-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Website
          </button>
        </aside>

        {/* Center Main Column */}
        <main className="min-w-0 space-y-4">
          {/* HOME / VIDEOS / SAVED FEED */}
          {(activeView === 'home' || activeView === 'videos' || activeView === 'saved') && (
            <>
              {activeView === 'home' && (
                <>
                  {/* Composer Bar */}
                  <div className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-3 flex items-center gap-3">
                    <button type="button" onClick={openMyProfile} className="shrink-0">
                      <SocialAvatar
                        name={me.displayName}
                        src={me.avatarUrl}
                        size="sm"
                        isOnline={me.isOnline}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCreatePost(true)}
                      className="flex-1 min-h-[42px] bg-black border border-white/12 hover:border-[#25F4EE]/45 rounded-full px-4 text-left text-sm text-white/55 transition-colors"
                    >
                      What&apos;s moving in music today?
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCreatePost(true)}
                      aria-label="Add media"
                      className="w-10 h-10 rounded-full bg-[#25F4EE]/15 text-[#25F4EE] flex items-center justify-center shrink-0"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Stories Strip */}
                  <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
                    <button
                      type="button"
                      onClick={() => setShowCreateStory(true)}
                      className="w-24 h-36 rounded-2xl bg-[#0b0d0f] border border-white/15 hover:border-[#25F4EE]/50 shrink-0 flex flex-col items-center justify-end p-2.5 gap-2 relative overflow-hidden"
                    >
                      <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0b2f32] to-transparent" />
                      <div className="w-9 h-9 rounded-full bg-[#25F4EE] text-black flex items-center justify-center z-10">
                        <Plus className="w-5 h-5" />
                      </div>
                      <span className="text-[11px] font-semibold text-white z-10 leading-tight">
                        Add Story
                      </span>
                    </button>

                    {stories.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => handleOpenStory(st)}
                        style={st.type === 'text' ? { backgroundColor: st.bgColor } : undefined}
                        className={`w-24 h-36 rounded-2xl shrink-0 relative overflow-hidden border-2 flex flex-col justify-between p-2 text-left ${
                          st.hasViewed ? 'border-white/15' : 'border-[#25F4EE]'
                        }`}
                      >
                        {st.type === 'image' && st.mediaUrl && (
                          <img
                            src={st.mediaUrl}
                            alt={st.authorName}
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/80" />
                        <SocialAvatar
                          name={st.authorName}
                          src={st.authorAvatarUrl}
                          size="xs"
                          className="z-10"
                        />
                        <span className="text-[11px] font-semibold text-white z-10 line-clamp-2 leading-tight">
                          {st.type === 'text' ? st.caption : st.authorName}
                        </span>
                      </button>
                    ))}
                  </div>

                  {/* Feed Filter Tabs */}
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {(
                      [
                        ['for_you', 'For You'],
                        ['following', 'Following'],
                        ['friends', 'Friends'],
                        ['trending', 'Trending'],
                        ['music', 'Music'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setActiveHashtag(null);
                          setFeedTab(id);
                        }}
                        className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          feedTab === id && !activeHashtag
                            ? 'bg-[#25F4EE] text-black'
                            : 'bg-[#0b0d0f] border border-white/10 text-white/75 hover:text-white'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                    {activeHashtag && (
                      <button
                        type="button"
                        onClick={() => setActiveHashtag(null)}
                        className="min-h-[36px] px-3.5 rounded-xl bg-[#25F4EE]/15 text-[#25F4EE] border border-[#25F4EE]/40 text-xs font-semibold whitespace-nowrap"
                      >
                        #{activeHashtag} ×
                      </button>
                    )}
                  </div>
                </>
              )}

              {activeView === 'videos' && (
                <h2 className="font-display text-xl font-bold text-white">Videos & Reels</h2>
              )}
              {activeView === 'saved' && (
                <h2 className="font-display text-xl font-bold text-white">Saved Posts</h2>
              )}

              {feedLoading ? (
                <p className="text-sm text-white/50 py-10 text-center">Loading feed...</p>
              ) : posts.length === 0 ? (
                <div className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-10 text-center space-y-3">
                  <Sparkles className="w-8 h-8 text-[#25F4EE] mx-auto" />
                  <h3 className="font-display text-lg font-bold text-white">
                    {activeView === 'saved'
                      ? 'No saved posts yet'
                      : activeView === 'videos'
                        ? 'No video reels posted yet'
                        : 'Your feed is ready'}
                  </h3>
                  <p className="text-sm text-white/55 max-w-sm mx-auto">
                    {activeView === 'saved'
                      ? 'Tap the bookmark icon on any post to keep it here.'
                      : 'Publish the first post, share a music link, or connect with friends to populate your live feed.'}
                  </p>
                  {activeView !== 'saved' && (
                    <button
                      type="button"
                      onClick={() => setShowCreatePost(true)}
                      className="min-h-[42px] px-5 rounded-xl bg-[#25F4EE] text-black text-sm font-bold"
                    >
                      Create First Post
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  {posts.map((post) => (
                    <SocialPostCard
                      key={post.id}
                      post={post}
                      currentUserId={me.id}
                      token={token}
                      onPostUpdated={(updated) =>
                        setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
                      }
                      onPostDeleted={(pid) => setPosts((prev) => prev.filter((p) => p.id !== pid))}
                      onOpenProfile={openProfile}
                      onHashtagClick={(tag) => {
                        setActiveHashtag(tag.toLowerCase());
                        setActiveView('home');
                      }}
                      onReport={(type, id) => setReportTarget({ type, id })}
                    />
                  ))}
                </div>
              )}
            </>
          )}

          {/* PROFILE VIEW */}
          {activeView === 'profile' && (
            <div className="space-y-4">
              <div className="bg-[#0b0d0f] border border-white/10 rounded-2xl overflow-hidden">
                <div className="h-36 sm:h-44 bg-gradient-to-br from-[#0a3638] via-[#101417] to-[#000000] relative">
                  {displayProfile.coverUrl && (
                    <img
                      src={displayProfile.coverUrl}
                      alt="Cover"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div className="px-4 pb-5">
                  <div className="flex items-end justify-between -mt-12 mb-3 gap-3">
                    <div className="relative">
                      {displayProfile.noteText && (
                        <div className="mb-1 inline-block max-w-[160px] truncate rounded-xl bg-[#181e22] border border-white/15 px-2.5 py-1 text-[11px] text-white">
                          {displayProfile.noteText}
                        </div>
                      )}
                      <div className="rounded-full p-1 bg-[#0b0d0f]">
                        <SocialAvatar
                          name={displayProfile.displayName}
                          src={displayProfile.avatarUrl}
                          size="xl"
                          isOnline={displayProfile.isOnline}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <h1 className="font-display text-2xl font-bold text-white inline-flex items-center gap-1.5">
                      {displayProfile.displayName}
                      {displayProfile.isVerified && <SocialVerifiedTick className="w-5 h-5" />}
                    </h1>
                    <p className="font-mono text-xs text-white/55">@{displayProfile.username}</p>
                    <p className="text-sm text-white/75 font-mono tabular-nums pt-1">
                      <span className="text-white font-bold">{displayProfile.followersCount}</span>{' '}
                      followers ·{' '}
                      <span className="text-white font-bold">{displayProfile.friendsCount}</span>{' '}
                      friends ·{' '}
                      <span className="text-white font-bold">{displayProfile.postsCount}</span> posts
                    </p>
                    {displayProfile.bio && (
                      <p className="text-sm text-white/85 pt-1 whitespace-pre-wrap">{displayProfile.bio}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/55 pt-1">
                      {displayProfile.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#25F4EE]" /> {displayProfile.location}
                        </span>
                      )}
                      {displayProfile.website && (
                        <a
                          href={displayProfile.website}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#25F4EE] hover:underline"
                        >
                          <Link2 className="w-3.5 h-3.5" /> {displayProfile.website.replace(/^https?:\/\//, '')}
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 mt-4">
                    {isOwnProfile ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setActiveView('dashboard')}
                          className="flex-1 min-h-[42px] px-4 rounded-xl bg-[#25F4EE] text-black font-bold text-sm"
                        >
                          Dashboard
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowCreateStory(true)}
                          className="flex-1 min-h-[42px] px-4 rounded-xl bg-white/10 text-white font-semibold text-sm"
                        >
                          Add to Story
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowEditProfile(true)}
                          className="min-h-[42px] px-4 rounded-xl bg-white/10 text-white text-sm font-semibold"
                        >
                          Edit Profile
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            const { res, data } = await fetchJsonSafe<{ isFollowing?: boolean }>(
                              `/api/social/follow/${encodeURIComponent(displayProfile.id)}`,
                              { method: 'POST', headers: { Authorization: `Bearer ${token}` } },
                            );
                            if (res.ok && typeof data.isFollowing === 'boolean') {
                              setViewedProfile({
                                ...displayProfile,
                                isFollowing: data.isFollowing,
                                followersCount:
                                  displayProfile.followersCount + (data.isFollowing ? 1 : -1),
                              });
                            }
                          }}
                          className="flex-1 min-h-[42px] px-4 rounded-xl bg-[#25F4EE] text-black font-bold text-sm"
                        >
                          {displayProfile.isFollowing ? 'Following' : 'Follow'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMessageUser(displayProfile.id)}
                          className="flex-1 min-h-[42px] px-4 rounded-xl bg-white/10 text-white font-semibold text-sm"
                        >
                          Message
                        </button>
                        {!displayProfile.isFriend && displayProfile.friendRequestStatus === 'none' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const { res } = await fetchJsonSafe('/api/social/friends/request', {
                                method: 'POST',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${token}`,
                                },
                                body: JSON.stringify({ toUserId: displayProfile.id }),
                              });
                              if (res.ok) {
                                setViewedProfile({ ...displayProfile, friendRequestStatus: 'sent' });
                              }
                            }}
                            className="min-h-[42px] px-4 rounded-xl border border-white/15 text-white text-sm font-semibold"
                          >
                            Add Friend
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto">
                {(['posts', 'videos', 'photos', 'music'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setProfileTab(t)}
                    className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold capitalize whitespace-nowrap ${
                      profileTab === t ? 'bg-[#25F4EE] text-black' : 'bg-[#0b0d0f] text-white/75 border border-white/10'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              {filteredProfilePosts.length === 0 ? (
                <p className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-8 text-center text-sm text-white/55">
                  No {profileTab} published yet.
                </p>
              ) : (
                <div className="space-y-4">
                  {filteredProfilePosts.map((post) => (
                    <SocialPostCard
                      key={post.id}
                      post={post}
                      currentUserId={me.id}
                      token={token}
                      onPostUpdated={(u) =>
                        setProfilePosts((prev) => prev.map((p) => (p.id === u.id ? u : p)))
                      }
                      onPostDeleted={(pid) =>
                        setProfilePosts((prev) => prev.filter((p) => p.id !== pid))
                      }
                      onOpenProfile={openProfile}
                      onHashtagClick={(tag) => {
                        setActiveHashtag(tag.toLowerCase());
                        setActiveView('home');
                      }}
                      onReport={(type, id) => setReportTarget({ type, id })}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {activeView === 'messages' && (
            <MessagesView
              token={token}
              currentUser={me}
              initialConversationId={activeConvId}
              onOpenProfile={openProfile}
              onRefreshCounts={refreshMe}
            />
          )}

          {activeView === 'friends' && (
            <FriendsView
              token={token}
              onOpenProfile={openProfile}
              onMessageUser={handleMessageUser}
              onRefreshCounts={refreshMe}
            />
          )}

          {activeView === 'notifications' && (
            <NotificationsView
              token={token}
              onOpenProfile={openProfile}
              onRefreshCounts={refreshMe}
            />
          )}

          {activeView === 'dashboard' && (
            <CreatorDashboardView token={token} onNavigateWebsite={onNavigateWebsite} />
          )}

          {activeView === 'music' && <MusicHubView onNavigateWebsite={onNavigateWebsite} />}

          {(activeView === 'groups' ||
            activeView === 'pages' ||
            activeView === 'events' ||
            activeView === 'marketplace') && (
            <CommunityHubView
              mode={activeView}
              token={token}
              onMessageUser={handleMessageUser}
              onReport={(type, id) => setReportTarget({ type, id })}
            />
          )}

          {activeView === 'search' && (
            <SearchView
              token={token}
              onOpenProfile={openProfile}
              onSelectHashtag={(tag) => {
                setActiveHashtag(tag.toLowerCase());
                setActiveView('home');
              }}
            />
          )}

          {activeView === 'menu' && (
            <MenuGridView
              profile={me}
              onSelectView={(v) => {
                if (v === 'profile') openMyProfile();
                else setActiveView(v as SocialViewId);
              }}
              onEditProfile={() => setShowEditProfile(true)}
              onNavigateWebsite={onNavigateWebsite}
              onLogout={handleLogout}
            />
          )}
        </main>

        {/* Desktop Right Rail */}
        <aside className="hidden lg:block space-y-4 sticky top-[72px] self-start">
          <section className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#25F4EE]">
              <Flame className="w-4 h-4" /> Trending Hashtags
            </div>
            {trendingHashtags.length === 0 ? (
              <p className="text-xs text-white/45">
                Hashtags from real posts will appear here automatically.
              </p>
            ) : (
              <div className="space-y-1.5">
                {trendingHashtags.map((t) => (
                  <button
                    key={t.tag}
                    type="button"
                    onClick={() => {
                      setActiveHashtag(t.tag);
                      setActiveView('home');
                    }}
                    className="w-full flex items-center justify-between text-xs py-1.5 hover:text-[#25F4EE] transition-colors"
                  >
                    <span className="font-semibold">#{t.tag}</span>
                    <span className="font-mono text-white/45 tabular-nums">{t.count} posts</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          <section className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-[#25F4EE] inline-flex items-center gap-1.5">
                <Music2 className="w-4 h-4" /> Live Sounds
              </span>
              <button
                type="button"
                onClick={() => setActiveView('music')}
                className="text-[11px] text-white/55 hover:text-white"
              >
                See all
              </button>
            </div>
            {liveCampaigns.length === 0 ? (
              <p className="text-xs text-white/45">
                No active sound campaigns published yet.
              </p>
            ) : (
              <div className="space-y-2">
                {liveCampaigns.map((c) => (
                  <a
                    key={c.id}
                    href={c.soundUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-xl bg-black border border-white/10 hover:border-[#25F4EE]/45 p-2.5 transition-colors"
                  >
                    <p className="text-xs font-semibold text-white truncate">{c.title}</p>
                    <p className="text-[11px] font-mono text-[#25F4EE]">
                      {c.artistStageName} · ${Number(c.prizePoolUsd || 0).toLocaleString()}
                    </p>
                  </a>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>

      {/* Mobile 5-Tab Bottom Navigation Bar (≥44px touch targets, compact height) */}
      <nav
        aria-label="Social navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-16 bg-[#000000]/95 backdrop-blur-md border-t border-white/12 grid grid-cols-5 items-center pb-[env(safe-area-inset-bottom)]"
      >
        <button
          type="button"
          onClick={() => {
            setActiveHashtag(null);
            setActiveView('home');
          }}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10px] font-medium ${
            activeView === 'home' ? 'text-[#25F4EE]' : 'text-white/60'
          }`}
        >
          <Home className="w-5 h-5" />
          Home
        </button>

        <button
          type="button"
          onClick={() => setActiveView('friends')}
          className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10px] font-medium ${
            activeView === 'friends' ? 'text-[#25F4EE]' : 'text-white/60'
          }`}
        >
          <Users className="w-5 h-5" />
          Friends
          {counts.pendingFriendRequests > 0 && (
            <span className="absolute top-1.5 right-[22%] w-2 h-2 rounded-full bg-[#FE2C55]" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowCreatePost(true)}
          aria-label="Create post"
          className="flex items-center justify-center min-h-[48px]"
        >
          <span className="w-11 h-9 rounded-xl bg-[#25F4EE] text-black flex items-center justify-center shadow-lg">
            <Plus className="w-5 h-5" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveView('notifications')}
          className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10px] font-medium ${
            activeView === 'notifications' ? 'text-[#25F4EE]' : 'text-white/60'
          }`}
        >
          <Bell className="w-5 h-5" />
          Alerts
          {counts.unreadNotifications > 0 && (
            <span className="absolute top-1.5 right-[22%] w-2 h-2 rounded-full bg-[#FE2C55]" />
          )}
        </button>

        <button
          type="button"
          onClick={openMyProfile}
          className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] text-[10px] font-medium ${
            activeView === 'profile' ? 'text-[#25F4EE]' : 'text-white/60'
          }`}
        >
          <User className="w-5 h-5" />
          Profile
        </button>
      </nav>

      {/* Modals */}
      {showCreatePost && (
        <CreatePostModal
          token={token}
          onClose={() => setShowCreatePost(false)}
          onCreated={(newPost) => {
            setPosts((prev) => [newPost, ...prev]);
            refreshMe();
          }}
        />
      )}
      {showCreateStory && (
        <CreateStoryModal
          token={token}
          onClose={() => setShowCreateStory(false)}
          onCreated={loadStories}
        />
      )}
      {viewingStory && (
        <StoryViewerModal
          story={viewingStory}
          currentUserId={me.id}
          token={token}
          onClose={() => setViewingStory(null)}
          onDeleted={loadStories}
        />
      )}
      {showEditProfile && (
        <EditProfileModal
          profile={me}
          token={token}
          onClose={() => setShowEditProfile(false)}
          onUpdated={(updated) => {
            setMe(updated);
            if (viewedProfile?.id === updated.id) setViewedProfile(updated);
          }}
          onAccountDeleted={() => {
            onAuthToken(null);
            setMe(null);
            setShowEditProfile(false);
          }}
        />
      )}
      {reportTarget && (
        <ReportModal
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          token={token}
          onClose={() => setReportTarget(null)}
        />
      )}
    </div>
  );
}
