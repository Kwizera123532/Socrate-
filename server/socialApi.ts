import {
  areFriends,
  canonicalPair,
  canViewPost,
  DEFAULT_NOTIFICATION_PREFS,
  DEFAULT_PRIVACY_SETTINGS,
  EMPTY_SOCIAL_STATE,
  enrichSocialPost,
  extractHashtags,
  extractMentions,
  getFriendIds,
  isBlockedBetween,
  isModeratorRole,
  makeSocialId,
  makeSocialSlug,
  normalizeSocialState,
  pushSocialAuditLog,
  pushSocialNotification,
  sanitizeSafeMediaUrl,
  SOCIAL_EMAIL_REGEX,
  SOCIAL_USERNAME_REGEX,
  socialCleanText,
  SocialGroupPrivacy,
  SocialMediaType,
  SocialPageCategory,
  SocialPostMedia,
  SocialReactionType,
  SocialReportStatus,
  SocialReportTarget,
  SocialRole,
  SocialState,
  SocialUserRecord,
  SocialVisibility,
  toOwnSocialProfile,
  toPublicSocialProfile,
} from './social.js';

export interface SocialTokenPayload {
  sub: string;
  role: 'social' | 'admin' | 'creator' | 'artist';
  email: string;
  name: string;
  ver?: number;
  exp?: number;
}

export interface SocialSoundCampaignSummary {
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

export interface SocialApiDeps {
  loadState: () => Promise<SocialState>;
  saveState: (state: SocialState) => Promise<void>;
  loadSoundCampaigns: () => Promise<SocialSoundCampaignSummary[]>;
  hashPassword: (password: string) => { hash: string; salt: string };
  verifyPassword: (password: string, hash: string, salt: string) => Promise<boolean> | boolean;
  signToken: (payload: { sub: string; role: 'social'; email: string; name: string; ver: number }) => Promise<string> | string;
  verifyToken: (token: string) => Promise<SocialTokenPayload | null> | SocialTokenPayload | null;
  sha256Hex: (input: string) => Promise<string>;
}

export interface SocialApiResult {
  status: number;
  body: Record<string, unknown>;
}

function ok(body: Record<string, unknown>, status = 200): SocialApiResult {
  return { status, body };
}

function err(message: string, status = 400): SocialApiResult {
  return { status, body: { error: message } };
}

function extractBearer(authHeader: string | null | undefined): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const tok = authHeader.slice(7).trim();
  return tok || null;
}

function validReaction(val: unknown): SocialReactionType | null {
  return val === 'like' || val === 'love' || val === 'fire' || val === 'clap' || val === 'wow'
    ? val
    : null;
}

function validVisibility(val: unknown): SocialVisibility {
  return val === 'friends' || val === 'private' ? val : 'public';
}

function sanitizeMusicLink(raw: unknown): { platform: string; title: string; url: string } | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const url = sanitizeSafeMediaUrl(obj.url);
  if (!url) return undefined;
  return {
    platform: socialCleanText(obj.platform, 40) || 'Music',
    title: socialCleanText(obj.title, 120) || 'Track Link',
    url,
  };
}

function buildUserDashboardStats(user: SocialUserRecord, state: SocialState) {
  const myPosts = state.posts.filter((p) => p.authorId === user.id && !p.isRemoved);
  const myPostIds = new Set(myPosts.map((p) => p.id));
  const totalViews = myPosts.reduce((sum, p) => sum + (p.viewsCount || 0), 0);
  const totalReactions = myPosts.reduce((sum, p) => sum + Object.keys(p.reactions || {}).length, 0);
  const totalShares = myPosts.reduce((sum, p) => sum + (p.sharesCount || 0), 0);
  const totalComments = state.comments.filter((c) => myPostIds.has(c.postId) && !c.isRemoved).length;
  const followersCount = state.follows.filter((f) => f.followingId === user.id).length;
  const friendsCount = getFriendIds(state, user.id).size;
  const activeStoriesCount = state.stories.filter(
    (s) => s.authorId === user.id && Date.parse(s.expiresAt) > Date.now(),
  ).length;
  const recentComments = state.comments
    .filter((c) => myPostIds.has(c.postId) && !c.isRemoved && c.authorId !== user.id)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 6)
    .map((c) => {
      const commenter = state.users.find((u) => u.id === c.authorId);
      return {
        id: c.id,
        postId: c.postId,
        content: c.content,
        authorName: commenter?.displayName || 'VYBZ Member',
        authorUsername: commenter?.username || 'member',
        authorAvatarUrl: commenter?.avatarUrl,
        createdAt: c.createdAt,
      };
    });

  return {
    postsCount: myPosts.length,
    totalViews,
    totalInteractions: totalReactions + totalComments + totalShares,
    totalReactions,
    totalComments,
    totalShares,
    followersCount,
    friendsCount,
    activeStoriesCount,
    recentPost: myPosts.length > 0 ? enrichSocialPost(myPosts[0], user.id, state) : null,
    recentComments,
    monetizationEligible: user.role === 'creator' || user.role === 'verified_artist',
  };
}

function getUnreadCounts(userId: string, state: SocialState) {
  const unreadNotifications = state.notifications.filter((n) => n.userId === userId && !n.readAt).length;
  const pendingFriendRequests = state.friendRequests.filter(
    (r) => r.toUserId === userId && r.status === 'pending',
  ).length;
  let unreadMessages = 0;
  for (const conv of state.conversations) {
    if (!conv.memberIds.includes(userId)) continue;
    const lastReadMs = Date.parse(conv.lastReadAt?.[userId] || '') || 0;
    unreadMessages += state.messages.filter(
      (m) =>
        m.conversationId === conv.id &&
        m.senderId !== userId &&
        !m.deletedAt &&
        Date.parse(m.createdAt) > lastReadMs,
    ).length;
  }
  return { unreadNotifications, pendingFriendRequests, unreadMessages };
}

export async function handleSocialApiRequest(params: {
  method: string;
  pathname: string;
  query: URLSearchParams;
  body: Record<string, unknown>;
  authHeader: string | null | undefined;
  deps: SocialApiDeps;
}): Promise<SocialApiResult | null> {
  const { method, pathname, query, body, authHeader, deps } = params;
  const isSocialPath = pathname.startsWith('/api/social/');
  const isAdminSocialPath = pathname.startsWith('/api/admin/social/');
  if (!isSocialPath && !isAdminSocialPath) return null;

  const state = normalizeSocialState(await deps.loadState());
  const nowIso = new Date().toISOString();

  // Prune expired stories lazily when reading/writing
  const pruneExpiredStories = () => {
    const nowMs = Date.now();
    state.stories = state.stories.filter((s) => Date.parse(s.expiresAt) > nowMs);
  };

  // ==================== ADMIN MODERATION ROUTES ====================
  if (isAdminSocialPath) {
    const token = extractBearer(authHeader);
    if (!token) return err('Admin authentication required.', 401);
    const payload = await deps.verifyToken(token);
    if (!payload || payload.role !== 'admin') {
      return err('Insufficient permissions for moderation action.', 403);
    }

    if (method === 'GET' && pathname === '/api/admin/social/overview') {
      pruneExpiredStories();
      const users = state.users.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        email: u.email,
        role: u.role,
        accountStatus: u.accountStatus,
        isVerified: u.isVerified,
        location: u.location,
        postsCount: state.posts.filter((p) => p.authorId === u.id && !p.isRemoved).length,
        friendsCount: getFriendIds(state, u.id).size,
        createdAt: u.createdAt,
        lastActiveAt: u.lastActiveAt,
      }));
      const reports = state.reports.slice(0, 120).map((r) => {
        const reporter = state.users.find((u) => u.id === r.reporterId);
        return {
          ...r,
          reporterName: reporter?.displayName || 'Unknown',
          reporterUsername: reporter?.username || 'unknown',
        };
      });
      return ok({
        stats: {
          totalUsers: state.users.length,
          activeUsers: state.users.filter((u) => u.accountStatus === 'active').length,
          suspendedUsers: state.users.filter((u) => u.accountStatus === 'suspended').length,
          bannedUsers: state.users.filter((u) => u.accountStatus === 'banned').length,
          totalPosts: state.posts.filter((p) => !p.isRemoved).length,
          totalStories: state.stories.length,
          totalGroups: state.groups.length,
          totalPages: state.pages.length,
          totalListings: state.listings.filter((l) => l.status === 'active').length,
          openReports: state.reports.filter((r) => r.status === 'open').length,
        },
        users,
        reports,
        groups: state.groups.slice(0, 80).map((g) => ({
          id: g.id,
          name: g.name,
          category: g.category,
          privacy: g.privacy,
          membersCount: g.memberIds.length,
          createdAt: g.createdAt,
        })),
        pages: state.pages.slice(0, 80).map((p) => ({
          id: p.id,
          name: p.name,
          category: p.category,
          isVerified: p.isVerified,
          followersCount: p.followerIds.length,
          createdAt: p.createdAt,
        })),
        auditLogs: state.auditLogs.slice(0, 80),
      });
    }

    if (method === 'PATCH' && pathname.startsWith('/api/admin/social/users/')) {
      const targetId = decodeURIComponent(pathname.slice('/api/admin/social/users/'.length));
      const target = state.users.find((u) => u.id === targetId);
      if (!target) return err('Social user not found.', 404);

      const allowedRoles: SocialRole[] = [
        'user',
        'creator',
        'verified_artist',
        'support',
        'moderator',
        'admin',
        'super_admin',
      ];
      if (typeof body.role === 'string' && allowedRoles.includes(body.role as SocialRole)) {
        target.role = body.role as SocialRole;
      }
      if (
        body.accountStatus === 'active' ||
        body.accountStatus === 'suspended' ||
        body.accountStatus === 'banned'
      ) {
        target.accountStatus = body.accountStatus;
        if (body.accountStatus !== 'active') {
          target.tokenVersion = (target.tokenVersion || 1) + 1;
        }
      }
      if (typeof body.isVerified === 'boolean') {
        target.isVerified = body.isVerified;
      }
      target.updatedAt = nowIso;
      pushSocialAuditLog(state, {
        actorId: payload.sub,
        actorRole: payload.role,
        action: 'update_user',
        targetType: 'user',
        targetId: target.id,
        details: {
          role: target.role,
          accountStatus: target.accountStatus,
          isVerified: target.isVerified,
        },
      });
      await deps.saveState(state);
      return ok({ ok: true, user: { id: target.id, role: target.role, accountStatus: target.accountStatus, isVerified: target.isVerified } });
    }

    if (method === 'PATCH' && pathname.startsWith('/api/admin/social/reports/')) {
      const reportId = decodeURIComponent(pathname.slice('/api/admin/social/reports/'.length));
      const report = state.reports.find((r) => r.id === reportId);
      if (!report) return err('Report not found.', 404);
      const status = socialCleanText(body.status, 30) as SocialReportStatus;
      if (!['open', 'reviewed', 'actioned', 'dismissed'].includes(status)) {
        return err('Invalid report status.');
      }
      report.status = status;
      report.reviewedBy = payload.email || payload.sub;
      report.resolutionNote = socialCleanText(body.resolutionNote, 400);
      report.updatedAt = nowIso;

      if (body.removeTarget === true) {
        if (report.targetType === 'post') {
          const p = state.posts.find((x) => x.id === report.targetId);
          if (p) p.isRemoved = true;
        } else if (report.targetType === 'comment') {
          const c = state.comments.find((x) => x.id === report.targetId);
          if (c) c.isRemoved = true;
        } else if (report.targetType === 'listing') {
          const l = state.listings.find((x) => x.id === report.targetId);
          if (l) l.status = 'removed';
        }
      }

      pushSocialAuditLog(state, {
        actorId: payload.sub,
        actorRole: payload.role,
        action: `report_${status}`,
        targetType: report.targetType,
        targetId: report.targetId,
        details: { reportId: report.id, note: report.resolutionNote },
      });
      await deps.saveState(state);
      return ok({ ok: true, report });
    }

    if (method === 'DELETE' && pathname.startsWith('/api/admin/social/posts/')) {
      const postId = decodeURIComponent(pathname.slice('/api/admin/social/posts/'.length));
      const post = state.posts.find((p) => p.id === postId);
      if (!post) return err('Post not found.', 404);
      post.isRemoved = true;
      pushSocialAuditLog(state, {
        actorId: payload.sub,
        actorRole: payload.role,
        action: 'remove_post',
        targetType: 'post',
        targetId: postId,
        details: {},
      });
      await deps.saveState(state);
      return ok({ ok: true });
    }

    if (method === 'DELETE' && pathname.startsWith('/api/admin/social/groups/')) {
      const groupId = decodeURIComponent(pathname.slice('/api/admin/social/groups/'.length));
      const prevLen = state.groups.length;
      state.groups = state.groups.filter((g) => g.id !== groupId);
      if (state.groups.length === prevLen) return err('Group not found.', 404);
      pushSocialAuditLog(state, {
        actorId: payload.sub,
        actorRole: payload.role,
        action: 'delete_group',
        targetType: 'group',
        targetId: groupId,
        details: {},
      });
      await deps.saveState(state);
      return ok({ ok: true });
    }

    if (method === 'DELETE' && pathname.startsWith('/api/admin/social/pages/')) {
      const pageId = decodeURIComponent(pathname.slice('/api/admin/social/pages/'.length));
      const prevLen = state.pages.length;
      state.pages = state.pages.filter((p) => p.id !== pageId);
      if (state.pages.length === prevLen) return err('Page not found.', 404);
      pushSocialAuditLog(state, {
        actorId: payload.sub,
        actorRole: payload.role,
        action: 'delete_page',
        targetType: 'page',
        targetId: pageId,
        details: {},
      });
      await deps.saveState(state);
      return ok({ ok: true });
    }

    return err('Moderation route not found.', 404);
  }

  // ==================== PUBLIC SOCIAL AUTH ROUTES ====================
  if (method === 'POST' && pathname === '/api/social/auth/register') {
    const displayName = socialCleanText(body.displayName, 80);
    const rawUsername = socialCleanText(body.username, 30).toLowerCase().replace(/^@/, '');
    const email = socialCleanText(body.email, 160).toLowerCase();
    const password = typeof body.password === 'string' ? body.password : '';
    const location = socialCleanText(body.location, 80);

    if (displayName.length < 2) return err('Display name must be at least 2 characters.');
    if (!SOCIAL_USERNAME_REGEX.test(rawUsername)) {
      return err('Username must be 3–30 characters (lowercase letters, numbers, dots, underscores).');
    }
    if (!SOCIAL_EMAIL_REGEX.test(email)) return err('Enter a valid email address.');
    if (password.length < 8) return err('Password must be at least 8 characters.');

    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      return err('An account with this email already exists.', 409);
    }
    if (state.users.some((u) => u.username.toLowerCase() === rawUsername)) {
      return err('This username is already taken. Choose another.', 409);
    }

    const { hash, salt } = deps.hashPassword(password);
    const user: SocialUserRecord = {
      id: makeSocialId('usr'),
      username: rawUsername,
      email,
      displayName,
      passwordHash: hash,
      passwordSalt: salt,
      // Never allow privilege escalation during self-registration
      role: 'user',
      accountStatus: 'active',
      emailVerified: false,
      isVerified: false,
      bio: '',
      location,
      website: '',
      musicLinks: [],
      socialLinks: {},
      privacySettings: { ...DEFAULT_PRIVACY_SETTINGS },
      notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS },
      tokenVersion: 1,
      lastActiveAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.users.unshift(user);
    await deps.saveState(state);

    const token = await deps.signToken({
      sub: user.id,
      role: 'social',
      email: user.email,
      name: user.displayName,
      ver: user.tokenVersion,
    });

    return ok(
      {
        ok: true,
        token,
        profile: toOwnSocialProfile(user, state),
        counts: getUnreadCounts(user.id, state),
      },
      201,
    );
  }

  if (method === 'POST' && pathname === '/api/social/auth/login') {
    const identifier = socialCleanText(body.identifier || body.email, 160).toLowerCase().replace(/^@/, '');
    const password = typeof body.password === 'string' ? body.password : '';
    if (!identifier || !password) return err('Email or username and password are required.');

    const user = state.users.find(
      (u) => u.email.toLowerCase() === identifier || u.username.toLowerCase() === identifier,
    );
    if (!user) return err('Invalid credentials.', 401);
    const valid = await deps.verifyPassword(password, user.passwordHash, user.passwordSalt);
    if (!valid) return err('Invalid credentials.', 401);
    if (user.accountStatus === 'banned') {
      return err('This account has been permanently suspended for violating community guidelines.', 403);
    }
    if (user.accountStatus === 'suspended') {
      return err('This account is temporarily suspended. Contact VYBZ support.', 403);
    }

    user.lastActiveAt = nowIso;
    await deps.saveState(state);

    const token = await deps.signToken({
      sub: user.id,
      role: 'social',
      email: user.email,
      name: user.displayName,
      ver: user.tokenVersion || 1,
    });

    return ok({
      ok: true,
      token,
      profile: toOwnSocialProfile(user, state),
      counts: getUnreadCounts(user.id, state),
    });
  }

  if (method === 'POST' && pathname === '/api/social/auth/forgot-password') {
    const email = socialCleanText(body.email, 160).toLowerCase();
    if (!SOCIAL_EMAIL_REGEX.test(email)) return err('Enter a valid email address.');
    const user = state.users.find((u) => u.email.toLowerCase() === email);
    if (user) {
      const code = String(Math.floor(100000 + Math.random() * 900000));
      const codeHash = await deps.sha256Hex(`${user.id}:${code}`);
      state.passwordResets = state.passwordResets.filter((r) => r.userId !== user.id);
      state.passwordResets.unshift({
        id: makeSocialId('rst'),
        userId: user.id,
        email: user.email,
        codeHash,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        attempts: 0,
        createdAt: nowIso,
      });
      await deps.saveState(state);
    }
    // Always return non-enumerating success message (no secret code leaked!)
    return ok({
      ok: true,
      message:
        'If an account exists with this email, a reset request has been logged. Contact VYBZ support if your deployment has no transactional email provider configured yet.',
    });
  }

  if (method === 'POST' && pathname === '/api/social/auth/reset-password') {
    const email = socialCleanText(body.email, 160).toLowerCase();
    const code = socialCleanText(body.code, 12);
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    if (!SOCIAL_EMAIL_REGEX.test(email) || code.length !== 6 || newPassword.length < 8) {
      return err('Valid email, 6-digit code, and new password (8+ chars) are required.');
    }
    const reset = state.passwordResets.find(
      (r) => r.email.toLowerCase() === email && !r.usedAt && Date.parse(r.expiresAt) > Date.now(),
    );
    if (!reset || reset.attempts >= 5) return err('Invalid or expired verification code.', 400);
    reset.attempts += 1;
    const expectedHash = await deps.sha256Hex(`${reset.userId}:${code}`);
    if (reset.codeHash !== expectedHash) {
      await deps.saveState(state);
      return err('Invalid verification code.', 400);
    }
    const user = state.users.find((u) => u.id === reset.userId);
    if (!user) return err('Account not found.', 404);
    const { hash, salt } = deps.hashPassword(newPassword);
    user.passwordHash = hash;
    user.passwordSalt = salt;
    user.tokenVersion = (user.tokenVersion || 1) + 1;
    user.updatedAt = nowIso;
    reset.usedAt = nowIso;
    await deps.saveState(state);
    return ok({ ok: true, message: 'Password updated. Please sign in again.' });
  }

  // Public Music Hub preview (live VYBZ sound campaigns)
  if (method === 'GET' && pathname === '/api/social/music') {
    const campaigns = await deps.loadSoundCampaigns();
    return ok({
      campaigns: campaigns.filter((c) => c.status === 'active'),
    });
  }

  // ==================== AUTHENTICATED SOCIAL ROUTES ====================
  const token = extractBearer(authHeader);
  if (!token) return err('Please sign in to VYBZ Social.', 401);
  const payload = await deps.verifyToken(token);
  if (!payload || payload.role !== 'social') {
    return err('Invalid or expired session. Please sign in again.', 401);
  }
  const me = state.users.find((u) => u.id === payload.sub);
  if (!me || me.accountStatus !== 'active') {
    return err('Account is unavailable or suspended.', 401);
  }
  if (payload.ver && payload.ver !== (me.tokenVersion || 1)) {
    return err('Session revoked. Please sign in again.', 401);
  }

  // Touch last active timestamp lightly (only if >60s old)
  const lastActiveMs = Date.parse(me.lastActiveAt || '') || 0;
  let dirty = false;
  if (Date.now() - lastActiveMs > 60_000) {
    me.lastActiveAt = nowIso;
    dirty = true;
  }

  const persistIfDirty = async () => {
    if (dirty) await deps.saveState(state);
  };

  if (method === 'POST' && pathname === '/api/social/auth/logout') {
    me.tokenVersion = (me.tokenVersion || 1) + 1;
    await deps.saveState(state);
    return ok({ ok: true });
  }

  if (method === 'GET' && pathname === '/api/social/me') {
    await persistIfDirty();
    return ok({
      profile: toOwnSocialProfile(me, state),
      counts: getUnreadCounts(me.id, state),
      dashboard: buildUserDashboardStats(me, state),
    });
  }

  if (method === 'PATCH' && pathname === '/api/social/me') {
    if (typeof body.displayName === 'string') {
      const val = socialCleanText(body.displayName, 80);
      if (val.length < 2) return err('Display name must be at least 2 characters.');
      me.displayName = val;
    }
    if (typeof body.username === 'string') {
      const nextUser = socialCleanText(body.username, 30).toLowerCase().replace(/^@/, '');
      if (!SOCIAL_USERNAME_REGEX.test(nextUser)) {
        return err('Username must be 3–30 chars (letters, numbers, dots, underscores).');
      }
      if (
        nextUser !== me.username &&
        state.users.some((u) => u.id !== me.id && u.username.toLowerCase() === nextUser)
      ) {
        return err('Username already taken.', 409);
      }
      me.username = nextUser;
    }
    if (typeof body.bio === 'string') me.bio = socialCleanText(body.bio, 400);
    if (typeof body.location === 'string') me.location = socialCleanText(body.location, 80);
    if (typeof body.website === 'string') {
      const w = socialCleanText(body.website, 240);
      me.website = w ? sanitizeSafeMediaUrl(w) || '' : '';
    }
    if (typeof body.avatarUrl === 'string') {
      me.avatarUrl = body.avatarUrl.trim() ? sanitizeSafeMediaUrl(body.avatarUrl) : undefined;
    }
    if (typeof body.coverUrl === 'string') {
      me.coverUrl = body.coverUrl.trim() ? sanitizeSafeMediaUrl(body.coverUrl) : undefined;
    }
    if (typeof body.noteText === 'string') {
      const note = socialCleanText(body.noteText, 120);
      me.noteText = note || undefined;
      me.noteExpiresAt = note ? new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString() : undefined;
    }
    if (Array.isArray(body.musicLinks)) {
      me.musicLinks = body.musicLinks
        .map(sanitizeMusicLink)
        .filter((x): x is { platform: string; title: string; url: string } => Boolean(x))
        .slice(0, 8);
    }
    if (body.socialLinks && typeof body.socialLinks === 'object') {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(body.socialLinks as Record<string, unknown>)) {
        const key = socialCleanText(k, 30).toLowerCase();
        const url = sanitizeSafeMediaUrl(v);
        if (key && url) cleaned[key] = url;
      }
      me.socialLinks = cleaned;
    }
    if (body.privacySettings && typeof body.privacySettings === 'object') {
      const ps = body.privacySettings as Record<string, unknown>;
      me.privacySettings = {
        profileVisibility: validVisibility(ps.profileVisibility ?? me.privacySettings.profileVisibility),
        messagePolicy:
          ps.messagePolicy === 'friends' || ps.messagePolicy === 'everyone'
            ? ps.messagePolicy
            : me.privacySettings.messagePolicy,
        showOnlineStatus:
          typeof ps.showOnlineStatus === 'boolean'
            ? ps.showOnlineStatus
            : me.privacySettings.showOnlineStatus,
      };
    }
    if (body.notificationPrefs && typeof body.notificationPrefs === 'object') {
      const np = body.notificationPrefs as Record<string, unknown>;
      const prev = me.notificationPrefs || DEFAULT_NOTIFICATION_PREFS;
      me.notificationPrefs = {
        messages: typeof np.messages === 'boolean' ? np.messages : prev.messages,
        friendRequests: typeof np.friendRequests === 'boolean' ? np.friendRequests : prev.friendRequests,
        comments: typeof np.comments === 'boolean' ? np.comments : prev.comments,
        reactions: typeof np.reactions === 'boolean' ? np.reactions : prev.reactions,
        followers: typeof np.followers === 'boolean' ? np.followers : prev.followers,
        groupUpdates: typeof np.groupUpdates === 'boolean' ? np.groupUpdates : prev.groupUpdates,
        opportunities: typeof np.opportunities === 'boolean' ? np.opportunities : prev.opportunities,
      };
    }
    me.updatedAt = nowIso;
    await deps.saveState(state);
    return ok({ ok: true, profile: toOwnSocialProfile(me, state) });
  }

  if (method === 'DELETE' && pathname === '/api/social/me') {
    const password = typeof body.password === 'string' ? body.password : '';
    const valid = await deps.verifyPassword(password, me.passwordHash, me.passwordSalt);
    if (!valid) return err('Please confirm your password to delete your account.', 403);
    const uid = me.id;
    state.users = state.users.filter((u) => u.id !== uid);
    state.posts = state.posts.filter((p) => p.authorId !== uid);
    state.comments = state.comments.filter((c) => c.authorId !== uid);
    state.stories = state.stories.filter((s) => s.authorId !== uid);
    state.friendRequests = state.friendRequests.filter((r) => r.fromUserId !== uid && r.toUserId !== uid);
    state.friendships = state.friendships.filter((f) => f.userA !== uid && f.userB !== uid);
    state.follows = state.follows.filter((f) => f.followerId !== uid && f.followingId !== uid);
    state.blocks = state.blocks.filter((b) => b.blockerId !== uid && b.blockedId !== uid);
    state.notifications = state.notifications.filter((n) => n.userId !== uid && n.actorId !== uid);
    state.listings = state.listings.filter((l) => l.sellerId !== uid);
    state.passwordResets = state.passwordResets.filter((r) => r.userId !== uid);
    for (const conv of state.conversations) {
      conv.memberIds = conv.memberIds.filter((id) => id !== uid);
    }
    state.conversations = state.conversations.filter((c) => c.memberIds.length > 0);
    await deps.saveState(state);
    return ok({ ok: true, message: 'Your VYBZ Social account has been permanently deleted.' });
  }

  if (method === 'GET' && pathname === '/api/social/dashboard') {
    await persistIfDirty();
    return ok({ dashboard: buildUserDashboardStats(me, state) });
  }

  // ==================== FEED & POSTS ====================
  if (method === 'GET' && pathname === '/api/social/feed') {
    const tab = (query.get('tab') || 'for_you').toLowerCase();
    const q = (query.get('q') || '').trim().toLowerCase();
    const hashtag = (query.get('hashtag') || '').trim().toLowerCase().replace(/^#/, '');
    const groupId = query.get('groupId') || '';
    const pageId = query.get('pageId') || '';
    const limit = Math.min(50, Math.max(1, Number(query.get('limit') || 25)));
    const offset = Math.max(0, Number(query.get('offset') || 0));

    const followingIds = new Set(
      state.follows.filter((f) => f.followerId === me.id).map((f) => f.followingId),
    );
    const friendIds = getFriendIds(state, me.id);

    let items = state.posts.filter((p) => canViewPost(p, me.id, state));
    if (groupId) items = items.filter((p) => p.groupId === groupId);
    if (pageId) items = items.filter((p) => p.pageId === pageId);
    if (hashtag) items = items.filter((p) => (p.hashtags || []).includes(hashtag));
    if (q) {
      items = items.filter((p) => {
        const author = state.users.find((u) => u.id === p.authorId);
        return (
          p.content.toLowerCase().includes(q) ||
          (p.hashtags || []).some((h) => h.includes(q)) ||
          Boolean(author && (author.displayName.toLowerCase().includes(q) || author.username.toLowerCase().includes(q)))
        );
      });
    }

    if (tab === 'following') {
      items = items.filter((p) => p.authorId === me.id || followingIds.has(p.authorId));
    } else if (tab === 'friends') {
      items = items.filter((p) => p.authorId === me.id || friendIds.has(p.authorId));
    } else if (tab === 'music') {
      items = items.filter(
        (p) =>
          Boolean(p.musicLink) ||
          p.media.some((m) => m.type === 'audio') ||
          p.hashtags.some((h) => ['music', 'newmusic', 'afrobeats', 'amapiano', 'sound', 'vybz'].includes(h)),
      );
    } else if (tab === 'videos') {
      items = items.filter((p) => p.media.some((m) => m.type === 'video'));
    } else if (tab === 'saved') {
      items = items.filter((p) => (p.savedBy || []).includes(me.id));
    }

    if (tab === 'trending') {
      items = [...items].sort((a, b) => {
        const scoreA =
          Object.keys(a.reactions || {}).length * 3 +
          state.comments.filter((c) => c.postId === a.id && !c.isRemoved).length * 4 +
          (a.sharesCount || 0) * 5 +
          (a.viewsCount || 0) * 0.1;
        const scoreB =
          Object.keys(b.reactions || {}).length * 3 +
          state.comments.filter((c) => c.postId === b.id && !c.isRemoved).length * 4 +
          (b.sharesCount || 0) * 5 +
          (b.viewsCount || 0) * 0.1;
        return scoreB - scoreA || Date.parse(b.createdAt) - Date.parse(a.createdAt);
      });
    } else {
      items = [...items].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
    }

    const total = items.length;
    const paged = items.slice(offset, offset + limit).map((p) => enrichSocialPost(p, me.id, state));

    // Real trending hashtags computed from visible posts
    const tagCounts = new Map<string, number>();
    for (const p of state.posts) {
      if (!canViewPost(p, me.id, state)) continue;
      for (const t of p.hashtags || []) {
        tagCounts.set(t, (tagCounts.get(t) || 0) + 1);
      }
    }
    const trendingHashtags = Array.from(tagCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([tag, count]) => ({ tag, count }));

    await persistIfDirty();
    return ok({
      posts: paged,
      total,
      hasMore: offset + limit < total,
      trendingHashtags,
    });
  }

  if (method === 'POST' && pathname === '/api/social/posts') {
    const content = socialCleanText(body.content, 4000);
    const visibility = validVisibility(body.visibility);
    const groupId = socialCleanText(body.groupId, 80) || undefined;
    const pageId = socialCleanText(body.pageId, 80) || undefined;
    const musicLink = sanitizeMusicLink(body.musicLink);

    const media: SocialPostMedia[] = [];
    if (Array.isArray(body.media)) {
      for (const item of body.media.slice(0, 8)) {
        if (!item || typeof item !== 'object') continue;
        const m = item as Record<string, unknown>;
        const url = sanitizeSafeMediaUrl(m.url);
        if (!url) continue;
        const mType: SocialMediaType =
          m.type === 'video' ? 'video' : m.type === 'audio' ? 'audio' : 'image';
        media.push({
          id: makeSocialId('med'),
          type: mType,
          url,
          thumbnailUrl: sanitizeSafeMediaUrl(m.thumbnailUrl),
          caption: socialCleanText(m.caption, 200) || undefined,
        });
      }
    }

    if (!content && media.length === 0 && !musicLink) {
      return err('Add text, media, or a music link to publish a post.');
    }

    if (groupId) {
      const grp = state.groups.find((g) => g.id === groupId);
      if (!grp) return err('Group not found.', 404);
      if (!grp.memberIds.includes(me.id)) return err('Join this group before posting.', 403);
    }
    if (pageId) {
      const pg = state.pages.find((p) => p.id === pageId);
      if (!pg) return err('Page not found.', 404);
      if (pg.ownerId !== me.id && !pg.adminIds.includes(me.id)) {
        return err('Only page admins can post as this page.', 403);
      }
    }

    const hashtags = extractHashtags(content);
    const mentions = extractMentions(content);

    const post = {
      id: makeSocialId('pst'),
      authorId: me.id,
      content,
      media,
      visibility,
      hashtags,
      mentions,
      groupId,
      pageId,
      musicLink,
      reactions: {},
      savedBy: [],
      sharesCount: 0,
      viewsCount: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.posts.unshift(post);

    // Notify mentioned users
    for (const handle of mentions) {
      const mentioned = state.users.find((u) => u.username.toLowerCase() === handle);
      if (mentioned && mentioned.id !== me.id && !isBlockedBetween(state, me.id, mentioned.id)) {
        pushSocialNotification(state, {
          userId: mentioned.id,
          actorId: me.id,
          type: 'mention',
          targetType: 'post',
          targetId: post.id,
          message: `${me.displayName} mentioned you in a post.`,
        });
      }
    }

    await deps.saveState(state);
    return ok({ ok: true, post: enrichSocialPost(post, me.id, state) }, 201);
  }

  if (method === 'GET' && pathname.startsWith('/api/social/posts/') && !pathname.endsWith('/comments')) {
    const postId = decodeURIComponent(pathname.slice('/api/social/posts/'.length));
    const post = state.posts.find((p) => p.id === postId);
    if (!post || !canViewPost(post, me.id, state)) return err('Post not found.', 404);
    post.viewsCount = (post.viewsCount || 0) + 1;
    await deps.saveState(state);
    return ok({ post: enrichSocialPost(post, me.id, state) });
  }

  if (method === 'PATCH' && pathname.startsWith('/api/social/posts/')) {
    const postId = decodeURIComponent(pathname.slice('/api/social/posts/'.length));
    const post = state.posts.find((p) => p.id === postId && !p.isRemoved);
    if (!post) return err('Post not found.', 404);
    if (post.authorId !== me.id && !isModeratorRole(me.role)) {
      return err('You can only edit your own posts.', 403);
    }
    if (typeof body.content === 'string') {
      post.content = socialCleanText(body.content, 4000);
      post.hashtags = extractHashtags(post.content);
      post.mentions = extractMentions(post.content);
    }
    if (body.visibility !== undefined) post.visibility = validVisibility(body.visibility);
    post.editedAt = nowIso;
    post.updatedAt = nowIso;
    await deps.saveState(state);
    return ok({ ok: true, post: enrichSocialPost(post, me.id, state) });
  }

  if (method === 'DELETE' && pathname.startsWith('/api/social/posts/')) {
    const postId = decodeURIComponent(pathname.slice('/api/social/posts/'.length));
    const post = state.posts.find((p) => p.id === postId && !p.isRemoved);
    if (!post) return err('Post not found.', 404);
    if (post.authorId !== me.id && !isModeratorRole(me.role)) {
      return err('You can only delete your own posts.', 403);
    }
    post.isRemoved = true;
    await deps.saveState(state);
    return ok({ ok: true });
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/posts\/[^/]+\/react$/)) {
    const postId = decodeURIComponent(pathname.split('/')[4]);
    const post = state.posts.find((p) => p.id === postId);
    if (!post || !canViewPost(post, me.id, state)) return err('Post not found.', 404);
    const rx = validReaction(body.type || 'like');
    if (!rx) return err('Invalid reaction type.');
    if (!post.reactions) post.reactions = {};
    if (post.reactions[me.id] === rx) {
      delete post.reactions[me.id];
    } else {
      post.reactions[me.id] = rx;
      pushSocialNotification(state, {
        userId: post.authorId,
        actorId: me.id,
        type: 'reaction',
        targetType: 'post',
        targetId: post.id,
        message: `${me.displayName} reacted to your post.`,
      });
    }
    await deps.saveState(state);
    return ok({ ok: true, post: enrichSocialPost(post, me.id, state) });
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/posts\/[^/]+\/save$/)) {
    const postId = decodeURIComponent(pathname.split('/')[4]);
    const post = state.posts.find((p) => p.id === postId);
    if (!post || !canViewPost(post, me.id, state)) return err('Post not found.', 404);
    if (!Array.isArray(post.savedBy)) post.savedBy = [];
    const idx = post.savedBy.indexOf(me.id);
    if (idx >= 0) post.savedBy.splice(idx, 1);
    else post.savedBy.push(me.id);
    await deps.saveState(state);
    return ok({ ok: true, isSaved: idx < 0 });
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/posts\/[^/]+\/share$/)) {
    const postId = decodeURIComponent(pathname.split('/')[4]);
    const post = state.posts.find((p) => p.id === postId);
    if (!post || !canViewPost(post, me.id, state)) return err('Post not found.', 404);
    post.sharesCount = (post.sharesCount || 0) + 1;
    await deps.saveState(state);
    return ok({ ok: true, sharesCount: post.sharesCount });
  }

  if (method === 'GET' && pathname.match(/^\/api\/social\/posts\/[^/]+\/comments$/)) {
    const postId = decodeURIComponent(pathname.split('/')[4]);
    const post = state.posts.find((p) => p.id === postId);
    if (!post || !canViewPost(post, me.id, state)) return err('Post not found.', 404);
    const comments = state.comments
      .filter((c) => c.postId === postId && !c.isRemoved && !isBlockedBetween(state, me.id, c.authorId))
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
      .map((c) => {
        const author = state.users.find((u) => u.id === c.authorId);
        return {
          id: c.id,
          postId: c.postId,
          parentId: c.parentId,
          authorId: c.authorId,
          author: author
            ? {
                id: author.id,
                username: author.username,
                displayName: author.displayName,
                avatarUrl: author.avatarUrl,
                isVerified: author.isVerified,
              }
            : { id: c.authorId, username: 'deleted', displayName: 'VYBZ Member', isVerified: false },
          content: c.content,
          reactionsCount: Object.keys(c.reactions || {}).length,
          myReaction: c.reactions?.[me.id] || null,
          createdAt: c.createdAt,
        };
      });
    return ok({ comments });
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/posts\/[^/]+\/comments$/)) {
    const postId = decodeURIComponent(pathname.split('/')[4]);
    const post = state.posts.find((p) => p.id === postId);
    if (!post || !canViewPost(post, me.id, state)) return err('Post not found.', 404);
    const content = socialCleanText(body.content, 1500);
    if (!content) return err('Write a comment first.');
    const parentId = socialCleanText(body.parentId, 80) || undefined;

    const comment = {
      id: makeSocialId('cmt'),
      postId,
      authorId: me.id,
      parentId,
      content,
      reactions: {},
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.comments.push(comment);
    pushSocialNotification(state, {
      userId: post.authorId,
      actorId: me.id,
      type: 'comment',
      targetType: 'post',
      targetId: post.id,
      message: `${me.displayName} commented on your post.`,
    });
    await deps.saveState(state);
    return ok(
      {
        ok: true,
        comment: {
          ...comment,
          author: {
            id: me.id,
            username: me.username,
            displayName: me.displayName,
            avatarUrl: me.avatarUrl,
            isVerified: me.isVerified,
          },
          reactionsCount: 0,
          myReaction: null,
        },
      },
      201,
    );
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/comments\/[^/]+\/react$/)) {
    const cmtId = decodeURIComponent(pathname.split('/')[4]);
    const cmt = state.comments.find((c) => c.id === cmtId && !c.isRemoved);
    if (!cmt) return err('Comment not found.', 404);
    const rx = validReaction(body.type || 'like') || 'like';
    if (!cmt.reactions) cmt.reactions = {};
    if (cmt.reactions[me.id]) delete cmt.reactions[me.id];
    else cmt.reactions[me.id] = rx;
    await deps.saveState(state);
    return ok({ ok: true, reactionsCount: Object.keys(cmt.reactions).length, myReaction: cmt.reactions[me.id] || null });
  }

  if (method === 'DELETE' && pathname.startsWith('/api/social/comments/')) {
    const cmtId = decodeURIComponent(pathname.slice('/api/social/comments/'.length));
    const cmt = state.comments.find((c) => c.id === cmtId && !c.isRemoved);
    if (!cmt) return err('Comment not found.', 404);
    if (cmt.authorId !== me.id && !isModeratorRole(me.role)) {
      return err('You can only delete your own comments.', 403);
    }
    cmt.isRemoved = true;
    await deps.saveState(state);
    return ok({ ok: true });
  }

  // ==================== STORIES ====================
  if (method === 'GET' && pathname === '/api/social/stories') {
    pruneExpiredStories();
    const visible = state.stories
      .filter((s) => {
        if (s.authorId === me.id) return true;
        if (isBlockedBetween(state, me.id, s.authorId)) return false;
        if (s.privacy === 'friends') return areFriends(state, me.id, s.authorId);
        return true;
      })
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((s) => {
        const author = state.users.find((u) => u.id === s.authorId);
        return {
          id: s.id,
          authorId: s.authorId,
          authorName: author?.displayName || 'VYBZ Member',
          authorUsername: author?.username || 'member',
          authorAvatarUrl: author?.avatarUrl,
          authorIsVerified: Boolean(author?.isVerified),
          type: s.type,
          mediaUrl: s.mediaUrl,
          caption: s.caption,
          bgColor: s.bgColor,
          privacy: s.privacy,
          viewsCount: Object.keys(s.views || {}).length,
          hasViewed: Boolean(s.views?.[me.id]),
          expiresAt: s.expiresAt,
          createdAt: s.createdAt,
        };
      });
    return ok({ stories: visible });
  }

  if (method === 'POST' && pathname === '/api/social/stories') {
    pruneExpiredStories();
    const type: 'image' | 'video' | 'text' =
      body.type === 'image' ? 'image' : body.type === 'video' ? 'video' : 'text';
    const mediaUrl = sanitizeSafeMediaUrl(body.mediaUrl);
    const caption = socialCleanText(body.caption, 280);
    const bgColor = socialCleanText(body.bgColor, 20) || '#072a2b';
    const privacy: 'public' | 'friends' = body.privacy === 'friends' ? 'friends' : 'public';
    if (type !== 'text' && !mediaUrl) return err('Provide a valid media URL for photo or video stories.');
    if (type === 'text' && !caption) return err('Write text for your story.');

    const story = {
      id: makeSocialId('str'),
      authorId: me.id,
      type,
      mediaUrl,
      caption,
      bgColor,
      privacy,
      views: {},
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      createdAt: nowIso,
    };
    state.stories.unshift(story);
    await deps.saveState(state);
    return ok({ ok: true, story }, 201);
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/stories\/[^/]+\/view$/)) {
    const storyId = decodeURIComponent(pathname.split('/')[4]);
    const story = state.stories.find((s) => s.id === storyId);
    if (!story) return err('Story expired or not found.', 404);
    if (!story.views) story.views = {};
    story.views[me.id] = {
      viewedAt: nowIso,
      reaction: socialCleanText(body.reaction, 16) || story.views[me.id]?.reaction,
    };
    await deps.saveState(state);
    return ok({ ok: true, viewsCount: Object.keys(story.views).length });
  }

  if (method === 'DELETE' && pathname.startsWith('/api/social/stories/')) {
    const storyId = decodeURIComponent(pathname.slice('/api/social/stories/'.length));
    const idx = state.stories.findIndex((s) => s.id === storyId);
    if (idx < 0) return err('Story not found.', 404);
    if (state.stories[idx].authorId !== me.id && !isModeratorRole(me.role)) {
      return err('You can only delete your own stories.', 403);
    }
    state.stories.splice(idx, 1);
    await deps.saveState(state);
    return ok({ ok: true });
  }

  // ==================== PROFILES, FRIENDS, FOLLOWS, BLOCKS ====================
  if (method === 'GET' && pathname.match(/^\/api\/social\/profiles\/[^/]+\/posts$/)) {
    const idOrName = decodeURIComponent(pathname.split('/')[4]).toLowerCase();
    const target = state.users.find(
      (u) => u.id === idOrName || u.username.toLowerCase() === idOrName,
    );
    if (!target || isBlockedBetween(state, me.id, target.id)) return err('Profile not found.', 404);
    const posts = state.posts
      .filter((p) => p.authorId === target.id && canViewPost(p, me.id, state))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((p) => enrichSocialPost(p, me.id, state));
    return ok({ posts });
  }

  if (method === 'GET' && pathname.startsWith('/api/social/profiles/')) {
    const idOrName = decodeURIComponent(pathname.slice('/api/social/profiles/'.length)).toLowerCase();
    const target = state.users.find(
      (u) => u.id === idOrName || u.username.toLowerCase() === idOrName,
    );
    if (!target || target.accountStatus === 'banned' || isBlockedBetween(state, me.id, target.id)) {
      return err('Profile not found.', 404);
    }
    const targetFriendIds = Array.from(getFriendIds(state, target.id));
    const friendsPreview = targetFriendIds
      .map((fid) => state.users.find((u) => u.id === fid && u.accountStatus === 'active'))
      .filter((u): u is SocialUserRecord => Boolean(u))
      .slice(0, 6)
      .map((u) => toPublicSocialProfile(u, me.id, state));
    return ok({
      profile: toPublicSocialProfile(target, me.id, state),
      friendsPreview,
    });
  }

  if (method === 'GET' && pathname === '/api/social/friends') {
    const myFriendIds = getFriendIds(state, me.id);
    const blockedIds = new Set(
      state.blocks.filter((b) => b.blockerId === me.id).map((b) => b.blockedId),
    );
    const pendingIn = state.friendRequests
      .filter((r) => r.toUserId === me.id && r.status === 'pending')
      .map((r) => {
        const u = state.users.find((x) => x.id === r.fromUserId);
        return u ? { requestId: r.id, createdAt: r.createdAt, user: toPublicSocialProfile(u, me.id, state) } : null;
      })
      .filter(Boolean);
    const pendingOut = state.friendRequests
      .filter((r) => r.fromUserId === me.id && r.status === 'pending')
      .map((r) => {
        const u = state.users.find((x) => x.id === r.toUserId);
        return u ? { requestId: r.id, createdAt: r.createdAt, user: toPublicSocialProfile(u, me.id, state) } : null;
      })
      .filter(Boolean);

    const friends = Array.from(myFriendIds)
      .map((fid) => state.users.find((u) => u.id === fid && u.accountStatus === 'active'))
      .filter((u): u is SocialUserRecord => Boolean(u))
      .map((u) => toPublicSocialProfile(u, me.id, state));

    const following = state.follows
      .filter((f) => f.followerId === me.id)
      .map((f) => state.users.find((u) => u.id === f.followingId && u.accountStatus === 'active'))
      .filter((u): u is SocialUserRecord => Boolean(u))
      .map((u) => toPublicSocialProfile(u, me.id, state));

    const suggestions = state.users
      .filter(
        (u) =>
          u.id !== me.id &&
          u.accountStatus === 'active' &&
          !myFriendIds.has(u.id) &&
          !isBlockedBetween(state, me.id, u.id) &&
          !state.friendRequests.some(
            (r) =>
              r.status === 'pending' &&
              ((r.fromUserId === me.id && r.toUserId === u.id) ||
                (r.fromUserId === u.id && r.toUserId === me.id)),
          ),
      )
      .slice(0, 20)
      .map((u) => toPublicSocialProfile(u, me.id, state));

    const blocked = Array.from(blockedIds)
      .map((bid) => state.users.find((u) => u.id === bid))
      .filter((u): u is SocialUserRecord => Boolean(u))
      .map((u) => ({ id: u.id, username: u.username, displayName: u.displayName, avatarUrl: u.avatarUrl }));

    return ok({ friends, receivedRequests: pendingIn, sentRequests: pendingOut, following, suggestions, blocked });
  }

  if (method === 'POST' && pathname === '/api/social/friends/request') {
    const toUserId = socialCleanText(body.toUserId, 80);
    if (!toUserId || toUserId === me.id) return err('Invalid recipient.');
    const target = state.users.find((u) => u.id === toUserId && u.accountStatus === 'active');
    if (!target) return err('User not found.', 404);
    if (isBlockedBetween(state, me.id, toUserId)) return err('Unable to send friend request to this user.', 403);
    if (areFriends(state, me.id, toUserId)) return err('You are already friends.');

    const existingPending = state.friendRequests.find(
      (r) =>
        r.status === 'pending' &&
        ((r.fromUserId === me.id && r.toUserId === toUserId) ||
          (r.fromUserId === toUserId && r.toUserId === me.id)),
    );
    if (existingPending) return err('A pending friend request already exists.');

    const reqRec = {
      id: makeSocialId('frq'),
      fromUserId: me.id,
      toUserId,
      status: 'pending' as const,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.friendRequests.unshift(reqRec);
    pushSocialNotification(state, {
      userId: toUserId,
      actorId: me.id,
      type: 'friend_request',
      targetType: 'user',
      targetId: me.id,
      message: `${me.displayName} sent you a friend request.`,
    });
    await deps.saveState(state);
    return ok({ ok: true, request: reqRec }, 201);
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/friends\/requests\/[^/]+\/respond$/)) {
    const reqId = decodeURIComponent(pathname.split('/')[5]);
    const action = socialCleanText(body.action, 20);
    const frq = state.friendRequests.find((r) => r.id === reqId && r.status === 'pending');
    if (!frq) return err('Friend request not found.', 404);

    if (action === 'cancel') {
      if (frq.fromUserId !== me.id) return err('Only the sender can cancel this request.', 403);
      frq.status = 'cancelled';
    } else if (action === 'accept' || action === 'reject') {
      if (frq.toUserId !== me.id) return err('Only the recipient can respond to this request.', 403);
      frq.status = action === 'accept' ? 'accepted' : 'rejected';
      if (action === 'accept') {
        const [a, b] = canonicalPair(frq.fromUserId, frq.toUserId);
        if (!state.friendships.some((f) => f.userA === a && f.userB === b)) {
          state.friendships.push({ userA: a, userB: b, createdAt: nowIso });
        }
        pushSocialNotification(state, {
          userId: frq.fromUserId,
          actorId: me.id,
          type: 'friend_accepted',
          targetType: 'user',
          targetId: me.id,
          message: `${me.displayName} accepted your friend request.`,
        });
      }
    } else {
      return err('Action must be accept, reject, or cancel.');
    }
    frq.updatedAt = nowIso;
    await deps.saveState(state);
    return ok({ ok: true, status: frq.status });
  }

  if (method === 'DELETE' && pathname.startsWith('/api/social/friends/')) {
    const targetId = decodeURIComponent(pathname.slice('/api/social/friends/'.length));
    const [a, b] = canonicalPair(me.id, targetId);
    state.friendships = state.friendships.filter((f) => !(f.userA === a && f.userB === b));
    await deps.saveState(state);
    return ok({ ok: true });
  }

  if (method === 'POST' && pathname.startsWith('/api/social/follow/')) {
    const targetId = decodeURIComponent(pathname.slice('/api/social/follow/'.length));
    if (!targetId || targetId === me.id) return err('Cannot follow yourself.');
    const target = state.users.find((u) => u.id === targetId && u.accountStatus === 'active');
    if (!target) return err('User not found.', 404);
    if (isBlockedBetween(state, me.id, targetId)) return err('Action blocked.', 403);
    const idx = state.follows.findIndex((f) => f.followerId === me.id && f.followingId === targetId);
    if (idx >= 0) {
      state.follows.splice(idx, 1);
    } else {
      state.follows.push({ followerId: me.id, followingId: targetId, createdAt: nowIso });
      pushSocialNotification(state, {
        userId: targetId,
        actorId: me.id,
        type: 'follow',
        targetType: 'user',
        targetId: me.id,
        message: `${me.displayName} started following you.`,
      });
    }
    await deps.saveState(state);
    return ok({ ok: true, isFollowing: idx < 0 });
  }

  if (method === 'POST' && pathname.startsWith('/api/social/block/')) {
    const targetId = decodeURIComponent(pathname.slice('/api/social/block/'.length));
    if (!targetId || targetId === me.id) return err('Cannot block yourself.');
    const idx = state.blocks.findIndex((b) => b.blockerId === me.id && b.blockedId === targetId);
    if (idx >= 0) {
      state.blocks.splice(idx, 1);
    } else {
      state.blocks.push({ blockerId: me.id, blockedId: targetId, createdAt: nowIso });
      const [a, b] = canonicalPair(me.id, targetId);
      state.friendships = state.friendships.filter((f) => !(f.userA === a && f.userB === b));
      state.follows = state.follows.filter(
        (f) => !(f.followerId === me.id && f.followingId === targetId) && !(f.followerId === targetId && f.followingId === me.id),
      );
      state.friendRequests = state.friendRequests.filter(
        (r) =>
          !(r.fromUserId === me.id && r.toUserId === targetId) &&
          !(r.fromUserId === targetId && r.toUserId === me.id),
      );
    }
    await deps.saveState(state);
    return ok({ ok: true, isBlocked: idx < 0 });
  }

  // ==================== MESSAGING ====================
  if (method === 'GET' && pathname === '/api/social/conversations') {
    const convs = state.conversations
      .filter((c) => c.memberIds.includes(me.id))
      .map((c) => {
        const msgs = state.messages
          .filter((m) => m.conversationId === c.id && !m.deletedAt)
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        const lastMessage = msgs[0] || null;
        const lastReadMs = Date.parse(c.lastReadAt?.[me.id] || '') || 0;
        const unreadCount = msgs.filter(
          (m) => m.senderId !== me.id && Date.parse(m.createdAt) > lastReadMs,
        ).length;
        const members = c.memberIds
          .filter((id) => id !== me.id)
          .map((id) => state.users.find((u) => u.id === id))
          .filter((u): u is SocialUserRecord => Boolean(u))
          .map((u) => ({
            id: u.id,
            username: u.username,
            displayName: u.displayName,
            avatarUrl: u.avatarUrl,
            isVerified: u.isVerified,
            isOnline:
              u.privacySettings?.showOnlineStatus !== false &&
              Date.now() - (Date.parse(u.lastActiveAt || '') || 0) < 5 * 60 * 1000,
          }));
        return {
          id: c.id,
          type: c.type,
          title: c.title || members.map((m) => m.displayName).join(', ') || 'Conversation',
          members,
          lastMessage: lastMessage
            ? {
                id: lastMessage.id,
                senderId: lastMessage.senderId,
                content: lastMessage.content || (lastMessage.mediaType ? `[${lastMessage.mediaType}]` : ''),
                createdAt: lastMessage.createdAt,
              }
            : null,
          unreadCount,
          updatedAt: c.updatedAt,
        };
      })
      .sort(
        (a, b) =>
          Date.parse(b.lastMessage?.createdAt || b.updatedAt) -
          Date.parse(a.lastMessage?.createdAt || a.updatedAt),
      );

    // Active Notes strip (matches screenshot active row above messages)
    const nowMs = Date.now();
    const activeNotes = state.users
      .filter(
        (u) =>
          u.accountStatus === 'active' &&
          !isBlockedBetween(state, me.id, u.id) &&
          (u.id === me.id ||
            (u.noteText && u.noteExpiresAt && Date.parse(u.noteExpiresAt) > nowMs) ||
            areFriends(state, me.id, u.id)),
      )
      .slice(0, 16)
      .map((u) => ({
        id: u.id,
        displayName: u.displayName,
        username: u.username,
        avatarUrl: u.avatarUrl,
        noteText: u.noteExpiresAt && Date.parse(u.noteExpiresAt) > nowMs ? u.noteText : undefined,
        isOnline:
          u.privacySettings?.showOnlineStatus !== false &&
          nowMs - (Date.parse(u.lastActiveAt || '') || 0) < 5 * 60 * 1000,
      }));

    return ok({ conversations: convs, activeNotes });
  }

  if (method === 'POST' && pathname === '/api/social/conversations') {
    const convType = body.type === 'group' ? 'group' : 'direct';
    if (convType === 'direct') {
      const peerId = socialCleanText(body.peerId, 80);
      if (!peerId || peerId === me.id) return err('Valid peerId required.');
      const peer = state.users.find((u) => u.id === peerId && u.accountStatus === 'active');
      if (!peer) return err('Recipient not found.', 404);
      if (isBlockedBetween(state, me.id, peerId)) return err('Messaging blocked between accounts.', 403);
      if (peer.privacySettings?.messagePolicy === 'friends' && !areFriends(state, me.id, peerId)) {
        return err('This user only accepts messages from friends.', 403);
      }

      const existing = state.conversations.find(
        (c) => c.type === 'direct' && c.memberIds.length === 2 && c.memberIds.includes(me.id) && c.memberIds.includes(peerId),
      );
      if (existing) return ok({ ok: true, conversationId: existing.id });

      const conv = {
        id: makeSocialId('cnv'),
        type: 'direct' as const,
        memberIds: [me.id, peerId],
        adminIds: [me.id, peerId],
        createdBy: me.id,
        lastReadAt: { [me.id]: nowIso },
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      state.conversations.unshift(conv);
      await deps.saveState(state);
      return ok({ ok: true, conversationId: conv.id }, 201);
    }

    const title = socialCleanText(body.title, 80);
    const rawMembers = Array.isArray(body.memberIds) ? body.memberIds.map((x) => socialCleanText(x, 80)) : [];
    const members = Array.from(
      new Set([me.id, ...rawMembers.filter((id) => state.users.some((u) => u.id === id && !isBlockedBetween(state, me.id, id)))]),
    );
    if (!title || members.length < 2) return err('Group title and at least one other member are required.');
    const conv = {
      id: makeSocialId('cnv'),
      type: 'group' as const,
      title,
      memberIds: members,
      adminIds: [me.id],
      createdBy: me.id,
      lastReadAt: { [me.id]: nowIso },
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.conversations.unshift(conv);
    await deps.saveState(state);
    return ok({ ok: true, conversationId: conv.id }, 201);
  }

  if (method === 'GET' && pathname.match(/^\/api\/social\/conversations\/[^/]+\/messages$/)) {
    const convId = decodeURIComponent(pathname.split('/')[4]);
    const conv = state.conversations.find((c) => c.id === convId);
    if (!conv || !conv.memberIds.includes(me.id)) return err('Conversation not found.', 404);
    conv.lastReadAt = { ...(conv.lastReadAt || {}), [me.id]: nowIso };
    await deps.saveState(state);
    const messages = state.messages
      .filter((m) => m.conversationId === convId && !m.deletedAt)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
      .map((m) => {
        const sender = state.users.find((u) => u.id === m.senderId);
        return {
          ...m,
          senderName: sender?.displayName || 'VYBZ Member',
          senderAvatarUrl: sender?.avatarUrl,
        };
      });
    return ok({ messages });
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/conversations\/[^/]+\/messages$/)) {
    const convId = decodeURIComponent(pathname.split('/')[4]);
    const conv = state.conversations.find((c) => c.id === convId);
    if (!conv || !conv.memberIds.includes(me.id)) return err('Conversation not found.', 404);
    if (conv.type === 'direct') {
      const peerId = conv.memberIds.find((id) => id !== me.id);
      if (peerId && isBlockedBetween(state, me.id, peerId)) {
        return err('You cannot message this user.', 403);
      }
    }
    const content = socialCleanText(body.content, 2000);
    const mediaUrl = sanitizeSafeMediaUrl(body.mediaUrl);
    const mediaType: SocialMediaType | undefined =
      mediaUrl ? (body.mediaType === 'video' ? 'video' : body.mediaType === 'audio' ? 'audio' : 'image') : undefined;
    if (!content && !mediaUrl) return err('Write a message or attach media.');

    const msg = {
      id: makeSocialId('msg'),
      conversationId: convId,
      senderId: me.id,
      content,
      mediaUrl,
      mediaType,
      reactions: {},
      createdAt: nowIso,
    };
    state.messages.push(msg);
    conv.updatedAt = nowIso;
    conv.lastReadAt = { ...(conv.lastReadAt || {}), [me.id]: nowIso };

    for (const memberId of conv.memberIds) {
      if (memberId !== me.id) {
        pushSocialNotification(state, {
          userId: memberId,
          actorId: me.id,
          type: 'message',
          targetType: 'conversation',
          targetId: convId,
          message: `New message from ${me.displayName}.`,
        });
      }
    }

    await deps.saveState(state);
    return ok(
      { ok: true, message: { ...msg, senderName: me.displayName, senderAvatarUrl: me.avatarUrl } },
      201,
    );
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/messages\/[^/]+\/react$/)) {
    const msgId = decodeURIComponent(pathname.split('/')[4]);
    const msg = state.messages.find((m) => m.id === msgId && !m.deletedAt);
    if (!msg) return err('Message not found.', 404);
    const conv = state.conversations.find((c) => c.id === msg.conversationId);
    if (!conv || !conv.memberIds.includes(me.id)) return err('Forbidden.', 403);
    const emoji = socialCleanText(body.emoji, 8) || '👍';
    if (!msg.reactions) msg.reactions = {};
    if (msg.reactions[me.id] === emoji) delete msg.reactions[me.id];
    else msg.reactions[me.id] = emoji;
    await deps.saveState(state);
    return ok({ ok: true, reactions: msg.reactions });
  }

  if (method === 'DELETE' && pathname.startsWith('/api/social/messages/')) {
    const msgId = decodeURIComponent(pathname.slice('/api/social/messages/'.length));
    const msg = state.messages.find((m) => m.id === msgId && !m.deletedAt);
    if (!msg) return err('Message not found.', 404);
    if (msg.senderId !== me.id && !isModeratorRole(me.role)) return err('You can only delete your own messages.', 403);
    msg.deletedAt = nowIso;
    await deps.saveState(state);
    return ok({ ok: true });
  }

  // ==================== GROUPS ====================
  if (method === 'GET' && pathname === '/api/social/groups') {
    const groups = state.groups
      .filter((g) => g.privacy !== 'invite' || g.memberIds.includes(me.id) || isModeratorRole(me.role))
      .map((g) => ({
        ...g,
        membersCount: g.memberIds.length,
        isMember: g.memberIds.includes(me.id),
        isAdmin: g.creatorId === me.id || g.moderatorIds.includes(me.id),
        postsCount: state.posts.filter((p) => p.groupId === g.id && !p.isRemoved).length,
      }));
    return ok({ groups });
  }

  if (method === 'POST' && pathname === '/api/social/groups') {
    const name = socialCleanText(body.name, 90);
    const description = socialCleanText(body.description, 600);
    const category = socialCleanText(body.category, 60) || 'Music & Culture';
    const privacy: SocialGroupPrivacy =
      body.privacy === 'private' ? 'private' : body.privacy === 'invite' ? 'invite' : 'public';
    const rules = socialCleanText(body.rules, 800);
    const coverUrl = sanitizeSafeMediaUrl(body.coverUrl);
    if (name.length < 3) return err('Group name must be at least 3 characters.');
    const grp = {
      id: makeSocialId('grp'),
      slug: makeSocialSlug(name),
      name,
      description,
      category,
      privacy,
      coverUrl,
      rules,
      creatorId: me.id,
      memberIds: [me.id],
      moderatorIds: [me.id],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.groups.unshift(grp);
    await deps.saveState(state);
    return ok({ ok: true, group: { ...grp, membersCount: 1, isMember: true, isAdmin: true, postsCount: 0 } }, 201);
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/groups\/[^/]+\/join$/)) {
    const grpId = decodeURIComponent(pathname.split('/')[4]);
    const grp = state.groups.find((g) => g.id === grpId);
    if (!grp) return err('Group not found.', 404);
    if (grp.privacy === 'invite' && !grp.memberIds.includes(me.id)) {
      return err('This group is invite-only.', 403);
    }
    if (!grp.memberIds.includes(me.id)) grp.memberIds.push(me.id);
    await deps.saveState(state);
    return ok({ ok: true, membersCount: grp.memberIds.length, isMember: true });
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/groups\/[^/]+\/leave$/)) {
    const grpId = decodeURIComponent(pathname.split('/')[4]);
    const grp = state.groups.find((g) => g.id === grpId);
    if (!grp) return err('Group not found.', 404);
    grp.memberIds = grp.memberIds.filter((id) => id !== me.id);
    await deps.saveState(state);
    return ok({ ok: true, membersCount: grp.memberIds.length, isMember: false });
  }

  // ==================== PAGES ====================
  if (method === 'GET' && pathname === '/api/social/pages') {
    const pages = state.pages.map((p) => ({
      ...p,
      followersCount: p.followerIds.length,
      isFollowing: p.followerIds.includes(me.id),
      isAdmin: p.ownerId === me.id || p.adminIds.includes(me.id),
    }));
    return ok({ pages });
  }

  if (method === 'POST' && pathname === '/api/social/pages') {
    const name = socialCleanText(body.name, 90);
    const allowedCats: SocialPageCategory[] = ['artist', 'label', 'brand', 'event', 'business', 'creator'];
    const category: SocialPageCategory = allowedCats.includes(body.category as SocialPageCategory)
      ? (body.category as SocialPageCategory)
      : 'creator';
    const bio = socialCleanText(body.bio, 500);
    const website = socialCleanText(body.website, 240);
    if (name.length < 2) return err('Page name is required.');
    const pg = {
      id: makeSocialId('pg'),
      slug: makeSocialSlug(name),
      name,
      category,
      bio,
      avatarUrl: sanitizeSafeMediaUrl(body.avatarUrl),
      coverUrl: sanitizeSafeMediaUrl(body.coverUrl),
      website: website ? sanitizeSafeMediaUrl(website) || '' : '',
      isVerified: false,
      ownerId: me.id,
      adminIds: [me.id],
      followerIds: [me.id],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.pages.unshift(pg);
    await deps.saveState(state);
    return ok({ ok: true, page: { ...pg, followersCount: 1, isFollowing: true, isAdmin: true } }, 201);
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/pages\/[^/]+\/follow$/)) {
    const pgId = decodeURIComponent(pathname.split('/')[4]);
    const pg = state.pages.find((p) => p.id === pgId);
    if (!pg) return err('Page not found.', 404);
    const idx = pg.followerIds.indexOf(me.id);
    if (idx >= 0) pg.followerIds.splice(idx, 1);
    else pg.followerIds.push(me.id);
    await deps.saveState(state);
    return ok({ ok: true, followersCount: pg.followerIds.length, isFollowing: idx < 0 });
  }

  // ==================== EVENTS ====================
  if (method === 'GET' && pathname === '/api/social/events') {
    const events = state.events
      .filter((e) => {
        if (e.hostId === me.id) return true;
        if (e.visibility === 'public') return true;
        if (e.visibility === 'friends') return areFriends(state, me.id, e.hostId);
        return false;
      })
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
      .map((e) => {
        const host = state.users.find((u) => u.id === e.hostId);
        return {
          ...e,
          hostName: host?.displayName || 'VYBZ Member',
          goingCount: e.goingIds.length,
          interestedCount: e.interestedIds.length,
          myRsvp: e.goingIds.includes(me.id)
            ? 'going'
            : e.interestedIds.includes(me.id)
              ? 'interested'
              : null,
        };
      });
    return ok({ events });
  }

  if (method === 'POST' && pathname === '/api/social/events') {
    const title = socialCleanText(body.title, 120);
    const description = socialCleanText(body.description, 1000);
    const location = socialCleanText(body.location, 160);
    const startsAtRaw = socialCleanText(body.startsAt, 60);
    if (!title || !startsAtRaw || !Number.isFinite(Date.parse(startsAtRaw))) {
      return err('Event title and valid start date/time are required.');
    }
    const ev = {
      id: makeSocialId('evt'),
      hostId: me.id,
      title,
      description,
      coverUrl: sanitizeSafeMediaUrl(body.coverUrl),
      location: location || 'Online',
      isOnline: Boolean(body.isOnline),
      startsAt: new Date(startsAtRaw).toISOString(),
      visibility: validVisibility(body.visibility),
      goingIds: [me.id],
      interestedIds: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.events.unshift(ev);
    await deps.saveState(state);
    return ok({ ok: true, event: { ...ev, hostName: me.displayName, goingCount: 1, interestedCount: 0, myRsvp: 'going' } }, 201);
  }

  if (method === 'POST' && pathname.match(/^\/api\/social\/events\/[^/]+\/rsvp$/)) {
    const evId = decodeURIComponent(pathname.split('/')[4]);
    const ev = state.events.find((e) => e.id === evId);
    if (!ev) return err('Event not found.', 404);
    const status = socialCleanText(body.status, 20);
    ev.goingIds = ev.goingIds.filter((id) => id !== me.id);
    ev.interestedIds = ev.interestedIds.filter((id) => id !== me.id);
    if (status === 'going') ev.goingIds.push(me.id);
    else if (status === 'interested') ev.interestedIds.push(me.id);
    await deps.saveState(state);
    return ok({ ok: true, goingCount: ev.goingIds.length, interestedCount: ev.interestedIds.length, myRsvp: status === 'going' || status === 'interested' ? status : null });
  }

  // ==================== MARKETPLACE ====================
  if (method === 'GET' && pathname === '/api/social/marketplace') {
    const q = (query.get('q') || '').trim().toLowerCase();
    const listings = state.listings
      .filter((l) => l.status !== 'removed')
      .filter((l) => !q || l.title.toLowerCase().includes(q) || l.category.toLowerCase().includes(q) || l.location.toLowerCase().includes(q))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .map((l) => {
        const seller = state.users.find((u) => u.id === l.sellerId);
        return {
          ...l,
          sellerName: seller?.displayName || 'VYBZ Member',
          sellerUsername: seller?.username || 'member',
          sellerAvatarUrl: seller?.avatarUrl,
          isMine: l.sellerId === me.id,
        };
      });
    return ok({ listings });
  }

  if (method === 'POST' && pathname === '/api/social/marketplace') {
    const title = socialCleanText(body.title, 120);
    const description = socialCleanText(body.description, 1200);
    const priceUsd = Number(body.priceUsd);
    const category = socialCleanText(body.category, 60) || 'Creator Gear';
    const condition = body.condition === 'used' ? 'used' : body.condition === 'service' ? 'service' : 'new';
    const location = socialCleanText(body.location, 100);
    const images = Array.isArray(body.images)
      ? body.images.map(sanitizeSafeMediaUrl).filter((x): x is string => Boolean(x)).slice(0, 6)
      : [];
    if (!title || !Number.isFinite(priceUsd) || priceUsd < 0) {
      return err('Listing title and valid non-negative price are required.');
    }
    const listing = {
      id: makeSocialId('mkt'),
      sellerId: me.id,
      title,
      description,
      priceUsd: Number(priceUsd.toFixed(2)),
      currency: 'USD',
      category,
      condition: condition as 'new' | 'used' | 'service',
      location,
      images,
      status: 'active' as const,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.listings.unshift(listing);
    await deps.saveState(state);
    return ok({ ok: true, listing: { ...listing, sellerName: me.displayName, sellerUsername: me.username, isMine: true } }, 201);
  }

  if (method === 'PATCH' && pathname.startsWith('/api/social/marketplace/')) {
    const id = decodeURIComponent(pathname.slice('/api/social/marketplace/'.length));
    const listing = state.listings.find((l) => l.id === id);
    if (!listing) return err('Listing not found.', 404);
    if (listing.sellerId !== me.id && !isModeratorRole(me.role)) return err('Forbidden.', 403);
    if (body.status === 'active' || body.status === 'sold' || body.status === 'removed') {
      listing.status = body.status;
    }
    listing.updatedAt = nowIso;
    await deps.saveState(state);
    return ok({ ok: true, listing });
  }

  if (method === 'DELETE' && pathname.startsWith('/api/social/marketplace/')) {
    const id = decodeURIComponent(pathname.slice('/api/social/marketplace/'.length));
    const listing = state.listings.find((l) => l.id === id);
    if (!listing) return err('Listing not found.', 404);
    if (listing.sellerId !== me.id && !isModeratorRole(me.role)) return err('Forbidden.', 403);
    listing.status = 'removed';
    await deps.saveState(state);
    return ok({ ok: true });
  }

  // ==================== NOTIFICATIONS ====================
  if (method === 'GET' && pathname === '/api/social/notifications') {
    const items = state.notifications
      .filter((n) => n.userId === me.id)
      .slice(0, 80)
      .map((n) => {
        const actor = n.actorId ? state.users.find((u) => u.id === n.actorId) : undefined;
        return {
          ...n,
          actorName: actor?.displayName,
          actorUsername: actor?.username,
          actorAvatarUrl: actor?.avatarUrl,
        };
      });
    return ok({ notifications: items, unreadCount: items.filter((n) => !n.readAt).length });
  }

  if (method === 'POST' && pathname === '/api/social/notifications/read-all') {
    for (const n of state.notifications) {
      if (n.userId === me.id && !n.readAt) n.readAt = nowIso;
    }
    await deps.saveState(state);
    return ok({ ok: true });
  }

  if (method === 'PATCH' && pathname.match(/^\/api\/social\/notifications\/[^/]+\/read$/)) {
    const id = decodeURIComponent(pathname.split('/')[4]);
    const n = state.notifications.find((x) => x.id === id && x.userId === me.id);
    if (!n) return err('Notification not found.', 404);
    n.readAt = nowIso;
    await deps.saveState(state);
    return ok({ ok: true });
  }

  // ==================== GLOBAL SEARCH ====================
  if (method === 'GET' && pathname === '/api/social/search') {
    const q = (query.get('q') || '').trim().toLowerCase();
    if (!q) {
      return ok({ users: [], posts: [], groups: [], pages: [], events: [], hashtags: [], campaigns: [] });
    }
    const users = state.users
      .filter(
        (u) =>
          u.accountStatus === 'active' &&
          !isBlockedBetween(state, me.id, u.id) &&
          (u.displayName.toLowerCase().includes(q) ||
            u.username.toLowerCase().includes(q) ||
            u.location.toLowerCase().includes(q)),
      )
      .slice(0, 20)
      .map((u) => toPublicSocialProfile(u, me.id, state));

    const posts = state.posts
      .filter(
        (p) =>
          canViewPost(p, me.id, state) &&
          (p.content.toLowerCase().includes(q) || p.hashtags.some((h) => h.includes(q.replace(/^#/, '')))),
      )
      .slice(0, 20)
      .map((p) => enrichSocialPost(p, me.id, state));

    const groups = state.groups
      .filter(
        (g) =>
          (g.privacy !== 'invite' || g.memberIds.includes(me.id)) &&
          (g.name.toLowerCase().includes(q) || g.category.toLowerCase().includes(q)),
      )
      .slice(0, 15)
      .map((g) => ({ ...g, membersCount: g.memberIds.length, isMember: g.memberIds.includes(me.id) }));

    const pages = state.pages
      .filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
      .slice(0, 15)
      .map((p) => ({ ...p, followersCount: p.followerIds.length, isFollowing: p.followerIds.includes(me.id) }));

    const events = state.events
      .filter(
        (e) =>
          (e.visibility === 'public' || e.hostId === me.id) &&
          (e.title.toLowerCase().includes(q) || e.location.toLowerCase().includes(q)),
      )
      .slice(0, 15);

    const tagSet = new Map<string, number>();
    for (const p of state.posts) {
      if (!canViewPost(p, me.id, state)) continue;
      for (const h of p.hashtags) {
        if (h.includes(q.replace(/^#/, ''))) tagSet.set(h, (tagSet.get(h) || 0) + 1);
      }
    }
    const hashtags = Array.from(tagSet.entries()).map(([tag, count]) => ({ tag, count })).slice(0, 12);

    const allCampaigns = await deps.loadSoundCampaigns();
    const campaigns = allCampaigns
      .filter(
        (c) =>
          c.status === 'active' &&
          (c.title.toLowerCase().includes(q) ||
            c.soundTitle.toLowerCase().includes(q) ||
            c.artistStageName.toLowerCase().includes(q)),
      )
      .slice(0, 12);

    return ok({ users, posts, groups, pages, events, hashtags, campaigns });
  }

  // ==================== SAFETY REPORTS ====================
  if (method === 'POST' && pathname === '/api/social/reports') {
    const allowedTargets: SocialReportTarget[] = ['user', 'post', 'comment', 'message', 'group', 'page', 'listing'];
    const targetType = socialCleanText(body.targetType, 20) as SocialReportTarget;
    const targetId = socialCleanText(body.targetId, 80);
    const reason = socialCleanText(body.reason, 120);
    const details = socialCleanText(body.details, 600);
    if (!allowedTargets.includes(targetType) || !targetId || !reason) {
      return err('Target type, target ID, and reason are required.');
    }
    const report = {
      id: makeSocialId('rpt'),
      reporterId: me.id,
      targetType,
      targetId,
      reason,
      details,
      status: 'open' as const,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    state.reports.unshift(report);
    await deps.saveState(state);
    return ok({ ok: true, reportId: report.id, message: 'Report submitted for moderation review.' }, 201);
  }

  return err('Social API route not found.', 404);
}
