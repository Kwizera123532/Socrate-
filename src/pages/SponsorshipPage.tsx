import React, { useState } from 'react';
import { ApiSubmissionSuccess } from '../types/platform';
import { AFRICAN_COUNTRIES, SPONSORSHIP_PROGRAMMES } from '../content/platformContent';
import { FormStatusBanner } from '../components/FormStatusBanner';
import { EditorialImage } from '../components/EditorialImage';

const INITIAL_FORM = {
  companyName: '',
  contactPerson: '',
  email: '',
  country: '',
  programme: SPONSORSHIP_PROGRAMMES[0].title,
  proposedBudget: '',
  message: '',
};

export function SponsorshipPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<ApiSubmissionSuccess | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!form.companyName.trim() || !form.contactPerson.trim() || !form.email.trim() || !form.country || !form.message.trim()) {
      setError('Please complete all required company, contact, country, and inquiry message fields.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/sponsors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not submit sponsorship inquiry.');
      }
      setSuccess(data as ApiSubmissionSuccess);
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error submitting sponsorship inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      {/* Hero */}
      <section className="bg-[#000000] text-white py-14 lg:py-20 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-bold text-[#25F4EE]">Brand &amp; Institutional Sponsorship</p>
              <h1 className="mt-3 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
                SPONSOR THE NEXT GENERATION
              </h1>
              <p className="mt-4 text-base text-white/75 leading-relaxed">
                Structured sponsorship programmes enabling companies, brands, and institutions to
                invest directly in African creators, emerging music talent, and regional creative
                ecosystems—backed by written agreements and transparent reporting.
              </p>
              <div className="mt-7">
                <a
                  href="#sponsor-inquiry-form"
                  className="inline-flex items-center rounded-lg bg-[#25F4EE] px-5 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2] transition-colors"
                >
                  Request Sponsorship Proposal
                </a>
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="h-full min-h-[260px] rounded-2xl overflow-hidden border border-white/15">
                <EditorialImage
                  src="/src/assets/images/sponsorship_next_gen_1797023157195.jpg"
                  alt="African digital creators collaborating during a media and equipment development workshop"
                  className="w-full h-full object-cover"
                  fallbackTitle="Sponsor the Next Generation"
                  fallbackSubtitle="Structured African creator programmes"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Five Programmes */}
      <section className="bg-[#F6F6F3] text-[#111215] py-16 border-b border-black/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold text-[#1447E6]">Five Sponsorship Programmes</p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#111215]">
              Targeted ways brands and institutions can back creative talent
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {SPONSORSHIP_PROGRAMMES.map((prog) => (
              <div key={prog.id} className="rounded-2xl bg-white border border-black/10 p-7 flex flex-col justify-between">
                <div>
                  <span className="font-mono text-xs text-[#1447E6]">{prog.number}.</span>
                  <h3 className="mt-2 font-display text-xl font-bold text-[#111215]">{prog.title}</h3>
                  <p className="mt-2.5 text-sm text-[#111215]/75 leading-relaxed">{prog.summary}</p>
                </div>
                <div className="mt-6 pt-4 border-t border-black/10 space-y-2 text-xs text-[#111215]/70">
                  <p>
                    <strong className="text-[#111215]">Who benefits:</strong> {prog.beneficiaries}
                  </p>
                  <p>
                    <strong className="text-[#111215]">Expected activities:</strong> {prog.activities}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Proposal Framework & Form */}
      <section id="sponsor-inquiry-form" className="bg-white text-[#111215] py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-semibold text-[#1447E6]">Sponsorship Proposal Framework</p>
              <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#111215]">
                Accountability &amp; Governance
              </h2>
              <p className="mt-3 text-sm text-[#111215]/75 leading-relaxed">
                Every sponsorship is scoped through a formal partnership proposal before activation.
                We do not invent prior sponsors or unverified past metrics.
              </p>
            </div>

            <div className="divide-y divide-black/10 border-t border-b border-black/10 text-sm">
              {[
                {
                  title: 'Programme objectives',
                  body: 'Defined creator output targets, skills training goals, or country focus agreed in writing.',
                },
                {
                  title: 'How sponsorship works',
                  body: 'Sponsor funding is allocated directly to an agreed programme budget with milestone schedules.',
                },
                {
                  title: 'Sponsor visibility by agreement',
                  body: 'Brand attribution, campaign credits, or co-branded workshops strictly as mutually approved.',
                },
                {
                  title: 'Campaign reporting & accountability',
                  body: 'Post-programme documentation detailing activities delivered, creator participation, and fund allocation.',
                },
              ].map((item) => (
                <div key={item.title} className="py-4">
                  <h3 className="font-display font-bold text-[#111215]">{item.title}</h3>
                  <p className="mt-1 text-xs text-[#111215]/70 leading-relaxed">{item.body}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-black/10 bg-[#F6F6F3] p-6 sm:p-10">
              <h2 className="font-display text-2xl font-bold text-[#111215]">
                Sponsor Inquiry Form
              </h2>
              <p className="mt-2 text-xs text-[#111215]/70 mb-6">
                Tell us which programme aligns with your organization. Our partnerships team will
                prepare a tailored proposal.
              </p>

              <FormStatusBanner
                success={success}
                error={error}
                onReset={() => setSuccess(null)}
              />

              <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="companyName" className="block text-xs font-semibold mb-1">
                      Company / brand name *
                    </label>
                    <input
                      id="companyName"
                      type="text"
                      required
                      value={form.companyName}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                      className="w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="sponsorContact" className="block text-xs font-semibold mb-1">
                      Contact person *
                    </label>
                    <input
                      id="sponsorContact"
                      type="text"
                      required
                      value={form.contactPerson}
                      onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                      className="w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="sponsorEmail" className="block text-xs font-semibold mb-1">
                      Email address *
                    </label>
                    <input
                      id="sponsorEmail"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="sponsorCountry" className="block text-xs font-semibold mb-1">
                      Country *
                    </label>
                    <select
                      id="sponsorCountry"
                      required
                      value={form.country}
                      onChange={(e) => setForm({ ...form, country: e.target.value })}
                      className="w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    >
                      <option value="">Select country</option>
                      {AFRICAN_COUNTRIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="programme" className="block text-xs font-semibold mb-1">
                      Sponsorship programme of interest *
                    </label>
                    <select
                      id="programme"
                      value={form.programme}
                      onChange={(e) => setForm({ ...form, programme: e.target.value })}
                      className="w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    >
                      {SPONSORSHIP_PROGRAMMES.map((p) => (
                        <option key={p.id} value={p.title}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="proposedBudget" className="block text-xs font-semibold mb-1">
                      Proposed sponsorship budget
                    </label>
                    <input
                      id="proposedBudget"
                      type="text"
                      placeholder="e.g. $1,000 – $10,000+ or exploratory"
                      value={form.proposedBudget}
                      onChange={(e) => setForm({ ...form, proposedBudget: e.target.value })}
                      className="w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="sponsorMessage" className="block text-xs font-semibold mb-1">
                    Message &amp; programme goals *
                  </label>
                  <textarea
                    id="sponsorMessage"
                    rows={4}
                    required
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Share target regions, creator priorities, or timeline..."
                    className="w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#111215] px-6 py-3 text-sm font-bold text-white hover:bg-[#272A30] disabled:opacity-60 transition-colors"
                  >
                    {submitting ? 'Submitting...' : 'Submit Sponsor Inquiry'}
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
