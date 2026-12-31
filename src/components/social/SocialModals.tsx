import React, { useState } from 'react';
import { Flag, Image as ImageIcon, Music2, Trash2, Video, X } from 'lucide-react';
import { fetchJsonSafe } from '../../lib/safeFetch';
import type {
  SocialPost,
  SocialProfile,
  SocialStory,
  SocialVisibility,
} from '../../types/social';
import { SocialAvatar, SocialVerifiedTick } from './SocialAvatar';

interface ModalShellProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function SocialModalShell({ title, onClose, children }: ModalShellProps) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-[#0b0d0f] border border-white/15 rounded-t-2xl sm:rounded-2xl p-5 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3 pb-3 mb-4 border-b border-white/10">
          <h2 className="font-display text-lg font-bold text-white">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-full hover:bg-white/10 flex items-center justify-center text-white/70 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function CreatePostModal({
  token,
  groupId,
  groupName,
  onClose,
  onCreated,
}: {
  token: string;
  groupId?: string;
  groupName?: string;
  onClose: () => void;
  onCreated: (post: SocialPost) => void;
}) {
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<SocialVisibility>('public');
  const [mediaType, setMediaType] = useState<'image' | 'video' | 'audio'>('image');
  const [mediaUrl, setMediaUrl] = useState('');
  const [musicTitle, setMusicTitle] = useState('');
  const [musicUrl, setMusicUrl] = useState('');
  const [musicPlatform, setMusicPlatform] = useState('Spotify / Apple / TikTok');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        content: content.trim(),
        visibility,
        groupId,
      };
      if (mediaUrl.trim()) {
        payload.media = [{ type: mediaType, url: mediaUrl.trim() }];
      }
      if (musicUrl.trim()) {
        payload.musicLink = {
          platform: musicPlatform.trim() || 'Music',
          title: musicTitle.trim() || 'Music Link',
          url: musicUrl.trim(),
        };
      }
      const { res, data } = await fetchJsonSafe<{ post?: SocialPost; error?: string }>(
        '/api/social/posts',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(payload),
        },
      );
      if (!res.ok || !data.post) throw new Error(data.error || 'Could not publish post.');
      onCreated(data.post);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SocialModalShell
      title={groupName ? `Post in ${groupName}` : 'Create Post'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[#FE2C55]/45 bg-[#FE2C55]/10 px-3 py-2 text-xs text-[#ffb4c2]">
            {error}
          </div>
        )}
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={4}
          placeholder="Share an update, new release, #hashtag, or @mention..."
          className="w-full bg-black border border-white/15 focus:border-[#25F4EE] rounded-xl p-3 text-sm text-white outline-none resize-none"
        />

        <div className="space-y-2 rounded-xl border border-white/10 p-3 bg-black/50">
          <div className="flex items-center gap-2 text-xs text-white/70 font-medium">
            {mediaType === 'video' ? (
              <Video className="w-4 h-4 text-[#25F4EE]" />
            ) : mediaType === 'audio' ? (
              <Music2 className="w-4 h-4 text-[#25F4EE]" />
            ) : (
              <ImageIcon className="w-4 h-4 text-[#25F4EE]" />
            )}
            Attach Media URL (optional)
          </div>
          <div className="flex gap-2">
            {(['image', 'video', 'audio'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setMediaType(t)}
                className={`px-3 py-1 rounded-lg text-xs font-medium capitalize ${
                  mediaType === t ? 'bg-[#25F4EE] text-black' : 'bg-white/5 text-white/70'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <input
            type="url"
            value={mediaUrl}
            onChange={(e) => setMediaUrl(e.target.value)}
            placeholder="https://... (photo, mp4 video, or mp3 audio URL)"
            className="w-full min-h-[40px] bg-black border border-white/15 focus:border-[#25F4EE] rounded-lg px-3 text-xs text-white outline-none"
          />
        </div>

        <div className="space-y-2 rounded-xl border border-white/10 p-3 bg-black/50">
          <div className="flex items-center gap-2 text-xs text-white/70 font-medium">
            <Music2 className="w-4 h-4 text-[#25F4EE]" />
            Share Music Link (optional)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={musicTitle}
              onChange={(e) => setMusicTitle(e.target.value)}
              placeholder="Track or sound title"
              className="w-full min-h-[40px] bg-black border border-white/15 rounded-lg px-3 text-xs text-white outline-none"
            />
            <input
              type="text"
              value={musicPlatform}
              onChange={(e) => setMusicPlatform(e.target.value)}
              placeholder="Platform (TikTok, Spotify...)"
              className="w-full min-h-[40px] bg-black border border-white/15 rounded-lg px-3 text-xs text-white outline-none"
            />
          </div>
          <input
            type="url"
            value={musicUrl}
            onChange={(e) => setMusicUrl(e.target.value)}
            placeholder="https://... (song or sound link)"
            className="w-full min-h-[40px] bg-black border border-white/15 rounded-lg px-3 text-xs text-white outline-none"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <select
            value={visibility}
            onChange={(e) => setVisibility(e.target.value as SocialVisibility)}
            className="min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
          >
            <option value="public">Public</option>
            <option value="friends">Friends only</option>
            <option value="private">Only me</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] px-6 rounded-xl bg-[#25F4EE] text-black font-bold text-sm hover:brightness-110 disabled:opacity-50"
          >
            {loading ? 'Publishing...' : 'Publish Post'}
          </button>
        </div>
      </form>
    </SocialModalShell>
  );
}

export function CreateStoryModal({
  token,
  onClose,
  onCreated,
}: {
  token: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [type, setType] = useState<'text' | 'image' | 'video'>('text');
  const [caption, setCaption] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [bgColor, setBgColor] = useState('#073638');
  const [privacy, setPrivacy] = useState<'public' | 'friends'>('public');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<{ error?: string }>('/api/social/stories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          type,
          caption: caption.trim(),
          mediaUrl: mediaUrl.trim() || undefined,
          bgColor,
          privacy,
        }),
      });
      if (!res.ok) throw new Error(data.error || 'Could not publish story.');
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create story.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SocialModalShell title="Add 24-Hour Story" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-xl border border-[#FE2C55]/45 bg-[#FE2C55]/10 px-3 py-2 text-xs text-[#ffb4c2]">
            {error}
          </div>
        )}
        <div className="flex gap-2">
          {(['text', 'image', 'video'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setType(t)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold capitalize ${
                type === t ? 'bg-[#25F4EE] text-black' : 'bg-white/8 text-white/75'
              }`}
            >
              {t} Story
            </button>
          ))}
        </div>

        {type === 'text' ? (
          <div className="space-y-2">
            <div
              style={{ backgroundColor: bgColor }}
              className="rounded-2xl p-6 min-h-[160px] flex items-center justify-center border border-white/15"
            >
              <textarea
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                maxLength={220}
                rows={3}
                placeholder="Write your 24h status..."
                className="w-full bg-transparent text-center font-display text-xl font-bold text-white placeholder:text-white/50 outline-none resize-none"
              />
            </div>
            <div className="flex items-center gap-2">
              {['#073638', '#111417', '#3a0d19', '#2b1e08', '#1c1238'].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setBgColor(hex)}
                  style={{ backgroundColor: hex }}
                  className={`w-7 h-7 rounded-full border-2 ${
                    bgColor === hex ? 'border-[#25F4EE]' : 'border-white/25'
                  }`}
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            <input
              type="url"
              required
              value={mediaUrl}
              onChange={(e) => setMediaUrl(e.target.value)}
              placeholder={`https://... (${type} URL)`}
              className="w-full min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-sm text-white outline-none"
            />
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Optional caption..."
              className="w-full min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-sm text-white outline-none"
            />
          </>
        )}

        <div className="flex items-center justify-between gap-3">
          <select
            value={privacy}
            onChange={(e) => setPrivacy(e.target.value as 'public' | 'friends')}
            className="min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
          >
            <option value="public">Public</option>
            <option value="friends">Friends only</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] px-6 rounded-xl bg-[#25F4EE] text-black font-bold text-sm disabled:opacity-50"
          >
            {loading ? 'Posting...' : 'Share Story'}
          </button>
        </div>
      </form>
    </SocialModalShell>
  );
}

export function StoryViewerModal({
  story,
  currentUserId,
  token,
  onClose,
  onDeleted,
}: {
  story: SocialStory;
  currentUserId: string;
  token: string;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const handleDelete = async () => {
    const { res } = await fetchJsonSafe(`/api/social/stories/${encodeURIComponent(story.id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      onDeleted();
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={story.type === 'text' ? { backgroundColor: story.bgColor } : undefined}
        className="w-full max-w-sm aspect-[9/16] max-h-[85vh] rounded-2xl overflow-hidden border border-white/15 relative bg-[#0c0e10] flex flex-col justify-between"
      >
        <div className="p-4 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent z-10">
          <div className="flex items-center gap-2.5 min-w-0">
            <SocialAvatar name={story.authorName} src={story.authorAvatarUrl} size="sm" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate inline-flex items-center gap-1">
                {story.authorName}
                {story.authorIsVerified && <SocialVerifiedTick className="w-3.5 h-3.5" />}
              </p>
              <p className="text-[11px] text-white/65 font-mono">{story.viewsCount} views</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {story.authorId === currentUserId && (
              <button
                type="button"
                onClick={handleDelete}
                aria-label="Delete story"
                className="w-9 h-9 rounded-full bg-black/50 flex items-center justify-center text-[#ff8aa1]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close story"
              className="w-9 h-9 rounded-full bg-black/50 flex items-center justify-center text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {story.type === 'image' && story.mediaUrl && (
          <img
            src={story.mediaUrl}
            alt={story.caption || 'Story'}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        {story.type === 'video' && story.mediaUrl && (
          <video
            src={story.mediaUrl}
            controls
            autoPlay
            playsInline
            className="absolute inset-0 w-full h-full object-contain bg-black"
          />
        )}

        <div className="relative z-10 p-5 bg-gradient-to-t from-black/80 to-transparent">
          <p className={story.type === 'text' ? 'font-display text-2xl font-bold text-center text-white mb-20' : 'text-sm text-white text-center'}>
            {story.caption}
          </p>
        </div>
      </div>
    </div>
  );
}

export function EditProfileModal({
  profile,
  token,
  onClose,
  onUpdated,
  onAccountDeleted,
}: {
  profile: SocialProfile;
  token: string;
  onClose: () => void;
  onUpdated: (p: SocialProfile) => void;
  onAccountDeleted: () => void;
}) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [bio, setBio] = useState(profile.bio || '');
  const [location, setLocation] = useState(profile.location || '');
  const [website, setWebsite] = useState(profile.website || '');
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl || '');
  const [coverUrl, setCoverUrl] = useState(profile.coverUrl || '');
  const [noteText, setNoteText] = useState(profile.noteText || '');
  const [profileVisibility, setProfileVisibility] = useState<SocialVisibility>(
    profile.privacySettings?.profileVisibility || 'public',
  );
  const [messagePolicy, setMessagePolicy] = useState<'everyone' | 'friends'>(
    profile.privacySettings?.messagePolicy || 'everyone',
  );
  const [showOnlineStatus, setShowOnlineStatus] = useState(
    profile.privacySettings?.showOnlineStatus !== false,
  );
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeleteZone, setShowDeleteZone] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const { res, data } = await fetchJsonSafe<{ profile?: SocialProfile; error?: string }>(
        '/api/social/me',
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            displayName: displayName.trim(),
            bio: bio.trim(),
            location: location.trim(),
            website: website.trim(),
            avatarUrl: avatarUrl.trim(),
            coverUrl: coverUrl.trim(),
            noteText: noteText.trim(),
            privacySettings: { profileVisibility, messagePolicy, showOnlineStatus },
          }),
        },
      );
      if (!res.ok || !data.profile) throw new Error(data.error || 'Could not update profile.');
      onUpdated(data.profile);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      setError('Enter your password to permanently delete your account.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { res, data } = await fetchJsonSafe<{ error?: string }>('/api/social/me', {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ password: deletePassword }),
      });
      if (!res.ok) throw new Error(data.error || 'Could not delete account.');
      onAccountDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SocialModalShell title="Edit Profile & Privacy" onClose={onClose}>
      <form onSubmit={handleSave} className="space-y-3.5">
        {error && (
          <div className="rounded-xl border border-[#FE2C55]/45 bg-[#FE2C55]/10 px-3 py-2 text-xs text-[#ffb4c2]">
            {error}
          </div>
        )}
        <div>
          <label className="text-xs text-white/65 block mb-1">Display Name</label>
          <input
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-sm text-white outline-none"
          />
        </div>
        <div>
          <label className="text-xs text-white/65 block mb-1">24h Profile Note</label>
          <input
            type="text"
            maxLength={120}
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Share a short note above your avatar..."
            className="w-full min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-sm text-white outline-none"
          />
        </div>
        <div>
          <label className="text-xs text-white/65 block mb-1">Bio</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full bg-black border border-white/15 rounded-xl p-3 text-sm text-white outline-none resize-none"
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-white/65 block mb-1">Location</label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="City, Country"
              className="w-full min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-sm text-white outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-white/65 block mb-1">Website</label>
            <input
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://..."
              className="w-full min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-sm text-white outline-none"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-white/65 block mb-1">Avatar Image URL</label>
            <input
              type="url"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="w-full min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
            />
          </div>
          <div>
            <label className="text-xs text-white/65 block mb-1">Cover Photo URL</label>
            <input
              type="url"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="https://..."
              className="w-full min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-xs text-white outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
          <div>
            <label className="text-xs text-white/65 block mb-1">Profile Visibility</label>
            <select
              value={profileVisibility}
              onChange={(e) => setProfileVisibility(e.target.value as SocialVisibility)}
              className="w-full min-h-[40px] bg-black border border-white/15 rounded-xl px-2 text-xs text-white outline-none"
            >
              <option value="public">Public</option>
              <option value="friends">Friends</option>
              <option value="private">Private</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-white/65 block mb-1">Who can message me</label>
            <select
              value={messagePolicy}
              onChange={(e) => setMessagePolicy(e.target.value as 'everyone' | 'friends')}
              className="w-full min-h-[40px] bg-black border border-white/15 rounded-xl px-2 text-xs text-white outline-none"
            >
              <option value="everyone">Everyone</option>
              <option value="friends">Friends only</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-white/80 pt-1">
          <input
            type="checkbox"
            checked={showOnlineStatus}
            onChange={(e) => setShowOnlineStatus(e.target.checked)}
            className="accent-[#25F4EE]"
          />
          Show online status to other members
        </label>

        <button
          type="submit"
          disabled={loading}
          className="w-full min-h-[44px] rounded-xl bg-[#25F4EE] text-black font-bold text-sm disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Save Changes'}
        </button>

        <div className="pt-3 border-t border-white/10">
          {!showDeleteZone ? (
            <button
              type="button"
              onClick={() => setShowDeleteZone(true)}
              className="text-xs text-[#ff8aa1] hover:underline"
            >
              Delete account permanently...
            </button>
          ) : (
            <div className="space-y-2 rounded-xl border border-[#FE2C55]/35 bg-[#FE2C55]/10 p-3">
              <p className="text-xs text-[#ffb4c2]">
                Confirm your password to permanently delete your social profile and posts.
              </p>
              <input
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Your current password"
                className="w-full min-h-[40px] bg-black border border-[#FE2C55]/40 rounded-lg px-3 text-xs text-white outline-none"
              />
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={loading}
                className="w-full min-h-[40px] rounded-lg bg-[#FE2C55] text-white text-xs font-bold"
              >
                Permanently Delete Account
              </button>
            </div>
          )}
        </div>
      </form>
    </SocialModalShell>
  );
}

export function ReportModal({
  targetType,
  targetId,
  token,
  onClose,
}: {
  targetType: 'user' | 'post' | 'comment' | 'message' | 'group' | 'page' | 'listing';
  targetId: string;
  token: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('Spam or scam');
  const [details, setDetails] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { res } = await fetchJsonSafe('/api/social/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ targetType, targetId, reason, details }),
      });
      if (res.ok) setSent(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SocialModalShell title={`Report ${targetType}`} onClose={onClose}>
      {sent ? (
        <div className="space-y-4 text-center py-4">
          <Flag className="w-8 h-8 text-[#25F4EE] mx-auto" />
          <p className="text-sm text-white">
            Thank you. Your report has been sent to the VYBZ moderation team.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-6 rounded-xl bg-[#25F4EE] text-black font-bold text-sm"
          >
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <select
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="w-full min-h-[42px] bg-black border border-white/15 rounded-xl px-3 text-sm text-white outline-none"
          >
            <option>Spam or scam</option>
            <option>Harassment or hate speech</option>
            <option>Impersonation or fake profile</option>
            <option>Copyright / unauthorized music</option>
            <option>Unsafe or inappropriate content</option>
          </select>
          <textarea
            rows={3}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Additional details (optional)..."
            className="w-full bg-black border border-white/15 rounded-xl p-3 text-sm text-white outline-none resize-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[44px] rounded-xl bg-[#FE2C55] text-white font-bold text-sm disabled:opacity-50"
          >
            {loading ? 'Submitting...' : 'Submit Report'}
          </button>
        </form>
      )}
    </SocialModalShell>
  );
}
