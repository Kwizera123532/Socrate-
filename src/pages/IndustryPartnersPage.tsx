import React, { useState } from 'react';
import { ApiSubmissionSuccess, SiteContentConfig } from '../types/platform';
import { AFRICAN_COUNTRIES, DEFAULT_SITE_CONFIG } from '../content/platformContent';
import { FormStatusBanner } from '../components/FormStatusBanner';
import { EditorialImage } from '../components/EditorialImage';

const PARTNER_CATEGORIES = [
  'Record label',
  'Music distribution company',
  'Artist management agency',
  'Recording studio / producer',
  'Music publisher / rights organization',
  'Concert & event company',
  'Media & entertainment business',
];

const INITIAL_FORM = {
  organizationName: '',
  website: '',
  contactPerson: '',
  email: '',
  country: '',
  organizationType: 'Record label',
  proposedCollaboration: '',
  additionalInfo: '',
};

export function IndustryPartnersPage({ siteConfig }: { siteConfig?: SiteContentConfig }) {
  const pageCopy = siteConfig?.pages?.industryPartners ?? DEFAULT_SITE_CONFIG.pages.industryPartners;
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<ApiSubmissionSuccess | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!form.organizationName.trim() || !form.contactPerson.trim() || !form.email.trim() || !form.country || !form.proposedCollaboration.trim()) {
      setError('Please complete all required organization, contact, and collaboration proposal fields.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not submit partner inquiry.');
      }
      setSuccess(data as ApiSubmissionSuccess);
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error submitting inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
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

      <section className="bg-[#F6F6F3] text-[#111215] py-16 border-b border-black/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#1447E6]">Who We Collaborate With</p>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#111215]">
                Industry Partner Categories
              </h2>
              <ul className="mt-5 space-y-2.5 text-sm font-medium text-[#111215]/85">
                {PARTNER_CATEGORIES.map((item, idx) => (
                  <li key={item} className="rounded-xl bg-white border border-black/10 px-4 py-3 flex items-center gap-3">
                    <span className="font-mono text-xs text-[#1447E6]">0{idx + 1}.</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-2xl bg-white border border-black/10 p-6">
              <h3 className="font-display text-base font-bold text-[#111215]">
                Logo &amp; Endorsement Policy
              </h3>
              <p className="mt-2 text-xs text-[#111215]/70 leading-relaxed">
                VYBZ NETWORK never displays third-party business logos as official partners unless
                a written partnership agreement is confirmed and brand usage permission has been
                granted.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-10">
            <div>
              <p className="text-xs font-semibold text-[#1447E6]">Areas of Collaboration</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#111215]">
                How industry teams work with VYBZ NETWORK
              </h2>
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
                {[
                  {
                    title: 'Creator discovery',
                    desc: 'Source vetted dancers, comedians, and lifestyle creators across targeted African markets.',
                  },
                  {
                    title: 'Music promotion campaigns',
                    desc: 'Coordinate multi-creator video campaigns for catalog priorities and emerging roster acts.',
                  },
                  {
                    title: 'New release promotion',
                    desc: 'Align creator briefs, sound cues, and rollout windows with official single and EP dates.',
                  },
                  {
                    title: 'Talent development',
                    desc: 'Connect developing artists with structured digital visibility and regional creative communities.',
                  },
                  {
                    title: 'Creator campaigns',
                    desc: 'Commission custom multi-country activations or Featured Creator negotiations.',
                  },
                  {
                    title: 'Industry services',
                    desc: 'Explore distribution tie-ins, showcase events, publishing awareness, and co-produced initiatives.',
                  },
                ].map((area) => (
                  <div key={area.title} className="rounded-xl bg-white border border-black/10 p-5">
                    <h3 className="font-display text-base font-bold text-[#111215]">{area.title}</h3>
                    <p className="mt-1.5 text-xs text-[#111215]/75 leading-relaxed">{area.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Become a Partner Form */}
            <div className="rounded-2xl bg-white border border-black/10 p-6 sm:p-8">
              <h2 className="font-display text-2xl font-bold text-[#111215]">
                Become a Partner
              </h2>
              <p className="mt-2 text-xs text-[#111215]/70 mb-6">
                Submit your organization details and proposed collaboration scope. Partner inquiries
                are stored privately for partnership review.
              </p>

              <FormStatusBanner
                success={success}
                error={error}
                onReset={() => setSuccess(null)}
              />

              <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="orgName" className="block text-xs font-semibold mb-1">
                      Organization name *
                    </label>
                    <input
                      id="orgName"
                      type="text"
                      required
                      value={form.organizationName}
                      onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                      className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="orgWebsite" className="block text-xs font-semibold mb-1">
                      Website (https://...)
                    </label>
                    <input
                      id="orgWebsite"
                      type="url"
                      placeholder="https://example.com"
                      value={form.website}
                      onChange={(e) => setForm({ ...form, website: e.target.value })}
                      className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="contactPerson" className="block text-xs font-semibold mb-1">
                      Contact person *
                    </label>
                    <input
                      id="contactPerson"
                      type="text"
                      required
                      value={form.contactPerson}
                      onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                      className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="partnerEmail" className="block text-xs font-semibold mb-1">
                      Email address *
                    </label>
                    <input
                      id="partnerEmail"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="partnerCountry" className="block text-xs font-semibold mb-1">
                      Country *
                    </label>
                    <select
                      id="partnerCountry"
                      required
                      value={form.country}
                      onChange={(e) => setForm({ ...form, country: e.target.value })}
                      className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm bg-white focus:border-[#1447E6] focus:outline-none"
                    >
                      <option value="">Select country</option>
                      {AFRICAN_COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="orgType" className="block text-xs font-semibold mb-1">
                      Organization type *
                    </label>
                    <select
                      id="orgType"
                      value={form.organizationType}
                      onChange={(e) => setForm({ ...form, organizationType: e.target.value })}
                      className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm bg-white focus:border-[#1447E6] focus:outline-none"
                    >
                      {PARTNER_CATEGORIES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="proposedCollaboration" className="block text-xs font-semibold mb-1">
                    Proposed collaboration *
                  </label>
                  <textarea
                    id="proposedCollaboration"
                    rows={3}
                    required
                    value={form.proposedCollaboration}
                    onChange={(e) => setForm({ ...form, proposedCollaboration: e.target.value })}
                    placeholder="Outline how your team would like to collaborate with VYBZ NETWORK..."
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="partnerAdditionalInfo" className="block text-xs font-semibold mb-1">
                    Additional information
                  </label>
                  <textarea
                    id="partnerAdditionalInfo"
                    rows={2}
                    value={form.additionalInfo}
                    onChange={(e) => setForm({ ...form, additionalInfo: e.target.value })}
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#111215] px-6 py-3 text-sm font-bold text-white hover:bg-[#272A30] disabled:opacity-60 transition-colors"
                  >
                    {submitting ? 'Submitting...' : 'Submit Partner Application'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
