import React, { useState } from 'react';
import { Mail, MessageSquare, Share2 } from 'lucide-react';
import { ApiSubmissionSuccess, SiteContentConfig } from '../types/platform';
import { CONTACT_PLACEHOLDERS, DEFAULT_SITE_CONFIG } from '../content/platformContent';
import { FormStatusBanner } from '../components/FormStatusBanner';
import { EditorialImage } from '../components/EditorialImage';

const INQUIRY_TYPES = [
  'Business inquiry',
  'Artist inquiry',
  'Creator inquiry',
  'Partnership inquiry',
  'Sponsorship inquiry',
  'General question',
];

const INITIAL_FORM = {
  inquiryType: INQUIRY_TYPES[0],
  fullName: '',
  email: '',
  organizationOrRole: '',
  whatsapp: '',
  subject: '',
  message: '',
};

export function ContactPage({ siteConfig }: { siteConfig?: SiteContentConfig }) {
  const pageCopy = siteConfig?.pages?.contact ?? DEFAULT_SITE_CONFIG.pages.contact;
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<ApiSubmissionSuccess | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!form.fullName.trim() || !form.email.trim() || !form.subject.trim() || !form.message.trim()) {
      setError('Please complete your name, valid email address, subject, and message.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Could not send message.');
      }
      setSuccess(data as ApiSubmissionSuccess);
      setForm(INITIAL_FORM);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error sending message.');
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

      <section className="bg-[#F6F6F3] text-[#111215] py-16 lg:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Inquiry Categories & Editable Contact Placeholders */}
          <div className="lg:col-span-5 space-y-6">
            <div className="rounded-2xl bg-white border border-black/10 p-6 sm:p-8 space-y-5">
              <h2 className="font-display text-xl font-bold text-[#111215]">
                Inquiry Desks
              </h2>
              <p className="text-xs text-[#111215]/70 leading-relaxed">
                Select your inquiry category in the form to route your request cleanly:
              </p>
              <ul className="space-y-2 text-sm text-[#111215]/85">
                <li>01. Business inquiries</li>
                <li>02. Artist campaign inquiries</li>
                <li>03. Creator onboarding &amp; network inquiries</li>
                <li>04. Music industry partnership inquiries</li>
                <li>05. Brand &amp; institutional sponsorship inquiries</li>
              </ul>
            </div>

            <div className="rounded-2xl bg-white border border-black/10 p-6 sm:p-8 space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#1447E6]">Editable Channel Placeholders</p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#111215]">
                  Direct Channels
                </h2>
              </div>

              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#1447E6] shrink-0 mt-1" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-[#111215]/60">Official Email</p>
                    <p className="font-mono text-xs mt-0.5 text-[#111215]">
                      {pageCopy.contactEmail || 'hello@vybznetwork.com'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MessageSquare className="w-4 h-4 text-[#1447E6] shrink-0 mt-1" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-[#111215]/60">WhatsApp Placeholder</p>
                    <p className="font-mono text-xs mt-0.5 text-[#111215]">{CONTACT_PLACEHOLDERS.whatsapp}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Share2 className="w-4 h-4 text-[#1447E6] shrink-0 mt-1" aria-hidden="true" />
                  <div className="w-full">
                    <p className="text-xs font-semibold text-[#111215]/60 mb-1.5">Social Media Placeholders</p>
                    <div className="space-y-1 text-xs">
                      {CONTACT_PLACEHOLDERS.socials.map((s) => (
                        <div key={s.platform} className="flex items-center justify-between gap-2 border-b border-black/5 pb-1">
                          <span className="font-medium text-[#111215]">{s.platform}</span>
                          <span className="font-mono text-[#111215]/65">{s.handle}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-7">
            <div className="rounded-2xl bg-white border border-black/10 p-6 sm:p-10">
              <h2 className="font-display text-2xl font-bold text-[#111215]">
                Send a Message
              </h2>
              <p className="mt-2 text-xs text-[#111215]/70 mb-6">
                All messages are stored privately on the server and assigned a reference code.
              </p>

              <FormStatusBanner
                success={success}
                error={error}
                onReset={() => setSuccess(null)}
              />

              <form onSubmit={handleSubmit} className="mt-5 space-y-5" noValidate>
                <div>
                  <label htmlFor="inquiryType" className="block text-xs font-semibold mb-1.5">
                    Inquiry category *
                  </label>
                  <select
                    id="inquiryType"
                    value={form.inquiryType}
                    onChange={(e) => setForm({ ...form, inquiryType: e.target.value })}
                    className="w-full rounded-lg border border-black/15 bg-white px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                  >
                    {INQUIRY_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="contactName" className="block text-xs font-semibold mb-1.5">
                      Full name *
                    </label>
                    <input
                      id="contactName"
                      type="text"
                      required
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="contactEmail" className="block text-xs font-semibold mb-1.5">
                      Email address *
                    </label>
                    <input
                      id="contactEmail"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="orgOrRole" className="block text-xs font-semibold mb-1.5">
                      Organization / Artist / Creator role
                    </label>
                    <input
                      id="orgOrRole"
                      type="text"
                      value={form.organizationOrRole}
                      onChange={(e) => setForm({ ...form, organizationOrRole: e.target.value })}
                      placeholder="Optional"
                      className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="contactWhatsapp" className="block text-xs font-semibold mb-1.5">
                      WhatsApp (optional)
                    </label>
                    <input
                      id="contactWhatsapp"
                      type="tel"
                      value={form.whatsapp}
                      onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                      className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="contactSubject" className="block text-xs font-semibold mb-1.5">
                    Subject *
                  </label>
                  <input
                    id="contactSubject"
                    type="text"
                    required
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="contactMessage" className="block text-xs font-semibold mb-1.5">
                    Message *
                  </label>
                  <textarea
                    id="contactMessage"
                    rows={5}
                    required
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className="w-full rounded-lg border border-black/15 px-3.5 py-2.5 text-sm focus:border-[#1447E6] focus:outline-none"
                  />
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-lg bg-[#111215] px-6 py-3 text-sm font-bold text-white hover:bg-[#272A30] disabled:opacity-60 transition-colors"
                  >
                    {submitting ? 'Sending...' : 'Send Inquiry'}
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
