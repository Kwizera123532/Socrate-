import { useState } from 'react';
import { ArrowRight, ExternalLink, Pause, Play } from 'lucide-react';
import {
  AdminSectionPost,
  CategoryItem,
  HomepageBannerItem,
  PublicCreatorProfile,
  RoutePath,
  SiteContentConfig,
} from '../types/platform';
import { EditorialImage } from '../components/EditorialImage';
import { SectionPostsStrip } from '../components/SectionPostsStrip';
import { VerifiedBadge } from '../components/VerifiedBadge';

interface HomePageProps {
  onNavigate: (path: RoutePath) => void;
  sampleCreators: PublicCreatorProfile[];
  siteConfig: SiteContentConfig;
  sectionPosts: AdminSectionPost[];
  homepageBanners?: HomepageBannerItem[];
  categories?: CategoryItem[];
}

export function HomePage({
  onNavigate,
  sampleCreators,
  siteConfig,
  sectionPosts,
  homepageBanners = [],
}: HomePageProps) {
  const [isShowcasePaused, setIsShowcasePaused] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const allHomePosts = sectionPosts.filter((p) => p.section === 'home');
  const homeCategoryNames = Array.from(
    new Set(allHomePosts.map((p) => p.categoryName).filter((c): c is string => Boolean(c))),
  );
  const homePosts =
    selectedCategory === 'all'
      ? allHomePosts
      : allHomePosts.filter((p) => p.categoryName === selectedCategory);

  return (
    <div>
      {/* COMPACT TIKTOK-THEMED HERO */}
      <section className="bg-[#000000] text-white pt-12 pb-16 lg:pt-16 lg:pb-20 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-bold text-[#25F4EE] tracking-wide mb-3">
                {siteConfig.heroEyebrow}
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold tracking-tight leading-[1.03] text-white">
                {siteConfig.heroTitle}
              </h1>
              <p className="mt-5 text-base sm:text-lg text-white/75 leading-relaxed max-w-xl">
                {siteConfig.heroSubtitle}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/creator-network')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25F4EE]"
                >
                  <span>{siteConfig.heroPrimaryBtn}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/artists')}
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-extrabold text-black hover:bg-white/90 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>{siteConfig.heroSecondaryBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/featured-creators')}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#FE2C55]/60 px-5 py-3 text-sm font-bold text-white hover:bg-[#FE2C55]/15 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FE2C55]"
                >
                  <span>{siteConfig.heroTertiaryBtn}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-white/15">
                <EditorialImage
                  src={
                    siteConfig.heroImageUrl ||
                    '/src/assets/images/hero_african_music_culture_1797023155677.jpg'
                  }
                  alt="African dancers, musician, and digital video creator filming a coordinated music movement piece"
                  className="w-full h-full object-cover"
                  fallbackTitle={siteConfig.heroTitle}
                  fallbackSubtitle="Creators · Artists · Live Counts"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-white/90">
                  <span>{siteConfig.heroBadgeLeft}</span>
                  <span className="font-mono text-[#25F4EE]">{siteConfig.heroBadgeRight}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COMPACT 3-PORTAL HIGHLIGHTS */}
      <section className="bg-[#0B0C10] text-white py-14 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {siteConfig.cards.map((card, index) => {
              const accentClass =
                index === 0
                  ? 'text-[#25F4EE]'
                  : index === 1
                    ? 'text-[#FE2C55]'
                    : 'text-white/75';
              const linkClass =
                index === 0
                  ? 'text-[#25F4EE]'
                  : index === 1
                    ? 'text-[#FE2C55]'
                    : 'text-white hover:text-[#25F4EE]';
              return (
                <div
                  key={card.id}
                  className="rounded-2xl bg-[#12141A] border border-white/10 p-7 flex flex-col justify-between"
                >
                  <div>
                    <p className={`font-mono text-xs ${accentClass}`}>{card.eyebrow}</p>
                    <h2 className="mt-2 font-display text-xl font-bold text-white">
                      {card.title}
                    </h2>
                    <p className="mt-2.5 text-sm text-white/70 leading-relaxed">
                      {card.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(card.path || '/creator-network')}
                    className={`mt-6 inline-flex items-center gap-2 text-xs font-bold hover:underline transition-colors ${linkClass}`}
                  >
                    <span>{card.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ACTIVE HOMEPAGE BANNERS MANAGED FROM ADMIN */}
      {homepageBanners.length > 0 && (
        <section className="bg-[#050608] text-white py-10 border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            {homepageBanners.map((banner) => {
              const hasInternalCta = Boolean(banner.ctaUrl && banner.ctaUrl.startsWith('/') && !banner.ctaUrl.startsWith('//'));
              const hasHttpCta = Boolean(banner.ctaUrl && (banner.ctaUrl.startsWith('https://') || banner.ctaUrl.startsWith('http://')));
              return (
                <div
                  key={banner.id}
                  className="rounded-2xl border border-white/15 bg-[#0E1016] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center"
                >
                  {(banner.imageUrl || banner.videoUrl) && (
                    <div className="lg:col-span-5 aspect-[16/10] w-full h-full bg-black overflow-hidden">
                      {banner.videoUrl ? (
                        <video
                          src={banner.videoUrl}
                          controls
                          playsInline
                          preload="metadata"
                          poster={banner.imageUrl || undefined}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <EditorialImage
                          src={banner.imageUrl}
                          alt={banner.title}
                          className="w-full h-full object-cover"
                          fallbackTitle={banner.title}
                          fallbackSubtitle={banner.eyebrow || 'VYBZ Spotlight'}
                        />
                      )}
                    </div>
                  )}
                  <div className={`${banner.imageUrl || banner.videoUrl ? 'lg:col-span-7' : 'lg:col-span-12'} p-6 sm:p-8 space-y-3`}>
                    {banner.eyebrow && (
                      <p className="text-xs font-bold text-[#25F4EE]">{banner.eyebrow}</p>
                    )}
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                      {banner.title}
                    </h2>
                    {banner.subtitle && (
                      <p className="text-sm text-white/75 leading-relaxed max-w-2xl">
                        {banner.subtitle}
                      </p>
                    )}
                    {banner.ctaUrl && (hasInternalCta || hasHttpCta) && (
                      <div className="pt-2">
                        {hasInternalCta ? (
                          <button
                            type="button"
                            onClick={() => onNavigate(banner.ctaUrl as RoutePath)}
                            className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-4 py-2.5 text-xs font-extrabold text-black hover:bg-[#52F7F2]"
                          >
                            <span>{banner.ctaLabel || 'Explore'}</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        ) : (
                          <a
                            href={banner.ctaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-4 py-2.5 text-xs font-extrabold text-black hover:bg-[#52F7F2]"
                          >
                            <span>{banner.ctaLabel || 'Learn More'}</span>
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ADMIN-PUBLISHED POSTS & FEATURES FOR HOME */}
      {homeCategoryNames.length > 1 && (
        <div className="bg-[#050608] border-b border-white/10 pt-8 pb-2">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-[#25F4EE] text-black'
                  : 'border border-white/15 text-white/75 hover:text-white'
              }`}
            >
              All Updates
            </button>
            {homeCategoryNames.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#25F4EE] text-black'
                    : 'border border-white/15 text-white/75 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}
      <SectionPostsStrip
        posts={homePosts}
        onNavigate={onNavigate}
        heading="VYBZ Featured Announcements & Releases"
      />

      {/* ILLUMINATED RIGHT-TO-LEFT FEATURED CREATORS SHOWCASE */}
      <section className="relative overflow-hidden bg-[#000000] text-white py-16 border-b border-white/10">
        {/* Ambient VYBZ Signature Stage Lights */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/4 h-72 w-72 rounded-full bg-[#25F4EE]/15 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/4 h-72 w-72 rounded-full bg-[#FE2C55]/15 blur-[110px]"
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <p className="text-xs font-bold tracking-wide text-[#25F4EE]">
                  {siteConfig.featuredSectionEyebrow}
                </p>
                <span
                  aria-hidden="true"
                  className="h-[1px] w-16 bg-gradient-to-r from-[#25F4EE] via-white/40 to-[#FE2C55]"
                />
              </div>
              <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white">
                {siteConfig.featuredSectionTitle === 'Sample Creator Showcase' &&
                sampleCreators.length > 0 &&
                !sampleCreators.some((c) => c.isIllustrativeSample)
                  ? 'Featured Creator Showcase'
                  : siteConfig.featuredSectionTitle}
              </h2>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsShowcasePaused((prev) => !prev)}
                aria-pressed={isShowcasePaused}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0C0E14] px-3 py-1.5 text-xs font-semibold text-white/80 hover:border-[#25F4EE]/60 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                {isShowcasePaused ? (
                  <>
                    <Play className="w-3.5 h-3.5 text-[#25F4EE]" aria-hidden="true" />
                    <span>Resume slide</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5 text-[#FE2C55]" aria-hidden="true" />
                    <span>Pause slide</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/featured-creators')}
                className="inline-flex items-center gap-2 text-xs font-bold text-white hover:text-[#25F4EE] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Browse all</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Continuous Right-to-Left Sliding Marquee Track */}
        {sampleCreators.length === 0 ? (
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-9">
            <div className="rounded-2xl border border-white/15 bg-[#0B0D13] p-8 sm:p-10 text-center space-y-3">
              <p className="text-xs font-bold text-[#25F4EE]">Verified Creator Showcase</p>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-white">
                Creator Spotlight Is Open for Applications
              </h3>
              <p className="text-sm text-white/70 max-w-xl mx-auto">
                Register a VYBZ creator account to submit your profile. Admin-verified creators earn a Blue Tick badge and go live here automatically.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/creator-network')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-2.5 text-xs font-extrabold text-black hover:bg-[#52F7F2]"
                >
                  <span>Join Creator Network</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : (
        <div className="vybz-marquee-viewport relative mt-9 overflow-hidden py-4">
          {/* Smooth Left & Right Stage Edge Fade */}
          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute inset-y-0 left-0 z-10 w-16 lg:w-28 bg-gradient-to-r from-[#000000] to-transparent"
          />
          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute inset-y-0 right-0 z-10 w-16 lg:w-28 bg-gradient-to-l from-[#000000] to-transparent"
          />

          <div
            className="vybz-marquee-track px-4 sm:px-0"
            data-paused={isShowcasePaused ? 'true' : 'false'}
          >
            {[0, 1].map((copyIndex) => (
              <div
                key={copyIndex}
                aria-hidden={copyIndex === 1 ? true : undefined}
                className="flex items-stretch gap-6 pr-6"
              >
                {sampleCreators.map((creator, idx) => {
                  const isCyanLead = (idx + copyIndex) % 2 === 0;
                  const frameGradient = isCyanLead
                    ? 'bg-gradient-to-br from-[#25F4EE]/85 via-white/15 to-[#FE2C55]/75'
                    : 'bg-gradient-to-br from-[#FE2C55]/85 via-white/15 to-[#25F4EE]/75';
                  const glowClass = isCyanLead
                    ? 'shadow-[0_0_28px_-6px_rgba(37,244,238,0.38)] hover:shadow-[0_0_44px_-4px_rgba(37,244,238,0.68)]'
                    : 'shadow-[0_0_28px_-6px_rgba(254,44,85,0.38)] hover:shadow-[0_0_44px_-4px_rgba(254,44,85,0.68)]';
                  const accentText = isCyanLead ? 'text-[#25F4EE]' : 'text-[#FE2C55]';

                  return (
                    <button
                      key={`${copyIndex}-${creator.id}`}
                      type="button"
                      tabIndex={copyIndex === 1 ? -1 : 0}
                      onClick={() => onNavigate('/featured-creators')}
                      className={`group relative w-[250px] sm:w-[285px] lg:w-[300px] shrink-0 text-left rounded-2xl p-[1px] ${frameGradient} ${glowClass} transition-all duration-300 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25F4EE]`}
                    >
                      <div className="relative h-full rounded-[15px] bg-[#0B0D13] overflow-hidden flex flex-col">
                        {/* Signature Top Luminous Light Strip */}
                        <div
                          aria-hidden="true"
                          className={`h-[2px] w-full ${
                            isCyanLead
                              ? 'bg-gradient-to-r from-[#25F4EE] via-white/80 to-[#FE2C55]'
                              : 'bg-gradient-to-r from-[#FE2C55] via-white/80 to-[#25F4EE]'
                          }`}
                        />

                        <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#07080C]">
                          <EditorialImage
                            src={creator.imageUrl}
                            alt={`${creator.name} — ${creator.primaryRole}`}
                            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                            fallbackTitle={creator.name}
                            fallbackSubtitle={creator.primaryRole}
                            badgeLabel={
                              creator.isIllustrativeSample
                                ? 'ILLUSTRATIVE SAMPLE'
                                : creator.isVerified
                                  ? 'VERIFIED CREATOR'
                                  : 'FEATURED CREATOR'
                            }
                            tone={creator.portraitTone}
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-t from-[#0B0D13] via-black/15 to-transparent pointer-events-none"
                          />
                        </div>

                        <div className="relative px-4 pb-4 pt-3 bg-gradient-to-b from-[#0B0D13] to-[#080A0F]">
                          <p className={`text-xs font-semibold tracking-wide ${accentText}`}>
                            {creator.isIllustrativeSample
                              ? 'Sample Profile'
                              : creator.isVerified
                                ? `${creator.categories?.[0] || 'Creator'} · Verified`
                                : creator.categories?.[0] || 'Featured Creator'}
                          </p>
                          <h3 className="mt-1 font-display text-lg font-bold text-white group-hover:text-[#25F4EE] transition-colors flex items-center gap-1.5 min-w-0">
                            <span className="truncate">{creator.name}</span>
                            {creator.isVerified && <VerifiedBadge size="md" />}
                          </h3>
                          <p className="mt-0.5 text-xs text-white/65 truncate">{creator.primaryRole}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        )}
      </section>

      {/* OFFICIAL VYBZ BRAND SHOWCASE (BELOW FEATURED SLIDES) */}
      <section className="relative overflow-hidden bg-[#050608] text-white py-16 lg:py-20 border-b border-white/10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/4 h-80 w-80 rounded-full bg-[#25F4EE]/12 blur-[120px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 right-1/4 h-80 w-80 rounded-full bg-[#FE2C55]/12 blur-[120px]"
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-12">
            {/* Official Headquarters Portrait Frame */}
            <div className="lg:col-span-6">
              <div className="max-w-lg mx-auto w-full rounded-2xl p-[1px] bg-gradient-to-br from-[#25F4EE]/75 via-white/15 to-[#FE2C55]/75 shadow-[0_0_45px_-12px_rgba(37,244,238,0.35)]">
                <div className="rounded-[15px] overflow-hidden bg-[#0A0C10] aspect-[4/5] max-h-[580px] w-full">
                  <EditorialImage
                    src={
                      siteConfig.officialShowcaseImageUrl ||
                      '/assets/aistudio/WhatsApp_Image_2026-12-16_at_02.09.27_985cd71c.jpeg'
                    }
                    alt="VYBZ NETWORK Official Headquarters — We Make Music Travel"
                    className="w-full h-full object-cover object-center"
                    fallbackTitle="VYBZ NETWORK"
                    fallbackSubtitle="WE MAKE MUSIC TRAVEL."
                  />
                </div>
              </div>
            </div>

            {/* Official Copy & Highlights */}
            <div className="lg:col-span-6">
              <p className="text-xs font-bold tracking-wide text-[#25F4EE]">
                {siteConfig.officialShowcaseEyebrow || 'Official Brand Identity'}
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-[1.12]">
                {siteConfig.officialShowcaseTitle ||
                  'VYBZ NETWORK — Built for African Music & Creators.'}
              </h2>
              <p className="mt-4 text-sm sm:text-base text-white/75 leading-relaxed">
                {siteConfig.officialShowcaseBody ||
                  'From studio collaboration to global creator campaigns, VYBZ NETWORK connects emerging and established talent with verified opportunities, transparent 15-minute to 24-hour link checks, and scheduled monthly payouts every 26th.'}
              </p>

              <div className="mt-7 divide-y divide-white/10 border-y border-white/10">
                <div className="py-3.5 flex items-start gap-3">
                  <span className="text-xs font-bold text-[#25F4EE] mt-0.5 shrink-0">01</span>
                  <div>
                    <h3 className="text-sm font-bold text-white">Direct Admin Verification</h3>
                    <p className="mt-0.5 text-xs text-white/65">
                      15m–24h link checks before live view counting starts.
                    </p>
                  </div>
                </div>
                <div className="py-3.5 flex items-start gap-3">
                  <span className="text-xs font-bold text-[#FE2C55] mt-0.5 shrink-0">02</span>
                  <div>
                    <h3 className="text-sm font-bold text-white">Scheduled Monthly Payouts</h3>
                    <p className="mt-0.5 text-xs text-white/65">
                      Every 26th of the month to verified creator accounts.
                    </p>
                  </div>
                </div>
                <div className="py-3.5 flex items-start gap-3">
                  <span className="text-xs font-bold text-[#25F4EE] mt-0.5 shrink-0">03</span>
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Pan-African Brand &amp; Artist Reach
                    </h3>
                    <p className="mt-0.5 text-xs text-white/65">
                      Structured campaigns, collaborations, and sponsorships.
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => onNavigate('/about')}
                  className="rounded-lg bg-[#25F4EE] px-5 py-2.5 text-sm font-extrabold text-black hover:bg-[#52F7F2] transition-colors"
                >
                  Explore About Us
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/industry-partners')}
                  className="rounded-lg border border-white/20 bg-white/5 px-5 py-2.5 text-sm font-bold text-white hover:border-[#FE2C55] hover:bg-white/10 transition-colors"
                >
                  Industry Partnerships
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MINIMAL FINAL CTA */}
      <section className="bg-[#0B0C10] text-white py-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            {siteConfig.finalCtaTitle}
          </h2>
          <p className="mt-3 text-sm sm:text-base text-white/70 max-w-xl mx-auto">
            {siteConfig.finalCtaSubtitle}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => onNavigate('/creator-network')}
              className="rounded-lg bg-[#25F4EE] px-6 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2] transition-colors"
            >
              {siteConfig.finalCtaPrimaryBtn}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/artists')}
              className="rounded-lg bg-[#D91B47] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#FE2C55] transition-colors"
            >
              {siteConfig.finalCtaSecondaryBtn}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
