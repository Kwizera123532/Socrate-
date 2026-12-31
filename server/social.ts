export const SETTING_KEY_SOCIAL = 'vybz_social_state';

export type SocialRole =
  | 'user'
  | 'creator'
  | 'verified_artist'
  | 'support'
  | 'moderator'
  | 'admin'
  | 'super_admin';

export type SocialAccountStatus = 'active' | 'suspended' | 'banned';
export type SocialVisibility = 'public' | 'friends' | 'private';
export type SocialReactionType = 'like' | 'love' | 'fire' | 'clap' | 'wow';
export type SocialMediaType = 'image' | 'video' | 'audio';
export type SocialGroupPrivacy = 'public' | 'private' | 'invite';
export type SocialPageCategory = 'artist' | 'label' | 'brand' | 'event' | 'business' | 'creator';
export type SocialReportTarget = 'user' | 'post' | 'comment' | 'message' | 'group' | 'page' | 'listing';
export type SocialReportStatus = 'open' | 'reviewed' | 'actioned' | 'dismissed';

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

export interface SocialMusicLink {
  platform: string;
  title: string;
  url: string;
}

export interface SocialUserRecord {
  id: string;
  username: string;
  email: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
  role: SocialRole;
  accountStatus: SocialAccountStatus;
  emailVerified: boolean;
  isVerified: boolean;
  avatarUrl?: string;
  coverUrl?: string;
  bio: string;
  location: string;
  website: string;
  musicLinks: SocialMusicLink[];
  socialLinks: Record<string, string>;
  privacySettings: SocialPrivacySettings;
  notificationPrefs: SocialNotificationPrefs;
  tokenVersion: number;
  noteText?: string;
  noteExpiresAt?: string;
  lastActiveAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface SocialPostMedia {
  id: string;
  type: SocialMediaType;
  url: string;
  thumbnailUrl?: string;
  caption?: string;
}

export interface SocialPostRecord {
  id: string;
  authorId: string;
  content: string;
  media: SocialPostMedia[];
  visibility: SocialVisibility;
  hashtags: string[];
  mentions: string[];
  groupId?: string;
  pageId?: string;
  musicLink?: SocialMusicLink;
  reactions: Record<string, SocialReactionType>;
  savedBy: string[];
  sharesCount: number;
  viewsCount: number;
  isRemoved?: boolean;
  editedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SocialCommentRecord {
  id: string;
  postId: string;
  authorId: string;
  parentId?: string;
  content: string;
  reactions: Record<string, SocialReactionType>;
  isRemoved?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SocialStoryRecord {
  id: string;
  authorId: string;
  type: 'image' | 'video' | 'text';
  mediaUrl?: string;
  caption: string;
  bgColor: string;
  privacy: 'public' | 'friends';
  views: Record<string, { viewedAt: string; reaction?: string }>;
  expiresAt: string;
  createdAt: string;
}

export interface SocialFriendRequestRecord {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: string;
  updatedAt: string;
}

export interface SocialFriendshipRecord {
  userA: string;
  userB: string;
  createdAt: string;
}

export interface SocialFollowRecord {
  followerId: string;
  followingId: string;
  createdAt: string;
}

export interface SocialBlockRecord {
  blockerId: string;
  blockedId: string;
  createdAt: string;
}

export interface SocialConversationRecord {
  id: string;
  type: 'direct' | 'group';
  title?: string;
  memberIds: string[];
  adminIds: string[];
  createdBy: string;
  lastReadAt: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface SocialMessageRecord {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  mediaUrl?: string;
  mediaType?: SocialMediaType;
  reactions: Record<string, string>;
  deletedAt?: string;
  createdAt: string;
}

export interface SocialNotificationRecord {
  id: string;
  userId: string;
  actorId?: string;
  type:
    | 'friend_request'
    | 'friend_accepted'
    | 'follow'
    | 'reaction'
    | 'comment'
    | 'mention'
    | 'message'
    | 'group_invite'
    | 'page_update'
    | 'opportunity'
    | 'moderation';
  targetType?: string;
  targetId?: string;
  message: string;
  readAt?: string;
  createdAt: string;
}

export interface SocialGroupRecord {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  privacy: SocialGroupPrivacy;
  coverUrl?: string;
  rules: string;
  creatorId: string;
  memberIds: string[];
  moderatorIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SocialPageRecord {
  id: string;
  slug: string;
  name: string;
  category: SocialPageCategory;
  bio: string;
  avatarUrl?: string;
  coverUrl?: string;
  website: string;
  isVerified: boolean;
  ownerId: string;
  adminIds: string[];
  followerIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SocialEventRecord {
  id: string;
  hostId: string;
  title: string;
  description: string;
  coverUrl?: string;
  location: string;
  isOnline: boolean;
  startsAt: string;
  endsAt?: string;
  visibility: SocialVisibility;
  goingIds: string[];
  interestedIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface SocialMarketplaceListingRecord {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  priceUsd: number;
  currency: string;
  category: string;
  condition: 'new' | 'used' | 'service';
  location: string;
  images: string[];
  status: 'active' | 'sold' | 'removed';
  createdAt: string;
  updatedAt: string;
}

export interface SocialReportRecord {
  id: string;
  reporterId: string;
  targetType: SocialReportTarget;
  targetId: string;
  reason: string;
  details: string;
  status: SocialReportStatus;
  reviewedBy?: string;
  resolutionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SocialAuditLogRecord {
  id: string;
  actorId: string;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface SocialPasswordResetRecord {
  id: string;
  userId: string;
  email: string;
  codeHash: string;
  expiresAt: string;
  attempts: number;
  usedAt?: string;
  createdAt: string;
}

export interface SocialState {
  schemaVersion: number;
  users: SocialUserRecord[];
  posts: SocialPostRecord[];
  comments: SocialCommentRecord[];
  stories: SocialStoryRecord[];
  friendRequests: SocialFriendRequestRecord[];
  friendships: SocialFriendshipRecord[];
  follows: SocialFollowRecord[];
  blocks: SocialBlockRecord[];
  conversations: SocialConversationRecord[];
  messages: SocialMessageRecord[];
  notifications: SocialNotificationRecord[];
  groups: SocialGroupRecord[];
  pages: SocialPageRecord[];
  events: SocialEventRecord[];
  listings: SocialMarketplaceListingRecord[];
  reports: SocialReportRecord[];
  auditLogs: SocialAuditLogRecord[];
  passwordResets: SocialPasswordResetRecord[];
}

export const EMPTY_SOCIAL_STATE: SocialState = {
  schemaVersion: 1,
  users: [],
  posts: [],
  comments: [],
  stories: [],
  friendRequests: [],
  friendships: [],
  follows: [],
  blocks: [],
  conversations: [],
  messages: [],
  notifications: [],
  groups: [],
  pages: [],
  events: [],
  listings: [],
  reports: [],
  auditLogs: [],
  passwordResets: [],
};

export const SOCIAL_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const SOCIAL_USERNAME_REGEX = /^[a-z0-9._]{3,30}$/;

export const DEFAULT_PRIVACY_SETTINGS: SocialPrivacySettings = {
  profileVisibility: 'public',
  messagePolicy: 'everyone',
  showOnlineStatus: true,
};

export const DEFAULT_NOTIFICATION_PREFS: SocialNotificationPrefs = {
  messages: true,
  friendRequests: true,
  comments: true,
  reactions: true,
  followers: true,
  groupUpdates: true,
  opportunities: true,
};

export function normalizeSocialState(raw: unknown): SocialState {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_SOCIAL_STATE };
  }
  const obj = raw as Partial<SocialState>;
  return {
    schemaVersion: 1,
    users: Array.isArray(obj.users) ? obj.users : [],
    posts: Array.isArray(obj.posts) ? obj.posts : [],
    comments: Array.isArray(obj.comments) ? obj.comments : [],
    stories: Array.isArray(obj.stories) ? obj.stories : [],
    friendRequests: Array.isArray(obj.friendRequests) ? obj.friendRequests : [],
    friendships: Array.isArray(obj.friendships) ? obj.friendships : [],
    follows: Array.isArray(obj.follows) ? obj.follows : [],
    blocks: Array.isArray(obj.blocks) ? obj.blocks : [],
    conversations: Array.isArray(obj.conversations) ? obj.conversations : [],
    messages: Array.isArray(obj.messages) ? obj.messages : [],
    notifications: Array.isArray(obj.notifications) ? obj.notifications : [],
    groups: Array.isArray(obj.groups) ? obj.groups : [],
    pages: Array.isArray(obj.pages) ? obj.pages : [],
    events: Array.isArray(obj.events) ? obj.events : [],
    listings: Array.isArray(obj.listings) ? obj.listings : [],
    reports: Array.isArray(obj.reports) ? obj.reports : [],
    auditLogs: Array.isArray(obj.auditLogs) ? obj.auditLogs : [],
    passwordResets: Array.isArray(obj.passwordResets) ? obj.passwordResets : [],
  };
}

export function makeSocialId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}_${rand}`;
}

export function socialCleanText(val: unknown, maxLen = 1000): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

export function sanitizeSafeMediaUrl(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim().slice(0, 1000);
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function makeSocialSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'vybz'}-${suffix}`;
}

export function extractHashtags(text: string): string[] {
  const matches = text.match(/#[a-zA-Z0-9_]{2,40}/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase()))).slice(0, 12);
}

export function extractMentions(text: string): string[] {
  const matches = text.match(/@[a-zA-Z0-9._]{3,30}/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(1).toLowerCase()))).slice(0, 12);
}

export function canonicalPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

export function isBlockedBetween(state: SocialState, userA: string, userB: string): boolean {
  return state.blocks.some(
    (b) =>
      (b.blockerId === userA && b.blockedId === userB) ||
      (b.blockerId === userB && b.blockedId === userA),
  );
}

export function areFriends(state: SocialState, userA: string, userB: string): boolean {
  const [x, y] = canonicalPair(userA, userB);
  return state.friendships.some((f) => f.userA === x && f.userB === y);
}

export function getFriendIds(state: SocialState, userId: string): Set<string> {
  const ids = new Set<string>();
  for (const f of state.friendships) {
    if (f.userA === userId) ids.add(f.userB);
    else if (f.userB === userId) ids.add(f.userA);
  }
  return ids;
}

export function isModeratorRole(role?: SocialRole): boolean {
  return role === 'moderator' || role === 'admin' || role === 'super_admin' || role === 'support';
}

export interface SocialPublicProfile {
  id: string;
  username: string;
  displayName: string;
  role: SocialRole;
  isVerified: boolean;
  avatarUrl?: string;
  coverUrl?: string;
  bio: string;
  location: string;
  website: string;
  musicLinks: SocialMusicLink[];
  socialLinks: Record<string, string>;
  noteText?: string;
  noteExpiresAt?: string;
  lastActiveAt?: string;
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

export function toPublicSocialProfile(
  user: SocialUserRecord,
  viewerId: string,
  state: SocialState,
): SocialPublicProfile {
  const viewerFriends = getFriendIds(state, viewerId);
  const targetFriends = getFriendIds(state, user.id);
  let mutualFriendsCount = 0;
  if (viewerId !== user.id) {
    for (const fid of targetFriends) {
      if (viewerFriends.has(fid)) mutualFriendsCount += 1;
    }
  }
  const nowMs = Date.now();
  const lastActiveMs = Date.parse(user.lastActiveAt || '');
  const isOnline =
    user.privacySettings?.showOnlineStatus !== false &&
    Number.isFinite(lastActiveMs) &&
    nowMs - lastActiveMs < 5 * 60 * 1000;
  const noteValid =
    user.noteText && user.noteExpiresAt && Date.parse(user.noteExpiresAt) > nowMs;

  let friendRequestStatus: 'none' | 'sent' | 'received' = 'none';
  if (viewerId !== user.id) {
    const sent = state.friendRequests.find(
      (r) => r.fromUserId === viewerId && r.toUserId === user.id && r.status === 'pending',
    );
    const recv = state.friendRequests.find(
      (r) => r.fromUserId === user.id && r.toUserId === viewerId && r.status === 'pending',
    );
    if (sent) friendRequestStatus = 'sent';
    else if (recv) friendRequestStatus = 'received';
  }

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    isVerified: user.isVerified,
    avatarUrl: user.avatarUrl,
    coverUrl: user.coverUrl,
    bio: user.bio,
    location: user.location,
    website: user.website,
    musicLinks: user.musicLinks || [],
    socialLinks: user.socialLinks || {},
    noteText: noteValid ? user.noteText : undefined,
    noteExpiresAt: noteValid ? user.noteExpiresAt : undefined,
    lastActiveAt: user.privacySettings?.showOnlineStatus !== false ? user.lastActiveAt : undefined,
    isOnline,
    followersCount: state.follows.filter((f) => f.followingId === user.id).length,
    followingCount: state.follows.filter((f) => f.followerId === user.id).length,
    friendsCount: targetFriends.size,
    postsCount: state.posts.filter((p) => p.authorId === user.id && !p.isRemoved).length,
    isFollowing: state.follows.some((f) => f.followerId === viewerId && f.followingId === user.id),
    isFriend: viewerId !== user.id && viewerFriends.has(user.id),
    friendRequestStatus,
    mutualFriendsCount,
    createdAt: user.createdAt,
  };
}

export function toOwnSocialProfile(user: SocialUserRecord, state: SocialState) {
  return {
    ...toPublicSocialProfile(user, user.id, state),
    email: user.email,
    emailVerified: user.emailVerified,
    accountStatus: user.accountStatus,
    privacySettings: user.privacySettings || DEFAULT_PRIVACY_SETTINGS,
    notificationPrefs: user.notificationPrefs || DEFAULT_NOTIFICATION_PREFS,
  };
}

export function pushSocialNotification(
  state: SocialState,
  input: Omit<SocialNotificationRecord, 'id' | 'createdAt'>,
): void {
  if (!input.userId || (input.actorId && input.actorId === input.userId)) return;
  const recipient = state.users.find((u) => u.id === input.userId);
  if (!recipient || recipient.accountStatus !== 'active') return;
  const prefs = recipient.notificationPrefs || DEFAULT_NOTIFICATION_PREFS;
  if (input.type === 'message' && !prefs.messages) return;
  if ((input.type === 'friend_request' || input.type === 'friend_accepted') && !prefs.friendRequests) return;
  if (input.type === 'comment' && !prefs.comments) return;
  if (input.type === 'reaction' && !prefs.reactions) return;
  if (input.type === 'follow' && !prefs.followers) return;
  if (input.type === 'group_invite' && !prefs.groupUpdates) return;
  if (input.type === 'opportunity' && !prefs.opportunities) return;

  state.notifications.unshift({
    ...input,
    id: makeSocialId('ntf'),
    createdAt: new Date().toISOString(),
  });
  // Keep bounded for healthy JSON payload sizes
  if (state.notifications.length > 2000) {
    state.notifications = state.notifications.slice(0, 2000);
  }
}

export function pushSocialAuditLog(
  state: SocialState,
  input: Omit<SocialAuditLogRecord, 'id' | 'createdAt'>,
): void {
  state.auditLogs.unshift({
    ...input,
    id: makeSocialId('aud'),
    createdAt: new Date().toISOString(),
  });
  if (state.auditLogs.length > 1000) {
    state.auditLogs = state.auditLogs.slice(0, 1000);
  }
}

export function canViewPost(post: SocialPostRecord, viewerId: string, state: SocialState): boolean {
  if (post.isRemoved) return false;
  if (post.authorId === viewerId) return true;
  if (isBlockedBetween(state, viewerId, post.authorId)) return false;
  if (post.groupId) {
    const grp = state.groups.find((g) => g.id === post.groupId);
    if (!grp) return false;
    if (grp.privacy !== 'public' && !grp.memberIds.includes(viewerId)) return false;
  }
  if (post.visibility === 'public') return true;
  if (post.visibility === 'friends') return areFriends(state, viewerId, post.authorId);
  return false;
}

export function enrichSocialPost(post: SocialPostRecord, viewerId: string, state: SocialState) {
  const author = state.users.find((u) => u.id === post.authorId);
  const group = post.groupId ? state.groups.find((g) => g.id === post.groupId) : undefined;
  const page = post.pageId ? state.pages.find((p) => p.id === post.pageId) : undefined;
  const reactionCounts: Record<string, number> = {};
  let totalReactions = 0;
  for (const val of Object.values(post.reactions || {})) {
    reactionCounts[val] = (reactionCounts[val] || 0) + 1;
    totalReactions += 1;
  }
  const commentsCount = state.comments.filter((c) => c.postId === post.id && !c.isRemoved).length;
  return {
    id: post.id,
    authorId: post.authorId,
    author: author
      ? {
          id: author.id,
          username: author.username,
          displayName: author.displayName,
          avatarUrl: author.avatarUrl,
          isVerified: author.isVerified,
          role: author.role,
        }
      : {
          id: post.authorId,
          username: 'deleted',
          displayName: 'VYBZ Member',
          isVerified: false,
          role: 'user' as SocialRole,
        },
    content: post.content,
    media: post.media || [],
    visibility: post.visibility,
    hashtags: post.hashtags || [],
    mentions: post.mentions || [],
    groupId: post.groupId,
    groupName: group?.name,
    pageId: post.pageId,
    pageName: page?.name,
    musicLink: post.musicLink,
    reactionCounts,
    totalReactions,
    myReaction: post.reactions?.[viewerId] || null,
    isSaved: (post.savedBy || []).includes(viewerId),
    commentsCount,
    sharesCount: post.sharesCount || 0,
    viewsCount: post.viewsCount || 0,
    editedAt: post.editedAt,
    createdAt: post.createdAt,
  };
}
