import React, { useEffect, useRef, useState } from 'react';
import { Menu, X, ChevronDown, CheckCircle2 } from 'lucide-react';
import { RoutePath, SiteContentConfig } from '../types/platform';
import { CONTACT_PLACEHOLDERS, DEFAULT_SITE_CONFIG } from '../content/platformContent';
import { fetchJsonSafe } from '../lib/safeFetch';
import { DobeChatWidget } from './DobeChatWidget';

interface LayoutProps {
  currentPath: RoutePath | '404';
  onNavigate: (path: RoutePath) => void;
  siteConfig?: SiteContentConfig;
  children: React.ReactNode;
}

interface NavGroup {
  label: string;
  items: { label: string; path: RoutePath; description: string }[];
}

const NAV_GROUPS: Record<'creators' | 'partners' | 'company', NavGroup> = {
  creators: {
    label: 'Creators',
    items: [
      {
        label: 'Creator Account & Dashboard',
        path: '/creator-network',
        description: 'Create account, post content links & track live earnings',
      },
      {
        label: 'Featured Creators',
        path: '/featured-creators',
        description: 'Browse sample profiles & request custom collaborations',
      },
    ],
  },
  partners: {
    label: 'Partners',
    items: [
      {
        label: 'Industry Partners',
        path: '/industry-partners',
        description: 'Labels, distributors, publishers & event companies',
      },
      {
        label: 'Sponsorship',
        path: '/sponsorship',
        description: 'Sponsor the Next Generation brand programmes',
      },
      {
        label: 'Support African Creators',
        path: '/support-african-creators',
        description: 'VYBZ Creator Opportunity Fund & governance',
      },
    ],
  },
  company: {
    label: 'About',
    items: [
      {
        label: 'About Us',
        path: '/about',
        description: 'Vision, mission, approach & platform roadmap',
      },
      {
        label: 'Contact',
        path: '/contact',
        description: 'Artist, creator, business & sponsorship inquiries',
      },
    ],
  },
};

const ALL_PAGES: { label: string; path: RoutePath; group: string }[] = [
  { label: 'Home', path: '/', group: 'Platform' },
  { label: 'VYBZ Social App', path: '/app', group: 'Platform' },
  { label: 'For Artists', path: '/artists', group: 'Music & Creators' },
  { label: 'Creator Account & Dashboard', path: '/creator-network', group: 'Music & Creators' },
  { label: 'Featured Creators', path: '/featured-creators', group: 'Music & Creators' },
  { label: 'Industry Partners', path: '/industry-partners', group: 'Partners & Impact' },
  { label: 'Sponsorship', path: '/sponsorship', group: 'Partners & Impact' },
  { label: 'Support African Creators', path: '/support-african-creators', group: 'Partners & Impact' },
  { label: 'About Us', path: '/about', group: 'Organization' },
  { label: 'Contact', path: '/contact', group: 'Organization' },
];

export function Layout({
  currentPath,
  onNavigate,
  siteConfig = DEFAULT_SITE_CONFIG,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<'creators' | 'partners' | 'company' | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  const [nlEmail, setNlEmail] = useState('');
  const [nlName, setNlName] = useState('');
  const [nlLoading, setNlLoading] = useState(false);
  const [nlStatus, setNlStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNlStatus(null);
    if (!nlEmail.trim()) {
      setNlStatus({ type: 'err', text: 'Enter a valid email address.' });
      return;
    }
    setNlLoading(true);
    try {
      const { res, data } = await fetchJsonSafe<{ message?: string; error?: string }>(
        '/api/newsletter',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: nlEmail.trim(), name: nlName.trim(), source: 'footer' }),
        },
      );
      if (!res.ok) throw new Error(data.error || 'Could not subscribe.');
      setNlStatus({
        type: 'ok',
        text: data.message || 'Subscribed to VYBZ NETWORK updates.',
      });
      setNlEmail('');
      setNlName('');
    } catch (err) {
      setNlStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to subscribe right now.',
      });
    } finally {
      setNlLoading(false);
    }
  };

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenDropdown(null);
        setMobileOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const navigate = (path: RoutePath) => {
    setOpenDropdown(null);
    setMobileOpen(false);
    onNavigate(path);
  };

  const isGroupActive = (groupKey: 'creators' | 'partners' | 'company') =>
    NAV_GROUPS[groupKey].items.some((item) => item.path === currentPath);

  return (
    <div className="min-h-screen flex flex-col bg-[#000000] text-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:bg-[#25F4EE] focus:text-black focus:px-4 focus:py-2 focus:rounded-md focus:font-bold"
      >
        Skip to main content
      </a>

      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 bg-[#000000]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Official PNG Brand Logo */}
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="VYBZ NETWORK Home"
            className="flex items-center shrink-0 py-1 hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#25F4EE]"
          >
            <img
              src="/assets/vybz-logo.png"
              alt="VYBZ NETWORK"
              className="h-10 sm:h-11 w-auto object-contain select-none"
            />
          </button>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav
            ref={navRef}
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => navigate('/artists')}
              className={`whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#25F4EE] ${
                currentPath === '/artists'
                  ? 'text-[#25F4EE] underline underline-offset-8 decoration-2'
                  : 'text-white/80'
              }`}
            >
              For Artists
            </button>

            {(['creators', 'partners', 'company'] as const).map((groupKey) => {
              const group = NAV_GROUPS[groupKey];
              const active = isGroupActive(groupKey);
              const isOpen = openDropdown === groupKey;
              return (
                <div key={groupKey} className="relative">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenDropdown(isOpen ? null : groupKey)}
                    className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#25F4EE] ${
                      active ? 'text-[#25F4EE]' : 'text-white/80'
                    }`}
                  >
                    <span>{group.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-150 ${isOpen ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {isOpen && (
                    <div className="absolute left-0 top-full mt-3 w-72 rounded-xl border border-white/15 bg-[#0E1015] p-2 shadow-2xl">
                      {group.items.map((item) => (
                        <button
                          key={item.path}
                          type="button"
                          onClick={() => navigate(item.path)}
                          className={`w-full text-left rounded-lg px-3.5 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[#25F4EE] ${
                            currentPath === item.path
                              ? 'bg-white/10 text-[#25F4EE]'
                              : 'text-white hover:bg-white/5'
                          }`}
                        >
                          <div className="text-sm font-semibold">{item.label}</div>
                          <div className="text-xs text-white/60 mt-0.5 leading-snug">
                            {item.description}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={() => navigate('/contact')}
              className={`whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#25F4EE] ${
                currentPath === '/contact'
                  ? 'text-[#25F4EE] underline underline-offset-8 decoration-2'
                  : 'text-white/80'
              }`}
            >
              Contact
            </button>
          </nav>

          {/* Zone 3: Primary Actions + Mobile Menu Button */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="hidden sm:inline-flex items-center justify-center rounded-lg border border-[#25F4EE]/45 bg-[#25F4EE]/10 px-3.5 py-2 text-xs font-bold text-[#25F4EE] hover:bg-[#25F4EE]/20 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25F4EE]"
            >
              Social App
            </button>

            <button
              type="button"
              onClick={() => navigate('/creator-network')}
              className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#25F4EE] px-4 py-2 text-xs font-extrabold text-black hover:bg-[#52F7F2] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25F4EE]"
            >
              Creator Portal
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/15 text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-[#25F4EE]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Responsive Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-x-0 top-16 bottom-0 z-30 bg-[#000000] border-t border-white/10 overflow-y-auto px-5 py-6">
          <nav aria-label="Mobile navigation" className="max-w-lg mx-auto space-y-6">
            {['Platform', 'Music & Creators', 'Partners & Impact', 'Organization'].map(
              (groupName) => {
                const items = ALL_PAGES.filter((p) => p.group === groupName);
                return (
                  <div key={groupName} className="border-b border-white/10 pb-4 last:border-b-0">
                    <p className="text-xs font-semibold text-white/50 mb-2">{groupName}</p>
                    <div className="grid grid-cols-1 gap-1">
                      {items.map((item) => (
                        <button
                          key={item.path}
                          type="button"
                          onClick={() => navigate(item.path)}
                          className={`w-full text-left px-3 py-3 rounded-lg text-base font-medium transition-colors min-h-[44px] ${
                            currentPath === item.path
                              ? 'bg-white/10 text-[#25F4EE]'
                              : 'text-white hover:bg-white/5'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              },
            )}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigate('/artists')}
                className="w-full rounded-lg bg-[#25F4EE] px-5 py-3.5 text-sm font-extrabold text-black hover:bg-[#52F7F2] transition-colors min-h-[44px]"
              >
                Submit Music Link
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* Main Content */}
      <main id="main-content" className="flex-1">
        {children}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="bg-[#050608] border-t border-white/10 text-white/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-10 border-b border-white/10">
            <div className="lg:col-span-4 space-y-3">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="VYBZ NETWORK Home"
                className="inline-flex items-center hover:opacity-90 transition-opacity focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#25F4EE]"
              >
                <img
                  src="/assets/vybz-logo.png"
                  alt="VYBZ NETWORK"
                  className="h-14 w-auto object-contain select-none"
                />
              </button>
              <p className="text-sm font-bold text-[#25F4EE]">{siteConfig.footerTagline}</p>
              <p className="text-sm text-white/65 leading-relaxed max-w-sm">
                {siteConfig.footerSubtext}
              </p>
            </div>

            <div className="lg:col-span-3 space-y-2.5 text-sm">
              <h2 className="text-xs font-semibold text-white/50">Accounts &amp; Portals</h2>
              <ul className="space-y-2">
                <li>
                  <button type="button" onClick={() => navigate('/')} className="hover:text-white transition-colors">
                    Home
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/artists')} className="hover:text-white transition-colors">
                    For Artists
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/creator-network')} className="hover:text-white transition-colors">
                    Creator Account &amp; Dashboard
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/featured-creators')} className="hover:text-white transition-colors">
                    Featured Creators
                  </button>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2 space-y-2.5 text-sm">
              <h2 className="text-xs font-semibold text-white/50">Partners &amp; Info</h2>
              <ul className="space-y-2">
                <li>
                  <button type="button" onClick={() => navigate('/industry-partners')} className="hover:text-white transition-colors">
                    Industry Partners
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/sponsorship')} className="hover:text-white transition-colors">
                    Sponsorship
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/support-african-creators')} className="hover:text-white transition-colors">
                    Support African Creators
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/about')} className="hover:text-white transition-colors">
                    About Us
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => navigate('/contact')} className="hover:text-white transition-colors">
                    Contact
                  </button>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3 space-y-3 text-xs text-white/65">
              <h2 className="text-xs font-semibold text-white/50">Newsletter &amp; Channels</h2>
              <p className="text-white/60 leading-relaxed">
                Get creator calls, music campaign updates, and 26th payout cycle notices.
              </p>

              <form onSubmit={handleNewsletterSubmit} className="space-y-2" noValidate>
                <input
                  type="text"
                  value={nlName}
                  onChange={(e) => setNlName(e.target.value)}
                  placeholder="Your name (optional)"
                  aria-label="Newsletter name"
                  className="w-full rounded-lg border border-white/15 bg-[#0E1015] px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#25F4EE] focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    type="email"
                    required
                    value={nlEmail}
                    onChange={(e) => setNlEmail(e.target.value)}
                    placeholder="you@example.com"
                    aria-label="Newsletter email address"
                    className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#0E1015] px-3 py-2 text-xs text-white placeholder:text-white/40 focus:border-[#25F4EE] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={nlLoading}
                    className="rounded-lg bg-[#25F4EE] px-3.5 py-2 text-xs font-extrabold text-black hover:bg-[#52F7F2] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    {nlLoading ? '...' : 'Subscribe'}
                  </button>
                </div>
                {nlStatus && (
                  <p
                    role="status"
                    className={`flex items-center gap-1.5 text-[11px] font-semibold ${
                      nlStatus.type === 'ok' ? 'text-emerald-400' : 'text-[#FE2C55]'
                    }`}
                  >
                    {nlStatus.type === 'ok' && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                    <span>{nlStatus.text}</span>
                  </p>
                )}
              </form>

              <div className="pt-1 space-y-1 text-white/55">
                <p>
                  Assistant:{' '}
                  <span className="text-[#25F4EE] font-semibold">
                    Chat with Team (Online 24 Hours)
                  </span>
                </p>
                <p>Email: {CONTACT_PLACEHOLDERS.email}</p>
                <p className="text-white/45">
                  Creator Payout Cycle: 26th of every month · Artist Review Window: 15 min – 24 hrs
                </p>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-white/45">
            <p>&copy; {new Date().getFullYear()} VYBZ NETWORK. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <span>Official VYBZ NETWORK Featured Creators &amp; Partnerships.</span>
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="font-mono text-[11px] tracking-widest text-white/35 hover:text-[#25F4EE] transition-colors"
              >
                VYBZ
              </button>
            </div>
          </div>
        </div>
      </footer>

      <DobeChatWidget />
    </div>
  );
}
