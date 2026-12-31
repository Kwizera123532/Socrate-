import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Bookmark,
  Calendar,
  Check,
  CheckCheck,
  ExternalLink,
  Flag,
  Globe,
  LogOut,
  MessageCircle,
  Music2,
  Plus,
  Search,
  Send,
  Settings,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Video,
} from 'lucide-react';
import { fetchJsonSafe } from '../../lib/safeFetch';
import type { RoutePath } from '../../types/platform';
import {
  formatRelativeTime,
  SocialConversationSummary,
  SocialDashboardStats,
  SocialEvent,
  SocialFriendRequestItem,
  SocialGroup,
  SocialListing,
  SocialMessage,
  SocialMusicCampaign,
  SocialNotePreview,
  SocialNotification,
  SocialPage,
  SocialPost,
  SocialProfile,
} from '../../types/social';
import { SocialAvatar, SocialVerifiedTick } from './SocialAvatar';

/* ==================== MESSAGES VIEW ==================== */
export function MessagesView({
  token,
  currentUser,
  initialConversationId,
  onOpenProfile,
  onRefreshCounts,
}: {
  token: string;
  currentUser: SocialProfile;
  initialConversationId?: string | null;
  onOpenProfile: (idOrName: string) => void;
  onRefreshCounts: () => void;
}) {
  const [conversations, setConversations] = useState<SocialConversationSummary[]>([]);
  const [activeNotes, setActiveNotes] = useState<SocialNotePreview[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(initialConversationId || null);
  const [messages, setMessages] = useState<SocialMessage[]>([]);
  const [input, setInput] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const loadConversations = useCallback(async () => {
    const { res, data } = await fetchJsonSafe<{
      conversations?: SocialConversationSummary[];
      activeNotes?: SocialNotePreview[];
    }>('/api/social/conversations', { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) {
      if (Array.isArray(data.conversations)) setConversations(data.conversations);
      if (Array.isArray(data.activeNotes)) setActiveNotes(data.activeNotes);
    }
    setLoading(false);
  }, [token]);

  const loadMessages = useCallback(
    async (convId: string) => {
      const { res, data } = await fetchJsonSafe<{ messages?: SocialMessage[] }>(
        `/api/social/conversations/${encodeURIComponent(convId)}/messages`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (res.ok && Array.isArray(data.messages)) {
        setMessages(data.messages);
        onRefreshCounts();
      }
    },
    [token, onRefreshCounts],
  );

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (selectedId) {
      loadMessages(selectedId);
    }
  }, [selectedId, loadMessages]);

  const handleStartDirect = async (peerId: string) => {
    if (peerId === currentUser.id) return;
    const { res, data } = await fetchJsonSafe<{ conversationId?: string }>(
      '/api/social/conversations',
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ type: 'direct', peerId }),
      },
    );
    if (res.ok && data.conversationId) {
      setSelectedId(data.conversationId);
      loadConversations();
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || (!input.trim() && !mediaUrl.trim())) return;
    setSending(true);
    try {
      const { res, data } = await fetchJsonSafe<{ message?: SocialMessage }>(
        `/api/social/conversations/${encodeURIComponent(selectedId)}/messages`,
        {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            content: input.trim(),
            mediaUrl: mediaUrl.trim() || undefined,
            mediaType: mediaUrl.trim() ? 'image' : undefined,
          }),
        },
      );
      if (res.ok && data.message) {
        setMessages((prev) => [...prev, data.message!]);
        setInput('');
        setMediaUrl('');
        loadConversations();
      }
    } finally {
      setSending(false);
    }
  };

  const handleDeleteMsg = async (msgId: string) => {
    const { res } = await fetchJsonSafe(`/api/social/messages/${encodeURIComponent(msgId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) setMessages((prev) => prev.filter((m) => m.id !== msgId));
  };

  const selectedConv = conversations.find((c) => c.id === selectedId);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-white">Messages</h2>
        <span className="font-mono text-[11px] text-white/45">
          {conversations.length} chats
        </span>
      </div>

      {/* Active Notes Strip (inspired by attached reference screenshot) */}
      {activeNotes.length > 0 && (
        <div className="flex items-start gap-3 overflow-x-auto pb-2">
          {activeNotes.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => (n.id === currentUser.id ? onOpenProfile(n.username) : handleStartDirect(n.id))}
              className="flex flex-col items-center gap-1.5 shrink-0 w-16 group"
            >
              {n.noteText && (
                <span className="text-[10px] leading-tight text-white bg-[#171c20] border border-white/15 rounded-xl px-2 py-0.5 max-w-[72px] truncate">
                  {n.noteText}
                </span>
              )}
              <SocialAvatar
                name={n.displayName}
                src={n.avatarUrl}
                size="md"
                isOnline={n.isOnline}
              />
              <span className="text-[11px] text-white/75 group-hover:text-[#25F4EE] truncate w-full text-center">
                {n.id === currentUser.id ? 'You' : n.displayName.split(' ')[0]}
              </span>
            </button>
          ))}
        </div>
      )}

      {selectedId ? (
        <div className="bg-[#0b0d0f] border border-white/10 rounded-2xl overflow-hidden flex flex-col min-h-[420px]">
          <div className="px-4 py-3 border-b border-white/10 flex items-center gap-3 bg-[#0e1215]">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-white/80"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="font-semibold text-sm text-white truncate">
                {selectedConv?.title || 'Conversation'}
              </p>
              <p className="text-[11px] text-white/45">
                Messages are stored on VYBZ servers for participant access only.
              </p>
            </div>
          </div>

          <div className="flex-1 p-4 space-y-2.5 overflow-y-auto max-h-[380px]">
            {messages.length === 0 ? (
              <p className="text-xs text-white/45 text-center py-8">
                No messages yet. Say hello.
              </p>
            ) : (
              messages.map((m) => {
                const mine = m.senderId === currentUser.id;
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-sm ${
                        mine
                          ? 'bg-[#25F4EE] text-black'
                          : 'bg-[#171b20] text-white border border-white/10'
                      }`}
                    >
                      {!mine && (
                        <p className="text-[10px] font-semibold text-[#25F4EE] mb-0.5">
                          {m.senderName}
                        </p>
                      )}
                      {m.mediaUrl && (
                        <img
                          src={m.mediaUrl}
                          alt="Attachment"
                          referrerPolicy="no-referrer"
                          className="rounded-lg max-h-48 object-cover mb-1.5"
                        />
                      )}
                      {m.content && <p className="break-words whitespace-pre-wrap">{m.content}</p>}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5 px-1 text-[10px] font-mono text-white/40">
                      <span>{formatRelativeTime(m.createdAt)}</span>
                      {mine && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMsg(m.id)}
                          aria-label="Delete message"
                          className="hover:text-[#ff8aa1]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form onSubmit={handleSend} className="p-3 border-t border-white/10 space-y-2 bg-black/50">
            <input
              type="url"
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder="Optional image URL..."
              className="w-full min-h-[34px] bg-[#0b0d0f] border border-white/10 rounded-lg px-3 text-[11px] text-white outline-none"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Write a message..."
                className="flex-1 min-h-[42px] bg-[#0b0d0f] border border-white/15 focus:border-[#25F4EE] rounded-full px-4 text-sm text-white outline-none"
              />
              <button
                type="submit"
                disabled={sending || (!input.trim() && !mediaUrl.trim())}
                className="w-11 h-11 rounded-full bg-[#25F4EE] text-black flex items-center justify-center shrink-0 disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="bg-[#0b0d0f] border border-white/10 rounded-2xl divide-y divide-white/8 overflow-hidden">
          {loading ? (
            <p className="p-6 text-center text-sm text-white/50">Loading conversations...</p>
          ) : conversations.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <MessageCircle className="w-8 h-8 text-[#25F4EE]/70 mx-auto" />
              <p className="text-sm text-white/80 font-medium">No conversations yet</p>
              <p className="text-xs text-white/50">
                Open any member profile or friend card to start a direct message.
              </p>
            </div>
          ) : (
            conversations.map((c) => {
              const peer = c.members[0];
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedId(c.id)}
                  className="w-full p-3.5 flex items-center gap-3 hover:bg-white/5 transition-colors text-left"
                >
                  <SocialAvatar
                    name={peer?.displayName || c.title}
                    src={peer?.avatarUrl}
                    size="md"
                    isOnline={peer?.isOnline}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-sm text-white truncate inline-flex items-center gap-1">
                        {c.title}
                        {peer?.isVerified && <SocialVerifiedTick className="w-3.5 h-3.5" />}
                      </p>
                      <span className="text-[11px] font-mono text-white/40 shrink-0">
                        {c.lastMessage ? formatRelativeTime(c.lastMessage.createdAt) : ''}
                      </span>
                    </div>
                    <p className="text-xs text-white/55 truncate mt-0.5">
                      {c.lastMessage?.content || 'Tap to start chatting'}
                    </p>
                  </div>
                  {c.unreadCount > 0 && (
                    <span className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#25F4EE] text-black font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                      {c.unreadCount}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

/* ==================== FRIENDS VIEW ==================== */
export function FriendsView({
  token,
  onOpenProfile,
  onMessageUser,
  onRefreshCounts,
}: {
  token: string;
  onOpenProfile: (idOrName: string) => void;
  onMessageUser: (userId: string) => void;
  onRefreshCounts: () => void;
}) {
  const [subTab, setSubTab] = useState<'requests' | 'friends' | 'suggestions' | 'blocked'>('requests');
  const [received, setReceived] = useState<SocialFriendRequestItem[]>([]);
  const [sent, setSent] = useState<SocialFriendRequestItem[]>([]);
  const [friends, setFriends] = useState<SocialProfile[]>([]);
  const [suggestions, setSuggestions] = useState<SocialProfile[]>([]);
  const [blocked, setBlocked] = useState<Array<{ id: string; username: string; displayName: string; avatarUrl?: string }>>([]);
  const [loading, setLoading] = useState(true);

  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const loadData = useCallback(async () => {
    const { res, data } = await fetchJsonSafe<{
      receivedRequests?: SocialFriendRequestItem[];
      sentRequests?: SocialFriendRequestItem[];
      friends?: SocialProfile[];
      suggestions?: SocialProfile[];
      blocked?: Array<{ id: string; username: string; displayName: string; avatarUrl?: string }>;
    }>('/api/social/friends', { headers: { Authorization: `Bearer ${token}` } });
    if (res.ok) {
      setReceived(data.receivedRequests || []);
      setSent(data.sentRequests || []);
      setFriends(data.friends || []);
      setSuggestions(data.suggestions || []);
      setBlocked(data.blocked || []);
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRespond = async (requestId: string, action: 'accept' | 'reject' | 'cancel') => {
    await fetchJsonSafe(`/api/social/friends/requests/${encodeURIComponent(requestId)}/respond`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ action }),
    });
    loadData();
    onRefreshCounts();
  };

  const handleSendRequest = async (toUserId: string) => {
    await fetchJsonSafe('/api/social/friends/request', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ toUserId }),
    });
    loadData();
  };

  const handleUnblock = async (userId: string) => {
    await fetchJsonSafe(`/api/social/block/${encodeURIComponent(userId)}`, {
      method: 'POST',
      headers: authHeaders,
    });
    loadData();
  };

  return (
    <div className="space-y-4">
      <h2 className="font-display text-xl font-bold text-white">Friends & Network</h2>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            ['requests', `Requests (${received.length})`],
            ['friends', `Friends (${friends.length})`],
            ['suggestions', `Discover (${suggestions.length})`],
            ['blocked', `Blocked (${blocked.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              subTab === id ? 'bg-[#25F4EE] text-black' : 'bg-[#101316] text-white/75 border border-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-white/50 py-8 text-center">Loading network...</p>
      ) : subTab === 'requests' ? (
        <div className="space-y-3">
          {received.length === 0 && sent.length === 0 ? (
            <div className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-8 text-center text-sm text-white/55">
              No pending friend requests right now.
            </div>
          ) : (
            <>
              {received.map((req) => (
                <div
                  key={req.requestId}
                  className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProfile(req.user.username)}
                    className="flex items-center gap-3 min-w-0 text-left"
                  >
                    <SocialAvatar name={req.user.displayName} src={req.user.avatarUrl} size="md" />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-white truncate">{req.user.displayName}</p>
                      <p className="text-xs text-white/50 font-mono">
                        @{req.user.username}
                        {req.user.mutualFriendsCount > 0 ? ` · ${req.user.mutualFriendsCount} mutual` : ''}
                      </p>
                    </div>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRespond(req.requestId, 'accept')}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#25F4EE] text-black text-xs font-bold"
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespond(req.requestId, 'reject')}
                      className="min-h-[38px] px-3 rounded-xl bg-white/10 text-white/80 text-xs"
                    >
                      Decline
                    </button>
                  </div>
                </div>
              ))}
              {sent.map((req) => (
                <div
                  key={req.requestId}
                  className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SocialAvatar name={req.user.displayName} src={req.user.avatarUrl} size="md" />
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-white truncate">{req.user.displayName}</p>
                      <p className="text-xs text-white/45 font-mono">Request sent</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRespond(req.requestId, 'cancel')}
                    className="min-h-[36px] px-3 rounded-xl bg-white/10 text-white/75 text-xs"
                  >
                    Cancel
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      ) : subTab === 'friends' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {friends.length === 0 ? (
            <div className="col-span-full bg-[#0b0d0f] border border-white/10 rounded-2xl p-8 text-center text-sm text-white/55">
              You have not connected with friends yet. Check Discover to find real members.
            </div>
          ) : (
            friends.map((u) => (
              <div
                key={u.id}
                className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onOpenProfile(u.username)}
                  className="flex items-center gap-3 min-w-0 text-left"
                >
                  <SocialAvatar name={u.displayName} src={u.avatarUrl} size="md" isOnline={u.isOnline} />
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-white truncate inline-flex items-center gap-1">
                      {u.displayName}
                      {u.isVerified && <SocialVerifiedTick className="w-3.5 h-3.5" />}
                    </p>
                    <p className="text-xs text-white/50 font-mono truncate">@{u.username}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onMessageUser(u.id)}
                  className="w-10 h-10 rounded-xl bg-[#25F4EE]/15 text-[#25F4EE] flex items-center justify-center shrink-0"
                  aria-label="Message friend"
                >
                  <MessageCircle className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      ) : subTab === 'suggestions' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {suggestions.length === 0 ? (
            <div className="col-span-full bg-[#0b0d0f] border border-white/10 rounded-2xl p-8 text-center text-sm text-white/55">
              No additional member suggestions right now. Invite your crew to join VYBZ Social.
            </div>
          ) : (
            suggestions.map((u) => (
              <div
                key={u.id}
                className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <button
                  type="button"
                  onClick={() => onOpenProfile(u.username)}
                  className="flex items-center gap-3 min-w-0 text-left"
                >
                  <SocialAvatar name={u.displayName} src={u.avatarUrl} size="md" />
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-white truncate inline-flex items-center gap-1">
                      {u.displayName}
                      {u.isVerified && <SocialVerifiedTick className="w-3.5 h-3.5" />}
                    </p>
                    <p className="text-xs text-white/50 font-mono truncate">
                      @{u.username}
                      {u.location ? ` · ${u.location}` : ''}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleSendRequest(u.id)}
                  className="min-h-[38px] px-3 rounded-xl bg-[#25F4EE] text-black text-xs font-bold inline-flex items-center gap-1 shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {blocked.length === 0 ? (
            <p className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-8 text-center text-sm text-white/55">
              Your blocked list is empty.
            </p>
          ) : (
            blocked.map((b) => (
              <div
                key={b.id}
                className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <SocialAvatar name={b.displayName} src={b.avatarUrl} size="sm" />
                  <span className="text-sm text-white">{b.displayName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleUnblock(b.id)}
                  className="min-h-[36px] px-3 rounded-xl bg-white/10 text-xs text-white"
                >
                  Unblock
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/* ==================== NOTIFICATIONS VIEW ==================== */
export function NotificationsView({
  token,
  onOpenProfile,
  onRefreshCounts,
}: {
  token: string;
  onOpenProfile: (idOrName: string) => void;
  onRefreshCounts: () => void;
}) {
  const [items, setItems] = useState<SocialNotification[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const { res, data } = await fetchJsonSafe<{ notifications?: SocialNotification[] }>(
      '/api/social/notifications',
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (res.ok && Array.isArray(data.notifications)) setItems(data.notifications);
    setLoading(false);
  }, [token]);

  useEffect(() => {
    load();
  }, [load]);

  const markAllRead = async () => {
    await fetchJsonSafe('/api/social/notifications/read-all', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    setItems((prev) => prev.map((n) => ({ ...n, readAt: n.readAt || new Date().toISOString() })));
    onRefreshCounts();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl font-bold text-white">Notifications</h2>
        {items.some((n) => !n.readAt) && (
          <button
            type="button"
            onClick={markAllRead}
            className="text-xs text-[#25F4EE] hover:underline inline-flex items-center gap-1"
          >
            <CheckCheck className="w-4 h-4" /> Mark all read
          </button>
        )}
      </div>

      <div className="bg-[#0b0d0f] border border-white/10 rounded-2xl divide-y divide-white/8 overflow-hidden">
        {loading ? (
          <p className="p-6 text-center text-sm text-white/50">Loading notifications...</p>
        ) : items.length === 0 ? (
          <div className="p-8 text-center space-y-2">
            <Bell className="w-8 h-8 text-[#25F4EE]/70 mx-auto" />
            <p className="text-sm text-white/75">You are all caught up.</p>
          </div>
        ) : (
          items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => {
                if (n.actorUsername) onOpenProfile(n.actorUsername);
              }}
              className={`w-full p-4 flex items-start gap-3 text-left transition-colors hover:bg-white/5 ${
                !n.readAt ? 'bg-[#25F4EE]/[0.05]' : ''
              }`}
            >
              <SocialAvatar name={n.actorName || 'VYBZ'} src={n.actorAvatarUrl} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-white/90">{n.message}</p>
                <p className="text-[11px] font-mono text-white/45 mt-0.5">
                  {formatRelativeTime(n.createdAt)} · {n.type.replace('_', ' ')}
                </p>
              </div>
              {!n.readAt && <span className="w-2.5 h-2.5 rounded-full bg-[#25F4EE] mt-2 shrink-0" />}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

/* ==================== CREATOR DASHBOARD VIEW ==================== */
export function CreatorDashboardView({
  token,
  onNavigateWebsite,
}: {
  token: string;
  onNavigateWebsite: (path: RoutePath) => void;
}) {
  const [stats, setStats] = useState<SocialDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchJsonSafe<{ dashboard?: SocialDashboardStats }>('/api/social/dashboard', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(({ res, data }) => {
        if (res.ok && data.dashboard) setStats(data.dashboard);
      })
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return <p className="text-sm text-white/50 py-10 text-center">Loading dashboard...</p>;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Creator Dashboard</h2>
          <p className="text-xs text-white/55">Real live metrics from your VYBZ Social activity</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateWebsite('/creator-network')}
          className="min-h-[38px] px-3.5 rounded-xl bg-[#25F4EE] text-black text-xs font-bold whitespace-nowrap shrink-0"
        >
          Earnings Portal
        </button>
      </div>

      {/* 2x2 Analytics Grid (matching reference screenshot structure in VYBZ dark theme) */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Post Views', value: stats?.totalViews ?? 0 },
          { label: 'Interactions', value: stats?.totalInteractions ?? 0 },
          { label: 'Followers', value: stats?.followersCount ?? 0 },
          { label: 'Published Posts', value: stats?.postsCount ?? 0 },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 space-y-1"
          >
            <p className="text-xs text-white/55">{card.label}</p>
            <p className="font-display text-2xl font-bold text-white tabular-nums">
              {card.value.toLocaleString()}
            </p>
          </div>
        ))}
      </div>

      <section className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 space-y-2">
        <h3 className="font-display font-bold text-base text-white">Content</h3>
        {stats?.recentPost ? (
          <div className="bg-black border border-white/10 rounded-xl p-3">
            <p className="text-sm text-white/90 line-clamp-2">{stats.recentPost.content || 'Media post'}</p>
            <p className="text-[11px] font-mono text-white/50 mt-1">
              {stats.recentPost.viewsCount} views · {stats.recentPost.totalReactions} reactions ·{' '}
              {stats.recentPost.commentsCount} comments
            </p>
          </div>
        ) : (
          <p className="text-sm text-white/50 bg-black border border-white/8 rounded-xl p-3.5">
            You have not published any posts yet.
          </p>
        )}
      </section>

      <section className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 space-y-2">
        <h3 className="font-display font-bold text-base text-white">Community</h3>
        {stats && stats.recentComments.length > 0 ? (
          <div className="space-y-2">
            {stats.recentComments.map((c) => (
              <div key={c.id} className="bg-black border border-white/10 rounded-xl p-3 flex gap-2.5">
                <SocialAvatar name={c.authorName} src={c.authorAvatarUrl} size="xs" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-white">{c.authorName}</p>
                  <p className="text-xs text-white/75">{c.content}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-white/50 bg-black border border-white/8 rounded-xl p-3.5">
            No comments awaiting reply right now.
          </p>
        )}
      </section>

      <section className="bg-gradient-to-br from-[#072628] to-[#0b0d0f] border border-[#25F4EE]/30 rounded-2xl p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#25F4EE]" />
          <h3 className="font-display font-bold text-base text-white">Monetization & Payouts</h3>
        </div>
        <p className="text-xs text-white/70">
          Join active VYBZ Sound Campaigns, submit TikTok links for review, and choose from our 5-tier membership plans (Free 35% fee, $29.99, $72, $115, or Custom Plan Premium).
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigateWebsite('/creator-network')}
            className="min-h-[38px] px-4 rounded-xl bg-[#25F4EE] text-black text-xs font-bold"
          >
            Open Creator Portal
          </button>
          <button
            type="button"
            onClick={() => onNavigateWebsite('/artists')}
            className="min-h-[38px] px-4 rounded-xl bg-white/10 text-white text-xs font-semibold"
          >
            Artist Sound Hub
          </button>
        </div>
      </section>
    </div>
  );
}

/* ==================== MUSIC HUB VIEW ==================== */
export function MusicHubView({
  onNavigateWebsite,
}: {
  onNavigateWebsite: (path: RoutePath) => void;
}) {
  const [campaigns, setCampaigns] = useState<SocialMusicCampaign[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchJsonSafe<{ campaigns?: SocialMusicCampaign[] }>('/api/social/music')
      .then(({ res, data }) => {
        if (res.ok && Array.isArray(data.campaigns)) setCampaigns(data.campaigns);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Music & Sound Campaigns</h2>
          <p className="text-xs text-white/55">Official live campaigns from VYBZ NETWORK artists</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateWebsite('/artists')}
          className="min-h-[38px] px-3 rounded-xl bg-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0"
        >
          Promote Track
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-white/50 py-8 text-center">Loading campaigns...</p>
      ) : campaigns.length === 0 ? (
        <div className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-8 text-center space-y-2">
          <Music2 className="w-8 h-8 text-[#25F4EE]/70 mx-auto" />
          <p className="text-sm text-white/75">No active sound campaigns published yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {campaigns.map((c) => (
            <div
              key={c.id}
              className="bg-[#0b0d0f] border border-white/12 rounded-2xl overflow-hidden flex flex-col"
            >
              {c.coverImageUrl && (
                <img
                  src={c.coverImageUrl}
                  alt={c.soundTitle}
                  referrerPolicy="no-referrer"
                  className="w-full h-36 object-cover bg-black"
                />
              )}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] text-[#25F4EE]">
                    Pool ${Number(c.prizePoolUsd || 0).toLocaleString()} · {c.artistStageName}
                  </p>
                  <h3 className="font-display font-bold text-base text-white mt-0.5">{c.title}</h3>
                  <p className="text-xs text-white/60 mt-1 line-clamp-2">{c.requirements}</p>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={c.soundUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[38px] rounded-xl bg-[#25F4EE] text-black text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    Use Sound <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onNavigateWebsite('/creator-network')}
                    className="min-h-[38px] px-3 rounded-xl bg-white/10 text-xs text-white font-semibold"
                  >
                    Submit Link
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==================== COMMUNITY HUB: GROUPS / PAGES / EVENTS / MARKETPLACE ==================== */
export function CommunityHubView({
  mode,
  token,
  onMessageUser,
  onReport,
}: {
  mode: 'groups' | 'pages' | 'events' | 'marketplace';
  token: string;
  onMessageUser: (userId: string) => void;
  onReport: (targetType: 'group' | 'page' | 'listing', targetId: string) => void;
}) {
  const [groups, setGroups] = useState<SocialGroup[]>([]);
  const [pages, setPages] = useState<SocialPage[]>([]);
  const [events, setEvents] = useState<SocialEvent[]>([]);
  const [listings, setListings] = useState<SocialListing[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [formTitle, setFormTitle] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formExtra, setFormExtra] = useState('');
  const [formPrice, setFormPrice] = useState('0');
  const [formImage, setFormImage] = useState('');
  const [loading, setLoading] = useState(true);

  const authHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const load = useCallback(async () => {
    setLoading(true);
    const { res, data } = await fetchJsonSafe<Record<string, unknown>>(`/api/social/${mode}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      if (mode === 'groups') setGroups((data.groups as SocialGroup[]) || []);
      if (mode === 'pages') setPages((data.pages as SocialPage[]) || []);
      if (mode === 'events') setEvents((data.events as SocialEvent[]) || []);
      if (mode === 'marketplace') setListings((data.listings as SocialListing[]) || []);
    }
    setLoading(false);
  }, [mode, token]);

  useEffect(() => {
    load();
    setShowCreate(false);
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    let payload: Record<string, unknown> = {};
    if (mode === 'groups') {
      payload = { name: formTitle, description: formDesc, category: formExtra || 'Music & Culture', privacy: 'public' };
    } else if (mode === 'pages') {
      payload = { name: formTitle, bio: formDesc, category: formExtra || 'creator', coverUrl: formImage || undefined };
    } else if (mode === 'events') {
      payload = {
        title: formTitle,
        description: formDesc,
        location: formExtra || 'Online',
        startsAt: formPrice && formPrice !== '0' ? formPrice : new Date(Date.now() + 86400000 * 3).toISOString(),
        visibility: 'public',
      };
    } else {
      payload = {
        title: formTitle,
        description: formDesc,
        location: formExtra,
        priceUsd: Number(formPrice || 0),
        images: formImage ? [formImage] : [],
      };
    }
    const { res } = await fetchJsonSafe(`/api/social/${mode}`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setShowCreate(false);
      setFormTitle('');
      setFormDesc('');
      setFormExtra('');
      setFormPrice('0');
      setFormImage('');
      load();
    }
  };

  const titleMap = {
    groups: 'Groups',
    pages: 'Pages',
    events: 'Events',
    marketplace: 'Marketplace',
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold text-white">{titleMap[mode]}</h2>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="min-h-[38px] px-3.5 rounded-xl bg-[#25F4EE] text-black text-xs font-bold inline-flex items-center gap-1"
        >
          <Plus className="w-4 h-4" /> Create
        </button>
      </div>

      {mode === 'marketplace' && (
        <p className="text-xs text-white/55 bg-[#0b0d0f] border border-white/10 rounded-xl px-3.5 py-2.5">
          Direct member-to-member listings. Payment settlement is coordinated directly between buyer and seller (no in-app escrow active yet).
        </p>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-[#0b0d0f] border border-[#25F4EE]/30 rounded-2xl p-4 space-y-3"
        >
          <input
            type="text"
            required
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            placeholder={mode === 'events' ? 'Event title' : mode === 'marketplace' ? 'Item or service title' : 'Name'}
            className="w-full min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-sm text-white outline-none"
          />
          <textarea
            rows={2}
            value={formDesc}
            onChange={(e) => setFormDesc(e.target.value)}
            placeholder="Description..."
            className="w-full bg-black border border-white/15 rounded-xl p-3 text-sm text-white outline-none resize-none"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={formExtra}
              onChange={(e) => setFormExtra(e.target.value)}
              placeholder={
                mode === 'groups'
                  ? 'Category (e.g. Afrobeats)'
                  : mode === 'pages'
                    ? 'artist / label / brand / creator'
                    : 'Location'
              }
              className="w-full min-h-[40px] bg-black border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
            />
            {mode === 'marketplace' ? (
              <input
                type="number"
                min="0"
                step="0.01"
                value={formPrice}
                onChange={(e) => setFormPrice(e.target.value)}
                placeholder="Price USD"
                className="w-full min-h-[40px] bg-black border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
              />
            ) : mode === 'events' ? (
              <input
                type="datetime-local"
                value={formPrice === '0' ? '' : formPrice}
                onChange={(e) => setFormPrice(e.target.value)}
                className="w-full min-h-[40px] bg-black border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
              />
            ) : (
              <input
                type="url"
                value={formImage}
                onChange={(e) => setFormImage(e.target.value)}
                placeholder="Cover URL (optional)"
                className="w-full min-h-[40px] bg-black border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
              />
            )}
          </div>
          {mode === 'marketplace' && (
            <input
              type="url"
              value={formImage}
              onChange={(e) => setFormImage(e.target.value)}
              placeholder="Image URL (optional)"
              className="w-full min-h-[40px] bg-black border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
            />
          )}
          <button
            type="submit"
            className="min-h-[42px] px-5 rounded-xl bg-[#25F4EE] text-black text-xs font-bold"
          >
            Publish {titleMap[mode]}
          </button>
        </form>
      )}

      {loading ? (
        <p className="text-sm text-white/50 py-8 text-center">Loading {mode}...</p>
      ) : mode === 'groups' ? (
        groups.length === 0 ? (
          <p className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-8 text-center text-sm text-white/55">
            No groups created yet. Start the first VYBZ community group.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {groups.map((g) => (
              <div key={g.id} className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-white">{g.name}</h3>
                    <p className="text-[11px] font-mono text-white/50">
                      {g.category} · {g.privacy} · {g.membersCount} members
                    </p>
                  </div>
                  <button type="button" onClick={() => onReport('group', g.id)} aria-label="Report group" className="text-white/40 hover:text-white">
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-white/70 line-clamp-2">{g.description}</p>
                <button
                  type="button"
                  onClick={async () => {
                    await fetchJsonSafe(`/api/social/groups/${encodeURIComponent(g.id)}/${g.isMember ? 'leave' : 'join'}`, {
                      method: 'POST',
                      headers: authHeaders,
                    });
                    load();
                  }}
                  className={`w-full min-h-[38px] rounded-xl text-xs font-bold ${
                    g.isMember ? 'bg-white/10 text-white' : 'bg-[#25F4EE] text-black'
                  }`}
                >
                  {g.isMember ? 'Joined · Leave' : 'Join Group'}
                </button>
              </div>
            ))}
          </div>
        )
      ) : mode === 'pages' ? (
        pages.length === 0 ? (
          <p className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-8 text-center text-sm text-white/55">
            No artist, label, or brand pages created yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pages.map((p) => (
              <div key={p.id} className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display font-bold text-white inline-flex items-center gap-1">
                      {p.name}
                      {p.isVerified && <SocialVerifiedTick className="w-3.5 h-3.5" />}
                    </h3>
                    <p className="text-[11px] font-mono text-white/50 capitalize">
                      {p.category} · {p.followersCount} followers
                    </p>
                  </div>
                  <button type="button" onClick={() => onReport('page', p.id)} aria-label="Report page" className="text-white/40 hover:text-white">
                    <Flag className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-white/70 line-clamp-2">{p.bio}</p>
                <button
                  type="button"
                  onClick={async () => {
                    await fetchJsonSafe(`/api/social/pages/${encodeURIComponent(p.id)}/follow`, {
                      method: 'POST',
                      headers: authHeaders,
                    });
                    load();
                  }}
                  className={`w-full min-h-[38px] rounded-xl text-xs font-bold ${
                    p.isFollowing ? 'bg-white/10 text-white' : 'bg-[#25F4EE] text-black'
                  }`}
                >
                  {p.isFollowing ? 'Following' : 'Follow Page'}
                </button>
              </div>
            ))}
          </div>
        )
      ) : mode === 'events' ? (
        events.length === 0 ? (
          <p className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-8 text-center text-sm text-white/55">
            No upcoming events listed yet.
          </p>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => (
              <div key={ev.id} className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-4 space-y-2">
                <p className="font-mono text-[11px] text-[#25F4EE]">
                  {new Date(ev.startsAt).toLocaleString()} · {ev.location}
                </p>
                <h3 className="font-display font-bold text-base text-white">{ev.title}</h3>
                <p className="text-xs text-white/70">{ev.description}</p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await fetchJsonSafe(`/api/social/events/${encodeURIComponent(ev.id)}/rsvp`, {
                        method: 'POST',
                        headers: authHeaders,
                        body: JSON.stringify({ status: ev.myRsvp === 'going' ? 'none' : 'going' }),
                      });
                      load();
                    }}
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1 ${
                      ev.myRsvp === 'going' ? 'bg-[#25F4EE] text-black' : 'bg-white/10 text-white'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" /> Going ({ev.goingCount || 0})
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetchJsonSafe(`/api/social/events/${encodeURIComponent(ev.id)}/rsvp`, {
                        method: 'POST',
                        headers: authHeaders,
                        body: JSON.stringify({ status: ev.myRsvp === 'interested' ? 'none' : 'interested' }),
                      });
                      load();
                    }}
                    className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold ${
                      ev.myRsvp === 'interested' ? 'bg-[#25F4EE]/20 text-[#25F4EE]' : 'bg-white/5 text-white/75'
                    }`}
                  >
                    Interested ({ev.interestedCount || 0})
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : listings.length === 0 ? (
        <p className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-8 text-center text-sm text-white/55">
          No marketplace listings published yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {listings.map((item) => (
            <div key={item.id} className="bg-[#0b0d0f] border border-white/10 rounded-2xl overflow-hidden flex flex-col">
              {item.images[0] && (
                <img
                  src={item.images[0]}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-36 object-cover bg-black"
                />
              )}
              <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-display font-bold text-[#25F4EE] text-lg tabular-nums">
                      ${item.priceUsd.toLocaleString()}
                    </p>
                    <button type="button" onClick={() => onReport('listing', item.id)} aria-label="Report listing" className="text-white/40 hover:text-white">
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <h3 className="font-semibold text-sm text-white">{item.title}</h3>
                  <p className="text-xs text-white/55 line-clamp-2 mt-0.5">{item.description}</p>
                  <p className="text-[11px] font-mono text-white/45 mt-1">
                    {item.location || 'Africa'} · {item.status}
                  </p>
                </div>
                {!item.isMine && (
                  <button
                    type="button"
                    onClick={() => onMessageUser(item.sellerId)}
                    className="w-full min-h-[38px] rounded-xl bg-[#25F4EE] text-black text-xs font-bold"
                  >
                    Message Seller
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==================== SEARCH VIEW ==================== */
export function SearchView({
  token,
  onOpenProfile,
  onSelectHashtag,
}: {
  token: string;
  onOpenProfile: (idOrName: string) => void;
  onSelectHashtag: (tag: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{
    users: SocialProfile[];
    posts: SocialPost[];
    groups: SocialGroup[];
    pages: SocialPage[];
    hashtags: Array<{ tag: string; count: number }>;
    campaigns: SocialMusicCampaign[];
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<{
        users?: SocialProfile[];
        posts?: SocialPost[];
        groups?: SocialGroup[];
        pages?: SocialPage[];
        hashtags?: Array<{ tag: string; count: number }>;
        campaigns?: SocialMusicCampaign[];
      }>(`/api/social/search?q=${encodeURIComponent(query.trim())}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setResults({
          users: data.users || [],
          posts: data.posts || [],
          groups: data.groups || [],
          pages: data.pages || [],
          hashtags: data.hashtags || [],
          campaigns: data.campaigns || [],
        });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={runSearch} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, posts, sounds, groups, #hashtags..."
            className="w-full min-h-[44px] bg-[#0b0d0f] border border-white/15 focus:border-[#25F4EE] rounded-full pl-10 pr-4 text-sm text-white outline-none"
          />
        </div>
        <button
          type="submit"
          className="min-h-[44px] px-5 rounded-full bg-[#25F4EE] text-black text-sm font-bold shrink-0"
        >
          Search
        </button>
      </form>

      {loading && <p className="text-sm text-white/50 text-center py-6">Searching...</p>}

      {results && !loading && (
        <div className="space-y-4">
          {results.users.length === 0 &&
          results.posts.length === 0 &&
          results.groups.length === 0 &&
          results.campaigns.length === 0 &&
          results.hashtags.length === 0 ? (
            <p className="bg-[#0b0d0f] border border-white/10 rounded-2xl p-8 text-center text-sm text-white/55">
              No matching records found for “{query}”.
            </p>
          ) : (
            <>
              {results.users.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-white/50">People</h3>
                  {results.users.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => onOpenProfile(u.username)}
                      className="w-full bg-[#0b0d0f] border border-white/10 rounded-xl p-3 flex items-center gap-3 text-left hover:border-[#25F4EE]/40"
                    >
                      <SocialAvatar name={u.displayName} src={u.avatarUrl} size="sm" />
                      <div>
                        <p className="text-sm font-semibold text-white">{u.displayName}</p>
                        <p className="text-xs font-mono text-white/50">@{u.username}</p>
                      </div>
                    </button>
                  ))}
                </section>
              )}

              {results.hashtags.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-white/50">Hashtags</h3>
                  <div className="flex flex-wrap gap-2">
                    {results.hashtags.map((h) => (
                      <button
                        key={h.tag}
                        type="button"
                        onClick={() => onSelectHashtag(h.tag)}
                        className="px-3 py-1.5 rounded-xl bg-[#0b0d0f] border border-white/10 text-xs text-[#25F4EE]"
                      >
                        #{h.tag} · {h.count}
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {results.campaigns.length > 0 && (
                <section className="space-y-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-white/50">Sound Campaigns</h3>
                  {results.campaigns.map((c) => (
                    <a
                      key={c.id}
                      href={c.soundUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block bg-[#0b0d0f] border border-white/10 rounded-xl p-3 hover:border-[#25F4EE]/40"
                    >
                      <p className="text-sm font-semibold text-white">{c.title}</p>
                      <p className="text-xs text-[#25F4EE] font-mono">{c.artistStageName}</p>
                    </a>
                  ))}
                </section>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ==================== MENU GRID VIEW (inspired by attached reference screenshot) ==================== */
export function MenuGridView({
  profile,
  onSelectView,
  onEditProfile,
  onNavigateWebsite,
  onLogout,
}: {
  profile: SocialProfile;
  onSelectView: (view: string) => void;
  onEditProfile: () => void;
  onNavigateWebsite: (path: RoutePath) => void;
  onLogout: () => void;
}) {
  const tiles = [
    { id: 'dashboard', label: 'Creator Dashboard', icon: BarChart3, tone: 'text-[#25F4EE]' },
    { id: 'messages', label: 'Messages', icon: MessageCircle, tone: 'text-[#25F4EE]' },
    { id: 'friends', label: 'Friends', icon: UserCheck, tone: 'text-white' },
    { id: 'videos', label: 'Videos & Reels', icon: Video, tone: 'text-white' },
    { id: 'music', label: 'Music Hub', icon: Music2, tone: 'text-[#25F4EE]' },
    { id: 'groups', label: 'Groups', icon: Users, tone: 'text-white' },
    { id: 'pages', label: 'Pages', icon: Globe, tone: 'text-white' },
    { id: 'marketplace', label: 'Marketplace', icon: ShoppingBag, tone: 'text-[#25F4EE]' },
    { id: 'events', label: 'Events', icon: Calendar, tone: 'text-white' },
    { id: 'saved', label: 'Saved Posts', icon: Bookmark, tone: 'text-white' },
  ];

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => onSelectView('profile')}
        className="w-full bg-[#0b0d0f] border border-white/12 rounded-2xl p-4 flex items-center gap-3.5 text-left hover:border-[#25F4EE]/40 transition-colors"
      >
        <SocialAvatar name={profile.displayName} src={profile.avatarUrl} size="lg" isOnline={profile.isOnline} />
        <div className="min-w-0">
          <p className="font-display text-lg font-bold text-white inline-flex items-center gap-1.5">
            {profile.displayName}
            {profile.isVerified && <SocialVerifiedTick className="w-4 h-4" />}
          </p>
          <p className="text-xs font-mono text-white/55">@{profile.username} · View profile</p>
        </div>
      </button>

      <div className="grid grid-cols-2 gap-3">
        {tiles.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectView(t.id)}
              className="bg-[#0b0d0f] border border-white/10 hover:border-[#25F4EE]/40 rounded-2xl p-4 flex flex-col items-start gap-2.5 text-left transition-colors min-h-[86px]"
            >
              <Icon className={`w-6 h-6 ${t.tone}`} />
              <span className="font-semibold text-sm text-white">{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-2 pt-2">
        <button
          type="button"
          onClick={onEditProfile}
          className="w-full min-h-[44px] bg-[#0b0d0f] border border-white/10 rounded-xl px-4 flex items-center gap-3 text-sm text-white hover:bg-white/5"
        >
          <Settings className="w-4 h-4 text-[#25F4EE]" /> Profile & Privacy Settings
        </button>
        <button
          type="button"
          onClick={() => onNavigateWebsite('/')}
          className="w-full min-h-[44px] bg-[#0b0d0f] border border-white/10 rounded-xl px-4 flex items-center gap-3 text-sm text-white hover:bg-white/5"
        >
          <ExternalLink className="w-4 h-4 text-white/65" /> Back to VYBZ Website
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[44px] bg-[#FE2C55]/10 border border-[#FE2C55]/30 rounded-xl px-4 flex items-center gap-3 text-sm text-[#ffb4c2] hover:bg-[#FE2C55]/20"
        >
          <LogOut className="w-4 h-4" /> Sign Out
        </button>
      </div>
    </div>
  );
}
