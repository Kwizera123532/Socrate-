export type SocialRole =
  | 'user'
  | 'creator'
  | 'verified_artist'
  | 'support'
  | 'moderator'
  | 'admin'
  | 'super_admin';

export type SocialVisibility = 'public' | 'friends' | 'private';
export type SocialReactionType = 'like' | 'love' | 'fire' | 'clap' | 'wow';

export interface SocialMusicLink {
  platform: string;
  title: string;
  url: string;
}

export interface SocialPrivacySettings {
  profileVisibility: SocialVisibility;
  messagePolicy: 'everyone' | 'friends';
  showOnlineStatus: boolean;
}

export interface SocialNotificationPrefs {
  messages: boolean;
  friendRequests: boolean;
  comments: boolean;
  reactions: boolean;
  followers: boolean;
  groupUpdates: boolean;
  opportunities: boolean;
}

export interface SocialProfile {
  id: string;
  username: string;
  displayName: string;
  email?: string;
  emailVerified?: boolean;
  role: SocialRole;
  accountStatus?: 'active' | 'suspended' | 'banned';
  isVerified: boolean;
  avatarUrl?: string;
  coverUrl?: string;
  bio: string;
  location: string;
  website: string;
  musicLinks: SocialMusicLink[];
  socialLinks: Record<string, string>;
  privacySettings?: SocialPrivacySettings;
  notificationPrefs?: SocialNotificationPrefs;
  noteText?: string;
  noteExpiresAt?: string;
  isOnline: boolean;
  followersCount: number;
  followingCount: number;
  friendsCount: number;
  postsCount: number;
  isFollowing: boolean;
  isFriend: boolean;
  friendRequestStatus: 'none' | 'sent' | 'received';
  mutualFriendsCount: number;
  createdAt: string;
}

export interface SocialPostMedia {
  id: string;
  type: 'image' | 'video' | 'audio';
  url: string;
  thumbnailUrl?: string;
  caption?: string;
}

export interface SocialPost {
  id: string;
  authorId: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
    isVerified: boolean;
    role: SocialRole;
  };
  content: string;
  media: SocialPostMedia[];
  visibility: SocialVisibility;
  hashtags: string[];
  mentions: string[];
  groupId?: string;
  groupName?: string;
  pageId?: string;
  pageName?: string;
  musicLink?: SocialMusicLink;
  reactionCounts: Record<string, number>;
  totalReactions: number;
  myReaction: SocialReactionType | null;
  isSaved: boolean;
  commentsCount: number;
  sharesCount: number;
  viewsCount: number;
  editedAt?: string;
  createdAt: string;
}

export interface SocialComment {
  id: string;
  postId: string;
  parentId?: string;
  authorId: string;
  author: {
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
    isVerified: boolean;
  };
  content: string;
  reactionsCount: number;
  myReaction: SocialReactionType | null;
  createdAt: string;
}

export interface SocialStory {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorAvatarUrl?: string;
  authorIsVerified: boolean;
  type: 'image' | 'video' | 'text';
  mediaUrl?: string;
  caption: string;
  bgColor: string;
  privacy: 'public' | 'friends';
  viewsCount: number;
  hasViewed: boolean;
  expiresAt: string;
  createdAt: string;
}

export interface SocialFriendRequestItem {
  requestId: string;
  createdAt: string;
  user: SocialProfile;
}

export interface SocialConversationSummary {
  id: string;
  type: 'direct' | 'group';
  title: string;
  members: Array<{
    id: string;
    username: string;
    displayName: string;
    avatarUrl?: string;
    isVerified: boolean;
    isOnline: boolean;
  }>;
  lastMessage: {
    id: string;
    senderId: string;
    content: string;
    createdAt: string;
  } | null;
  unreadCount: number;
  updatedAt: string;
}

export interface SocialNotePreview {
  id: string;
  displayName: string;
  username: string;
  avatarUrl?: string;
  noteText?: string;
  isOnline: boolean;
}

export interface SocialMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName: string;
  senderAvatarUrl?: string;
  content: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'audio';
  reactions: Record<string, string>;
  createdAt: string;
}

export interface SocialNotification {
  id: string;
  userId: string;
  actorId?: string;
  actorName?: string;
  actorUsername?: string;
  actorAvatarUrl?: string;
  type: string;
  targetType?: string;
  targetId?: string;
  message: string;
  readAt?: string;
  createdAt: string;
}

export interface SocialGroup {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  privacy: 'public' | 'private' | 'invite';
  coverUrl?: string;
  rules: string;
  creatorId: string;
  membersCount: number;
  postsCount?: number;
  isMember: boolean;
  isAdmin?: boolean;
  createdAt: string;
}

export interface SocialPage {
  id: string;
  slug: string;
  name: string;
  category: 'artist' | 'label' | 'brand' | 'event' | 'business' | 'creator';
  bio: string;
  avatarUrl?: string;
  coverUrl?: string;
  website: string;
  isVerified: boolean;
  followersCount: number;
  isFollowing: boolean;
  isAdmin?: boolean;
  createdAt: string;
}

export interface SocialEvent {
  id: string;
  hostId: string;
  hostName?: string;
  title: string;
  description: string;
  coverUrl?: string;
  location: string;
  isOnline: boolean;
  startsAt: string;
  visibility: SocialVisibility;
  goingCount?: number;
  interestedCount?: number;
  myRsvp?: 'going' | 'interested' | null;
}

export interface SocialListing {
  id: string;
  sellerId: string;
  sellerName?: string;
  sellerUsername?: string;
  sellerAvatarUrl?: string;
  title: string;
  description: string;
  priceUsd: number;
  currency: string;
  category: string;
  condition: 'new' | 'used' | 'service';
  location: string;
  images: string[];
  status: 'active' | 'sold' | 'removed';
  isMine?: boolean;
  createdAt: string;
}

export interface SocialMusicCampaign {
  id: string;
  referenceId: string;
  artistStageName: string;
  artistHandle?: string;
  title: string;
  soundTitle: string;
  soundUrl: string;
  coverImageUrl?: string;
  accentColor: string;
  prizePoolUsd: number;
  endsAt: string;
  requirements: string;
  status: string;
}

export interface SocialDashboardStats {
  postsCount: number;
  totalViews: number;
  totalInteractions: number;
  totalReactions: number;
  totalComments: number;
  totalShares: number;
  followersCount: number;
  friendsCount: number;
  activeStoriesCount: number;
  recentPost: SocialPost | null;
  recentComments: Array<{
    id: string;
    postId: string;
    content: string;
    authorName: string;
    authorUsername: string;
    authorAvatarUrl?: string;
    createdAt: string;
  }>;
  monetizationEligible: boolean;
}

export interface SocialUnreadCounts {
  unreadNotifications: number;
  pendingFriendRequests: number;
  unreadMessages: number;
}

export function formatRelativeTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(1, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}
