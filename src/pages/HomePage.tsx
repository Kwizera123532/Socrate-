import { ArrowRight } from 'lucide-react';
import { RoutePath, PublicCreatorProfile } from '../types/platform';
import { EditorialImage } from '../components/EditorialImage';

interface HomePageProps {
  onNavigate: (path: RoutePath) => void;
  sampleCreators: PublicCreatorProfile[];
}

export function HomePage({ onNavigate, sampleCreators }: HomePageProps) {
  return (
    <div>
      {/* COMPACT TIKTOK-THEMED HERO */}
      <section className="bg-[#000000] text-white pt-12 pb-16 lg:pt-16 lg:pb-20 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-bold text-[#25F4EE] tracking-wide mb-3">
                African Creator Economy &amp; Music Platform
              </p>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-extrabold tracking-tight leading-[1.03] text-white">
                WE MAKE MUSIC TRAVEL.
              </h1>
              <p className="mt-5 text-base sm:text-lg text-white/75 leading-relaxed max-w-xl">
                Connecting African music, creators, brands and opportunities. Create your account,
                submit content links, track live counts, and get paid every 26th of the month.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('/creator-network')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25F4EE]"
                >
                  <span>Creator Account &amp; Dashboard</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/artists')}
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-extrabold text-black hover:bg-white/90 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  <span>For Artists</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/featured-creators')}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#FE2C55]/60 px-5 py-3 text-sm font-bold text-white hover:bg-[#FE2C55]/15 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FE2C55]"
                >
                  <span>Featured Creators</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-white/15">
                <EditorialImage
                  src="/src/assets/images/hero_african_music_culture_1797023155677.jpg"
                  alt="African dancers, musician, and digital video creator filming a coordinated music movement piece"
                  className="w-full h-full object-cover"
                  fallbackTitle="WE MAKE MUSIC TRAVEL."
                  fallbackSubtitle="Creators · Artists · Live Counts"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent pointer-events-none" />
                <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-center justify-between gap-2 text-xs text-white/90">
                  <span>Monthly Creator Payouts · Every 26th</span>
                  <span className="font-mono text-[#25F4EE]">15m–24h Link Review</span>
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
            <div className="rounded-2xl bg-[#12141A] border border-white/10 p-7 flex flex-col justify-between">
              <div>
                <p className="font-mono text-xs text-[#25F4EE]">01 · Creators</p>
                <h2 className="mt-2 font-display text-xl font-bold text-white">
                  Creator Profile &amp; Live Earnings
                </h2>
                <p className="mt-2.5 text-sm text-white/70 leading-relaxed">
                  Create your creator account, post campaign links, view your live views and
                  earnings counter, and receive monthly payouts on the 26th of every month.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/creator-network')}
                className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-[#25F4EE] hover:underline"
              >
                <span>Open Creator Portal</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#12141A] border border-white/10 p-7 flex flex-col justify-between">
              <div>
                <p className="font-mono text-xs text-[#FE2C55]">02 · For Artists</p>
                <h2 className="mt-2 font-display text-xl font-bold text-white">
                  15m–24h Link Review &amp; Live Counts
                </h2>
                <p className="mt-2.5 text-sm text-white/70 leading-relaxed">
                  Submit your music or content link directly to Admin. Status stays pending during
                  the 15-minute to 24-hour review, then starts live counting once approved.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/artists')}
                className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-[#FE2C55] hover:underline"
              >
                <span>Open Artist Portal</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#12141A] border border-white/10 p-7 flex flex-col justify-between">
              <div>
                <p className="font-mono text-xs text-white/60">03 · Governance</p>
                <h2 className="mt-2 font-display text-xl font-bold text-white">
                  Admin Oversight &amp; Partners
                </h2>
                <p className="mt-2.5 text-sm text-white/70 leading-relaxed">
                  Review pending submissions, approve live count tracking, inspect creator and
                  artist dashboards, and manage 26th-of-month payouts from one Admin Console.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/admin')}
                className="mt-6 inline-flex items-center gap-2 text-xs font-bold text-white hover:text-[#25F4EE] transition-colors"
              >
                <span>Open Admin Console</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* COMPACT FEATURED CREATORS PREVIEW */}
      <section className="bg-[#000000] text-white py-14 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold text-[#25F4EE]">VYBZ Featured Creators</p>
              <h2 className="mt-1.5 font-display text-2xl sm:text-3xl font-bold text-white">
                Sample Creator Showcase
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/featured-creators')}
              className="inline-flex items-center gap-2 text-xs font-bold text-white hover:text-[#25F4EE] transition-colors whitespace-nowrap shrink-0"
            >
              <span>Browse all</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {sampleCreators.map((creator) => (
              <button
                key={creator.id}
                type="button"
                onClick={() => onNavigate('/featured-creators')}
                className="group text-left rounded-2xl bg-[#12141A] border border-white/10 overflow-hidden hover:border-[#25F4EE]/60 transition-colors flex flex-col focus-visible:outline-2 focus-visible:outline-[#25F4EE]"
              >
                <div className="aspect-[3/4] w-full overflow-hidden bg-[#0B0C10]">
                  <EditorialImage
                    src={creator.imageUrl}
                    alt={`${creator.name} — Illustrative sample profile (${creator.primaryRole})`}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    fallbackTitle={creator.name}
                    fallbackSubtitle={creator.primaryRole}
                    tone={creator.portraitTone}
                  />
                </div>
                <div className="p-4">
                  <p className="text-xs text-[#25F4EE]">Sample Profile</p>
                  <h3 className="mt-1 font-display text-lg font-bold text-white">{creator.name}</h3>
                  <p className="mt-0.5 text-xs text-white/65">{creator.primaryRole}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* MINIMAL FINAL CTA */}
      <section className="bg-[#0B0C10] text-white py-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Ready to start?
          </h2>
          <p className="mt-3 text-sm sm:text-base text-white/70 max-w-xl mx-auto">
            Create your Creator account to track live earnings, or sign in as an Artist to submit
            your track link for review.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3.5">
            <button
              type="button"
              onClick={() => onNavigate('/creator-network')}
              className="rounded-lg bg-[#25F4EE] px-6 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2] transition-colors"
            >
              Create Creator Account
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/artists')}
              className="rounded-lg bg-[#D91B47] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#FE2C55] transition-colors"
            >
              Submit Artist Link
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
