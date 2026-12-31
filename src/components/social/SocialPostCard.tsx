import React, { useState } from 'react';
import {
  Bookmark,
  ExternalLink,
  Flag,
  Flame,
  Globe,
  Heart,
  Lock,
  MessageCircle,
  MoreHorizontal,
  Music2,
  Pencil,
  Send,
  Share2,
  ThumbsUp,
  Trash2,
  Users,
} from 'lucide-react';
import { fetchJsonSafe } from '../../lib/safeFetch';
import {
  formatRelativeTime,
  SocialComment,
  SocialPost,
  SocialReactionType,
} from '../../types/social';
import { SocialAvatar, SocialVerifiedTick } from './SocialAvatar';

interface SocialPostCardProps {
  post: SocialPost;
  currentUserId: string;
  token: string;
  onPostUpdated: (updated: SocialPost) => void;
  onPostDeleted: (postId: string) => void;
  onOpenProfile: (usernameOrId: string) => void;
  onHashtagClick: (tag: string) => void;
  onReport: (targetType: 'post' | 'comment', targetId: string) => void;
}

const REACTION_OPTIONS: Array<{ type: SocialReactionType; label: string; icon: React.ReactNode }> = [
  { type: 'like', label: 'Like', icon: <ThumbsUp className="w-4 h-4" /> },
  { type: 'love', label: 'Love', icon: <Heart className="w-4 h-4" /> },
  { type: 'fire', label: 'Fire', icon: <Flame className="w-4 h-4" /> },
];

export function SocialPostCard({
  post,
  currentUserId,
  token,
  onPostUpdated,
  onPostDeleted,
  onOpenProfile,
  onHashtagClick,
  onReport,
}: SocialPostCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(post.content);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<SocialComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [mediaErrors, setMediaErrors] = useState<Record<string, boolean>>({});
  const [shareCopied, setShareCopied] = useState(false);

  const isMine = post.authorId === currentUserId;
  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const handleReact = async (type: SocialReactionType) => {
    const { res, data } = await fetchJsonSafe<{ post?: SocialPost }>(
      `/api/social/posts/${encodeURIComponent(post.id)}/react`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ type }),
      },
    );
    if (res.ok && data.post) onPostUpdated(data.post);
  };

  const handleSaveToggle = async () => {
    const { res, data } = await fetchJsonSafe<{ isSaved?: boolean }>(
      `/api/social/posts/${encodeURIComponent(post.id)}/save`,
      { method: 'POST', headers: authHeaders },
    );
    if (res.ok && typeof data.isSaved === 'boolean') {
      onPostUpdated({ ...post, isSaved: data.isSaved });
    }
  };

  const handleShare = async () => {
    const { res, data } = await fetchJsonSafe<{ sharesCount?: number }>(
      `/api/social/posts/${encodeURIComponent(post.id)}/share`,
      { method: 'POST', headers: authHeaders },
    );
    if (res.ok && typeof data.sharesCount === 'number') {
      onPostUpdated({ ...post, sharesCount: data.sharesCount });
    }
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/app?post=${post.id}`);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 1800);
    } catch {
      // Clipboard optional in restricted contexts
    }
  };

  const handleSaveEdit = async () => {
    if (!editText.trim()) return;
    setBusy(true);
    try {
      const { res, data } = await fetchJsonSafe<{ post?: SocialPost }>(
        `/api/social/posts/${encodeURIComponent(post.id)}`,
        {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify({ content: editText.trim() }),
        },
      );
      if (res.ok && data.post) {
        onPostUpdated(data.post);
        setEditing(false);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    setMenuOpen(false);
    try {
      const { res } = await fetchJsonSafe(`/api/social/posts/${encodeURIComponent(post.id)}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (res.ok) onPostDeleted(post.id);
    } finally {
      setBusy(false);
    }
  };

  const loadComments = async () => {
    setCommentsLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<{ comments?: SocialComment[] }>(
        `/api/social/posts/${encodeURIComponent(post.id)}/comments`,
        { headers: authHeaders },
      );
      if (res.ok && Array.isArray(data.comments)) setComments(data.comments);
    } finally {
      setCommentsLoading(false);
    }
  };

  const toggleComments = () => {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (next) loadComments();
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    setBusy(true);
    try {
      const { res, data } = await fetchJsonSafe<{ comment?: SocialComment }>(
        `/api/social/posts/${encodeURIComponent(post.id)}/comments`,
        {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ content: commentInput.trim() }),
        },
      );
      if (res.ok && data.comment) {
        setComments((prev) => [...prev, data.comment!]);
        setCommentInput('');
        onPostUpdated({ ...post, commentsCount: post.commentsCount + 1 });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const { res } = await fetchJsonSafe(`/api/social/comments/${encodeURIComponent(commentId)}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    if (res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      onPostUpdated({ ...post, commentsCount: Math.max(0, post.commentsCount - 1) });
    }
  };

  const renderContentWithTags = (text: string) => {
    const parts = text.split(/(#[a-zA-Z0-9_]{2,40}|@[a-zA-Z0-9._]{3,30})/g);
    return parts.map((part, idx) => {
      if (part.startsWith('#')) {
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onHashtagClick(part.slice(1))}
            className="text-[#25F4EE] hover:underline font-medium"
          >
            {part}
          </button>
        );
      }
      if (part.startsWith('@')) {
        return (
          <button
            key={idx}
            type="button"
            onClick={() => onOpenProfile(part.slice(1))}
            className="text-[#25F4EE] hover:underline font-medium"
          >
            {part}
          </button>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  const VisibilityIcon =
    post.visibility === 'private' ? Lock : post.visibility === 'friends' ? Users : Globe;

  return (
    <article className="bg-[#0b0d0f] border border-white/10 rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 pt-4 pb-3 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onOpenProfile(post.author.username || post.author.id)}
            className="shrink-0"
          >
            <SocialAvatar
              name={post.author.displayName}
              src={post.author.avatarUrl}
              size="md"
            />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => onOpenProfile(post.author.username || post.author.id)}
                className="font-semibold text-sm text-white hover:text-[#25F4EE] transition-colors truncate"
              >
                {post.author.displayName}
              </button>
              {post.author.isVerified && <SocialVerifiedTick className="w-3.5 h-3.5" />}
              {post.groupName && (
                <span className="text-xs text-white/55 truncate">in {post.groupName}</span>
              )}
              {post.pageName && (
                <span className="text-xs text-[#25F4EE]/80 truncate">· {post.pageName}</span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-white/50 font-mono">
              <span>@{post.author.username}</span>
              <span>·</span>
              <span>{formatRelativeTime(post.createdAt)}</span>
              {post.editedAt && (
                <>
                  <span>·</span>
                  <span>edited</span>
                </>
              )}
              <span>·</span>
              <VisibilityIcon className="w-3 h-3 inline" />
            </div>
          </div>
        </div>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Post options"
            className="w-9 h-9 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {menuOpen && (
            <div className="absolute right-0 mt-1 w-44 rounded-xl bg-[#14171a] border border-white/15 shadow-2xl py-1 z-20 text-sm">
              {isMine ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditText(post.content);
                      setEditing(true);
                      setMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left text-white/85 hover:bg-white/10 flex items-center gap-2"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit post
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    disabled={busy}
                    className="w-full px-3 py-2 text-left text-[#ff8aa1] hover:bg-[#FE2C55]/15 flex items-center gap-2"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete post
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onReport('post', post.id);
                  }}
                  className="w-full px-3 py-2 text-left text-white/85 hover:bg-white/10 flex items-center gap-2"
                >
                  <Flag className="w-3.5 h-3.5" /> Report post
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="px-4 pb-3">
        {editing ? (
          <div className="space-y-2">
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              rows={3}
              className="w-full bg-black border border-white/20 focus:border-[#25F4EE] rounded-xl p-3 text-sm text-white outline-none resize-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="px-3 py-1.5 rounded-lg text-xs text-white/70 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={busy}
                className="px-3.5 py-1.5 rounded-lg bg-[#25F4EE] text-black text-xs font-bold"
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          post.content && (
            <p className="text-[14.5px] leading-relaxed text-white/92 whitespace-pre-wrap break-words">
              {renderContentWithTags(post.content)}
            </p>
          )
        )}
      </div>

      {/* Media */}
      {post.media.length > 0 && (
        <div className={`grid gap-0.5 ${post.media.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {post.media.map((m) => {
            if (m.type === 'video') {
              return (
                <div key={m.id} className="bg-black border-y border-white/5">
                  <video
                    src={m.url}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full max-h-[460px] object-contain bg-black"
                  />
                </div>
              );
            }
            if (m.type === 'audio') {
              return (
                <div key={m.id} className="px-4 py-3 bg-[#101618] border-y border-white/10">
                  <div className="flex items-center gap-2 text-xs text-[#25F4EE] mb-2">
                    <Music2 className="w-4 h-4" />
                    <span>{m.caption || 'Audio Preview'}</span>
                  </div>
                  <audio src={m.url} controls className="w-full h-9" />
                </div>
              );
            }
            if (mediaErrors[m.id]) return null;
            return (
              <div key={m.id} className="bg-[#050607] overflow-hidden">
                <img
                  src={m.url}
                  alt={m.caption || `Post by ${post.author.displayName}`}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onError={() => setMediaErrors((prev) => ({ ...prev, [m.id]: true }))}
                  className="w-full max-h-[520px] object-cover"
                />
              </div>
            );
          })}
        </div>
      )}

      {/* Music Link Attachment */}
      {post.musicLink && (
        <div className="mx-4 mt-3 mb-2">
          <a
            href={post.musicLink.url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 rounded-xl bg-gradient-to-r from-[#082426] to-[#111417] border border-[#25F4EE]/30 px-3.5 py-2.5 hover:border-[#25F4EE]/60 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#25F4EE]/15 text-[#25F4EE] flex items-center justify-center shrink-0">
                <Music2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{post.musicLink.title}</p>
                <p className="text-[11px] font-mono text-[#25F4EE]">{post.musicLink.platform}</p>
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-white/60 shrink-0" />
          </a>
        </div>
      )}

      {/* Stats Strip */}
      <div className="px-4 py-2.5 flex items-center justify-between text-xs text-white/50 font-mono tabular-nums border-b border-white/8">
        <span>
          {post.totalReactions} {post.totalReactions === 1 ? 'reaction' : 'reactions'}
        </span>
        <span>
          {post.commentsCount} comments · {post.sharesCount} shares
        </span>
      </div>

      {/* Action Bar */}
      <div className="px-2 py-1.5 flex items-center justify-between gap-1">
        <div className="flex items-center gap-0.5">
          {REACTION_OPTIONS.map((rx) => {
            const active = post.myReaction === rx.type;
            return (
              <button
                key={rx.type}
                type="button"
                onClick={() => handleReact(rx.type)}
                className={`min-h-[40px] px-2.5 sm:px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#25F4EE]/15 text-[#25F4EE]'
                    : 'text-white/65 hover:text-white hover:bg-white/8'
                }`}
              >
                {rx.icon}
                <span className="hidden sm:inline">{rx.label}</span>
                {(post.reactionCounts?.[rx.type] || 0) > 0 && (
                  <span className="tabular-nums">{post.reactionCounts[rx.type]}</span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={toggleComments}
            className="min-h-[40px] px-2.5 sm:px-3 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium text-white/65 hover:text-white hover:bg-white/8 whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span className="hidden sm:inline">Comment</span>
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="min-h-[40px] px-2.5 rounded-xl inline-flex items-center gap-1 text-xs font-medium text-white/65 hover:text-white hover:bg-white/8 whitespace-nowrap"
          >
            <Share2 className="w-4 h-4" />
            {shareCopied && <span className="text-[#25F4EE] text-[11px]">Copied</span>}
          </button>
          <button
            type="button"
            onClick={handleSaveToggle}
            aria-label={post.isSaved ? 'Remove bookmark' : 'Save post'}
            className={`min-h-[40px] px-2.5 rounded-xl inline-flex items-center justify-center transition-colors ${
              post.isSaved
                ? 'text-[#25F4EE] bg-[#25F4EE]/12'
                : 'text-white/60 hover:text-white hover:bg-white/8'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${post.isSaved ? 'fill-current' : ''}`} />
          </button>
        </div>
      </div>

      {/* Comments Drawer */}
      {commentsOpen && (
        <div className="px-4 py-3 border-t border-white/10 bg-black/50 space-y-3">
          {commentsLoading ? (
            <p className="text-xs text-white/50">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-white/45">No comments yet. Start the conversation.</p>
          ) : (
            <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
              {comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2.5">
                  <SocialAvatar name={c.author.displayName} src={c.author.avatarUrl} size="xs" />
                  <div className="flex-1 min-w-0 bg-[#121518] rounded-xl px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenProfile(c.author.username || c.author.id)}
                        className="text-xs font-semibold text-white hover:text-[#25F4EE] inline-flex items-center gap-1"
                      >
                        {c.author.displayName}
                        {c.author.isVerified && <SocialVerifiedTick className="w-3 h-3" />}
                      </button>
                      <div className="flex items-center gap-1.5 text-[11px] text-white/40 font-mono">
                        <span>{formatRelativeTime(c.createdAt)}</span>
                        {c.authorId === currentUserId ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteComment(c.id)}
                            aria-label="Delete comment"
                            className="hover:text-[#ff8aa1]"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onReport('comment', c.id)}
                            aria-label="Report comment"
                            className="hover:text-white"
                          >
                            <Flag className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-white/85 mt-0.5 break-words">{c.content}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmitComment} className="flex items-center gap-2">
            <input
              type="text"
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              placeholder="Write a comment..."
              className="flex-1 min-h-[40px] bg-[#0b0d0f] border border-white/15 focus:border-[#25F4EE] rounded-full px-4 text-xs text-white outline-none"
            />
            <button
              type="submit"
              disabled={busy || !commentInput.trim()}
              aria-label="Send comment"
              className="w-10 h-10 rounded-full bg-[#25F4EE] text-black flex items-center justify-center shrink-0 disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}
    </article>
  );
}
