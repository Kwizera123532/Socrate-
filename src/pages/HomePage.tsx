import { useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import {
  AdminSectionPost,
  PublicCreatorProfile,
  RoutePath,
  SiteContentConfig,
} from '../types/platform';
import { EditorialImage } from '../components/EditorialImage';
import { SectionPostsStrip } from '../components/SectionPostsStrip';

interface HomePageProps {
  onNavigate: (path: RoutePath) => void;
  sampleCreators: PublicCreatorProfile[];
  siteConfig: SiteContentConfig;
  sectionPosts: AdminSectionPost[];
}

export function HomePage({
  onNavigate,
  sampleCreators,
  siteConfig,
  sectionPosts,
}: HomePageProps) {
  const [isShowcasePaused, setIsShowcasePaused] = useState(false);
  const homePosts = sectionPosts.filter((p) => p.section === 'home');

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

      {/* ADMIN-PUBLISHED POSTS & FEATURES FOR HOME */}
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
                {siteConfig.featuredSectionTitle}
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
                            alt={`${creator.name} — Illustrative sample profile (${creator.primaryRole})`}
                            className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                            fallbackTitle={creator.name}
                            fallbackSubtitle={creator.primaryRole}
                            tone={creator.portraitTone}
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-t from-[#0B0D13] via-black/15 to-transparent pointer-events-none"
                          />
                        </div>

                        <div className="relative px-4 pb-4 pt-3 bg-gradient-to-b from-[#0B0D13] to-[#080A0F]">
                          <p className={`text-xs font-semibold tracking-wide ${accentText}`}>
                            Sample Profile
                          </p>
                          <h3 className="mt-1 font-display text-lg font-bold text-white group-hover:text-[#25F4EE] transition-colors">
                            {creator.name}
                          </h3>
                          <p className="mt-0.5 text-xs text-white/65">{creator.primaryRole}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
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
