import { ArrowRight, ExternalLink, Sparkles } from 'lucide-react';
import { AdminSectionPost, RoutePath } from '../types/platform';
import { EditorialImage } from './EditorialImage';

interface SectionPostsStripProps {
  posts: AdminSectionPost[];
  onNavigate?: (path: RoutePath) => void;
  heading?: string;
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

export function SectionPostsStrip({
  posts,
  onNavigate,
  heading = 'Official Updates & Features',
}: SectionPostsStripProps) {
  if (posts.length === 0) return null;

  return (
    <section className="bg-[#050608] text-white py-12 border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex items-center gap-2 text-xs font-bold text-[#25F4EE]">
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>{heading}</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {posts.map((post) => {
            const isInternalRoute =
              Boolean(post.linkUrl) && VALID_ROUTE_SET.has(post.linkUrl!) && Boolean(onNavigate);
            const isSafeHttp =
              Boolean(post.linkUrl) &&
              (post.linkUrl!.startsWith('https://') || post.linkUrl!.startsWith('http://'));

            return (
              <article
                key={post.id}
                className="rounded-2xl border border-white/15 bg-[#0E1016] overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {post.imageUrl && (
                    <div className="aspect-[16/10] w-full overflow-hidden bg-[#07080C] border-b border-white/10">
                      <EditorialImage
                        src={post.imageUrl}
                        alt={post.title}
                        className="w-full h-full object-cover"
                        fallbackTitle={post.title}
                        fallbackSubtitle={post.badge}
                      />
                    </div>
                  )}
                  <div className="p-6 pb-4">
                    <p className="font-mono text-xs text-[#FE2C55] font-semibold">{post.badge}</p>
                    <h3 className="mt-2 font-display text-lg font-bold text-white">{post.title}</h3>
                    <p className="mt-2 text-sm text-white/75 leading-relaxed whitespace-pre-line">
                      {post.description}
                    </p>
                  </div>
                </div>

                {post.linkUrl && (isInternalRoute || isSafeHttp) && (
                  <div className="px-6 pb-6 pt-1">
                    {isInternalRoute && onNavigate ? (
                      <button
                        type="button"
                        onClick={() => onNavigate(post.linkUrl as RoutePath)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#25F4EE] hover:underline"
                      >
                        <span>{post.linkLabel || 'Open'}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    ) : (
                      <a
                        href={post.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#25F4EE] hover:underline"
                      >
                        <span>{post.linkLabel || 'Learn more'}</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
