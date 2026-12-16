import { ArrowRight } from 'lucide-react';
import { DEFAULT_SITE_CONFIG, PLATFORM_ARCHITECTURE_PHASES } from '../content/platformContent';
import { RoutePath, SiteContentConfig } from '../types/platform';
import { EditorialImage } from '../components/EditorialImage';

interface AboutPageProps {
  onNavigate: (path: RoutePath) => void;
  siteConfig?: SiteContentConfig;
}

export function AboutPage({ onNavigate, siteConfig }: AboutPageProps) {
  const pageCopy = siteConfig?.pages?.about ?? DEFAULT_SITE_CONFIG.pages.about;
  return (
    <div>
      {/* Header */}
      <section className="bg-[#000000] text-white py-14 lg:py-20 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className={pageCopy.imageUrl ? 'grid grid-cols-1 lg:grid-cols-12 gap-8 items-center' : ''}>
            <div className={pageCopy.imageUrl ? 'lg:col-span-7' : 'max-w-3xl'}>
              <p className="text-xs font-bold text-[#25F4EE]">{pageCopy.eyebrow}</p>
              <h1 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
                {pageCopy.title}
              </h1>
              <p className="mt-5 text-base text-white/75 leading-relaxed">
                {pageCopy.subtitle}
              </p>
            </div>
            {pageCopy.imageUrl && (
              <div className="lg:col-span-5">
                <div className="aspect-[16/10] rounded-2xl overflow-hidden border border-white/15">
                  <EditorialImage
                    src={pageCopy.imageUrl}
                    alt={pageCopy.title}
                    className="w-full h-full object-cover"
                    fallbackTitle={pageCopy.title}
                    fallbackSubtitle={pageCopy.eyebrow}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Three Connected Goals */}
      <section className="bg-[#F7F7F8] text-[#111215] py-16 border-b border-black/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-[#D91B47]">Core Purpose</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#111215]">
              Three connected goals
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                num: '01.',
                title: 'HELP ARTISTS GROW',
                body: 'Give African artists transparent access to creators, link verification, and live promotional tracking across borders.',
              },
              {
                num: '02.',
                title: 'HELP CREATORS EARN',
                body: 'Turn creativity, influence, and talent into real paid opportunities with live dashboards and monthly payouts every 26th.',
              },
              {
                num: '03.',
                title: 'CONNECT THE INDUSTRY',
                body: 'Bring together labels, brands, sponsors, music companies, artists, and creators in one trusted network.',
              },
            ].map((goal) => (
              <div key={goal.num} className="rounded-2xl bg-white border border-black/10 p-8">
                <span className="font-mono text-xs text-[#D91B47]">{goal.num}</span>
                <h3 className="mt-3 font-display text-xl font-bold text-[#111215]">{goal.title}</h3>
                <p className="mt-3 text-sm text-[#111215]/75 leading-relaxed">{goal.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Vision, Mission, Difference, Approach, Long-term Ambition */}
      <section className="bg-white text-[#111215] py-16 lg:py-24 border-b border-black/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-bold text-[#D91B47]">Institutional Identity</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-[#111215]">
              Principles guiding how we build
            </h2>
            <p className="mt-4 text-sm text-[#111215]/75 leading-relaxed">
              We focus on transparent processes, verified links, and live accountability rather
              than inflated promises or vanity claims.
            </p>
          </div>

          <div className="lg:col-span-7 divide-y divide-black/10 border-t border-b border-black/10">
            {[
              {
                heading: pageCopy.visionTitle || 'Vision',
                copy: pageCopy.visionBody,
              },
              {
                heading: pageCopy.missionTitle || 'Mission',
                copy: pageCopy.missionBody,
              },
              {
                heading: 'What makes VYBZ different',
                copy: 'We verify every submitted link within 15 minutes to 24 hours before live counting begins, show transparent monthly payouts on the 26th, enforce minor safeguarding, and refuse to sell guaranteed views or streams.',
              },
              {
                heading: 'Our approach',
                copy: 'Start with disciplined Admin verification, secure creator & artist dashboards, and transparent reporting—scaling into country-level networks as each operational layer matures.',
              },
              {
                heading: 'Our long-term ambition',
                copy: 'To build trusted continental infrastructure linking local creative communities across Africa with global music ecosystems, brand investments, and Creator Opportunity Fund programmes.',
              },
            ].map((item) => (
              <div key={item.heading} className="py-6">
                <h3 className="font-display text-lg font-bold text-[#111215]">{item.heading}</h3>
                <p className="mt-2 text-sm text-[#111215]/75 leading-relaxed">{item.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Platform Development Phases */}
      <section className="bg-[#000000] text-white py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-[#25F4EE]">Platform Architecture Roadmap</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-white">
              Phased rollout from intake foundation to full ecosystem
            </h2>
            <p className="mt-3 text-sm text-white/65 leading-relaxed">
              VYBZ NETWORK is being built in deliberate phases so core coordination, legal
              compliance, and creator safeguards remain reliable at every stage.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {PLATFORM_ARCHITECTURE_PHASES.map((phase) => (
              <div
                key={phase.phase}
                className={`rounded-2xl p-6 border ${
                  phase.phase === 'Phase 2'
                    ? 'border-[#25F4EE]/50 bg-[#0E1117]'
                    : 'border-white/10 bg-[#0B0C10]'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-3">
                  <span className="font-mono font-semibold text-[#25F4EE]">{phase.phase}</span>
                  <span className="text-white/55">{phase.status}</span>
                </div>
                <h3 className="font-display text-lg font-bold text-white">{phase.title}</h3>
                <ul className="mt-4 space-y-2 text-xs text-white/75 leading-relaxed">
                  {phase.items.map((item) => (
                    <li key={item}>· {item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-wrap gap-4">
            <button
              type="button"
              onClick={() => onNavigate('/artists')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2] transition-colors"
            >
              <span>Go to Artist Portal</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/creator-network')}
              className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
            >
              <span>Go to Creator Portal</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
