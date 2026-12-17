import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Calendar, ExternalLink, Sparkles, Tag } from 'lucide-react';
import { AdminSectionPost, RoutePath } from '../types/platform';
import { EditorialImage } from '../components/EditorialImage';

interface PostDetailPageProps {
  slugOrId: string;
  initialPosts?: AdminSectionPost[];
  onNavigate: (path: RoutePath) => void;
}

const VALID_ROUTE_SET = new Set<string>([
  '/',
  '/artists',
  '/creator-network',
  '/featured-creators',
  '/industry-partners',
  '/sponsorship',
  '/support-african-creators',
  '/about',
  '/contact',
]);

export function PostDetailPage({
  slugOrId,
  initialPosts = [],
  onNavigate,
}: PostDetailPageProps) {
  const preloaded =
    initialPosts.find((p) => p.slug === slugOrId || p.id === slugOrId) || null;
  const [post, setPost] = useState<AdminSectionPost | null>(preloaded);
  const [loading, setLoading] = useState(!preloaded);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(!preloaded);
    setNotFound(false);

    fetch(`/api/posts/${encodeURIComponent(slugOrId)}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Not found');
        }
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        if (data?.post) {
          setPost(data.post as AdminSectionPost);
          setNotFound(false);
        } else {
          setNotFound(true);
        }
      })
      .catch(() => {
        if (!active) return;
        if (!preloaded) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slugOrId, preloaded]);

  if (loading) {
    return (
      <div className="bg-[#000000] text-white min-h-[65vh] py-16">
        <div className="max-w-3xl mx-auto px-4 space-y-4 animate-pulse">
          <div className="h-4 w-32 bg-white/10 rounded" />
          <div className="h-10 w-3/4 bg-white/10 rounded" />
          <div className="aspect-[16/9] bg-white/10 rounded-2xl" />
          <div className="h-24 bg-white/10 rounded" />
        </div>
      </div>
    );
  }

  if (notFound || !post) {
    return (
      <div className="bg-[#000000] text-white min-h-[65vh] py-20">
        <div className="max-w-2xl mx-auto px-4 text-center space-y-5">
          <p className="text-xs font-bold text-[#FE2C55]">Article Unavailable</p>
          <h1 className="font-display text-3xl font-extrabold">
            This post could not be found.
          </h1>
          <p className="text-sm text-white/65">
            It may be saved as a draft or unpublished. Explore the latest published stories on VYBZ NETWORK.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-2.5 text-sm font-extrabold text-black hover:bg-[#52F7F2]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
        </div>
      </div>
    );
  }

  const isInternalLink =
    Boolean(post.linkUrl) && VALID_ROUTE_SET.has(post.linkUrl!);
  const isSafeHttp =
    Boolean(post.linkUrl) &&
    (post.linkUrl!.startsWith('https://') || post.linkUrl!.startsWith('http://'));
  const displayDate = post.publishedAt || post.createdAt;

  return (
    <div className="bg-[#000000] text-white min-h-[75vh] py-12 lg:py-16">
      <article className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#25F4EE] hover:underline"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to VYBZ NETWORK</span>
          </button>

          <div className="mt-5 flex flex-wrap items-center gap-3 text-xs font-mono">
            <span className="inline-flex items-center gap-1 text-[#FE2C55] font-bold">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {post.badge}
            </span>
            {post.categoryName && (
              <>
                <span className="text-white/30">·</span>
                <span className="text-[#25F4EE] font-semibold">{post.categoryName}</span>
              </>
            )}
            <span className="text-white/30">·</span>
            <span className="inline-flex items-center gap-1 text-white/55">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              {new Date(displayDate).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
          </div>

          <h1 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-white">
            {post.title}
          </h1>

          <p className="mt-4 text-base sm:text-lg text-white/80 leading-relaxed">
            {post.description}
          </p>
        </div>

        {post.imageUrl && (
          <div className="rounded-2xl overflow-hidden border border-white/15 bg-[#0B0C10]">
            <EditorialImage
              src={post.imageUrl}
              alt={post.title}
              className="w-full max-h-[540px] object-cover"
              fallbackTitle={post.title}
              fallbackSubtitle={post.badge}
            />
          </div>
        )}

        {post.videoUrl && (
          <div className="rounded-2xl overflow-hidden border border-white/15 bg-black">
            <video
              src={post.videoUrl}
              controls
              playsInline
              preload="metadata"
              poster={post.imageUrl || undefined}
              className="w-full max-h-[560px] bg-black"
            />
          </div>
        )}

        {post.body && (
          <div className="rounded-2xl border border-white/10 bg-[#0B0C10] p-6 sm:p-8 text-sm sm:text-base text-white/85 leading-relaxed whitespace-pre-line">
            {post.body}
          </div>
        )}

        {Array.isArray(post.tags) && post.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Tag className="w-3.5 h-3.5 text-white/50" aria-hidden="true" />
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="text-xs font-mono text-white/75 border border-white/15 rounded-md px-2.5 py-1 bg-[#0E1016]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}

        {post.linkUrl && (isInternalLink || isSafeHttp) && (
          <div className="pt-4 border-t border-white/10">
            {isInternalLink ? (
              <button
                type="button"
                onClick={() => onNavigate(post.linkUrl as RoutePath)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2]"
              >
                <span>{post.linkLabel || 'Explore on VYBZ NETWORK'}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <a
                href={post.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2]"
              >
                <span>{post.linkLabel || 'Open External Link'}</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </article>
    </div>
  );
}
