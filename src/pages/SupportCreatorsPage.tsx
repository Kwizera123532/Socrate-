import { useEffect, useState } from 'react';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { RoutePath, SiteContentConfig, TransparencyLedgerData } from '../types/platform';
import { DEFAULT_SITE_CONFIG } from '../content/platformContent';
import { EditorialImage } from '../components/EditorialImage';

interface SupportCreatorsPageProps {
  onNavigate: (path: RoutePath) => void;
  siteConfig?: SiteContentConfig;
}

export function SupportCreatorsPage({ onNavigate, siteConfig }: SupportCreatorsPageProps) {
  const pageCopy = siteConfig?.pages?.supportCreators ?? DEFAULT_SITE_CONFIG.pages.supportCreators;
  const [ledger, setLedger] = useState<TransparencyLedgerData | null>(null);

  useEffect(() => {
    fetch('/api/transparency-ledger')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setLedger(data as TransparencyLedgerData);
      })
      .catch(() => {
        // Keep clean static placeholder state if offline
      });
  }, []);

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
              <p className="mt-4 text-base text-white/75 leading-relaxed">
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

      {/* Distinction: Donations vs Sponsorship + Support Areas */}
      <section className="bg-[#F6F6F3] text-[#111215] py-16 border-b border-black/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-black/10 p-7">
              <p className="text-xs font-semibold text-[#1447E6]">Community Contributions</p>
              <h2 className="mt-2 font-display text-xl font-bold text-[#111215]">
                Voluntary Donations
              </h2>
              <p className="mt-2.5 text-sm text-[#111215]/75 leading-relaxed">
                Donations are voluntary contributions intended for defined community purposes such
                as creator stipends, equipment access, and free digital workshops. Donations are not
                claimed as tax-deductible unless formally confirmed under applicable law.
              </p>
            </div>
            <div className="rounded-2xl bg-white border border-black/10 p-7">
              <p className="text-xs font-semibold text-[#1447E6]">Commercial Partnerships</p>
              <h2 className="mt-2 font-display text-xl font-bold text-[#111215]">
                Brand Sponsorship
              </h2>
              <p className="mt-2.5 text-sm text-[#111215]/75 leading-relaxed">
                Sponsorship is a structured business partnership with mutually agreed deliverables,
                brand visibility rights, and campaign accountability reporting.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/sponsorship')}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-[#1447E6] hover:underline"
              >
                <span>View Sponsorship Programmes</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#1447E6]">Intended Support Areas</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#111215]">
              How the VYBZ Creator Opportunity Fund is designed to help
            </h2>
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {[
                {
                  num: '01.',
                  title: 'Paid opportunities for emerging creators',
                  body: 'Funding entry-level creator participation in independent artist music campaigns.',
                },
                {
                  num: '02.',
                  title: 'Equipment and internet access',
                  body: 'Targeted support for lighting, microphones, and reliable mobile data connectivity.',
                },
                {
                  num: '03.',
                  title: 'Free digital skills & content workshops',
                  body: 'Practical training in short-form filming, audio syncing, editing, and online safety.',
                },
                {
                  num: '04.',
                  title: 'Access to professional opportunities',
                  body: 'Bridging grassroots talent to formal creator briefs and portfolio building.',
                },
                {
                  num: '05.',
                  title: 'Underserved creative communities',
                  body: 'Special community-led projects outside major metropolitan entertainment hubs.',
                },
              ].map((area) => (
                <div key={area.num} className="rounded-xl bg-white border border-black/10 p-6">
                  <span className="font-mono text-xs text-[#1447E6]">{area.num}</span>
                  <h3 className="mt-2 font-display text-base font-bold text-[#111215]">{area.title}</h3>
                  <p className="mt-1.5 text-xs text-[#111215]/75 leading-relaxed">{area.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Reporting Ledger (Placeholder State + Compliance Guardrail) */}
      <section className="bg-white text-[#111215] py-16 lg:py-24">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <p className="text-xs font-semibold text-[#1447E6]">Transparent Reporting Ledger</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#111215]">
              VYBZ Creator Opportunity Fund — Public Accountability
            </h2>
            <p className="mt-3 text-sm text-[#111215]/75 leading-relaxed">
              The figures below are clearly marked placeholders. VYBZ NETWORK does not publish
              fabricated donation totals, beneficiary counts, or impact claims.
            </p>
          </div>

          <div className="rounded-2xl border border-black/15 overflow-hidden">
            <div className="bg-[#0B0C0E] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-2">
              <span className="font-display font-bold text-sm">
                Fund Ledger Status
              </span>
              <span className="font-mono text-xs text-[#FFB703]">
                Pre-Launch Governance · Placeholder Record
              </span>
            </div>

            <div className="divide-y divide-black/10 bg-[#F6F6F3]">
              {[
                {
                  label: 'Funds received',
                  value:
                    ledger?.fundsReceived !== null && ledger?.fundsReceived !== undefined
                      ? `$${ledger.fundsReceived}`
                      : 'Placeholder ($0.00 — Fundraising not yet active)',
                },
                {
                  label: 'Intended use',
                  value:
                    ledger?.intendedUse ||
                    'Creator campaign stipends, micro-grants, connectivity, and free workshops',
                },
                {
                  label: 'Funds spent',
                  value:
                    ledger?.fundsSpent !== null && ledger?.fundsSpent !== undefined
                      ? `$${ledger.fundsSpent}`
                      : 'Placeholder ($0.00 — Pending fund activation)',
                },
                {
                  label: 'Number of creators benefiting',
                  value:
                    ledger?.creatorsBenefiting !== null && ledger?.creatorsBenefiting !== undefined
                      ? String(ledger.creatorsBenefiting)
                      : 'Placeholder (Pending verified programme records)',
                },
                {
                  label: 'Opportunities delivered',
                  value:
                    ledger?.opportunitiesDelivered !== null &&
                    ledger?.opportunitiesDelivered !== undefined
                      ? String(ledger.opportunitiesDelivered)
                      : 'Placeholder (Pending verified programme records)',
                },
              ].map((row) => (
                <div
                  key={row.label}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <span className="font-semibold text-[#111215]">{row.label}</span>
                  <span className="font-mono text-xs sm:text-sm tabular-nums text-[#111215]/75">
                    {row.value}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Compliance & Payment Activation Notice */}
          <div className="mt-8 rounded-2xl border border-black/10 bg-[#F6F6F3] p-6 sm:p-8 flex items-start gap-4">
            <ShieldCheck className="w-6 h-6 text-[#1447E6] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-2 text-xs sm:text-sm text-[#111215]/80 leading-relaxed">
              <p className="font-bold text-[#111215]">
                Compliance &amp; Donation Checkout Notice
              </p>
              <p>
                Online donation payment processing is intentionally disabled at this stage. VYBZ
                NETWORK will only activate public donation payments once the organization has
                completed its formal legal structure, financial controls, and fundraising
                compliance.
              </p>
              <p>
                Nothing on this page constitutes a representation that contributions are
                tax-deductible. Organizations wishing to discuss structured institutional support
                or CSR partnerships may contact our team.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/contact')}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#111215] px-4 py-2 text-xs font-bold text-white hover:bg-[#272A30] transition-colors"
                >
                  <span>Inquire About Community Support</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
