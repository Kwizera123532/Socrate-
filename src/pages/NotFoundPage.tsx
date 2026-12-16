import { ArrowLeft } from 'lucide-react';
import { RoutePath } from '../types/platform';

interface NotFoundPageProps {
  onNavigate: (path: RoutePath) => void;
}

export function NotFoundPage({ onNavigate }: NotFoundPageProps) {
  return (
    <section className="bg-[#000000] text-white py-24 lg:py-32">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <p className="font-mono text-sm text-[#25F4EE]">404 · Page Not Found</p>
        <h1 className="mt-3 font-display text-4xl sm:text-5xl font-extrabold tracking-tight text-white">
          This route does not exist on VYBZ NETWORK.
        </h1>
        <p className="mt-4 text-base text-white/70 max-w-xl mx-auto leading-relaxed">
          The page you requested may have moved or the URL may be incomplete.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#25F4EE] px-5 py-3 text-sm font-extrabold text-black hover:bg-[#52F7F2] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Home</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/creator-network')}
            className="rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
          >
            Creator Portal
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/artists')}
            className="rounded-lg border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10 transition-colors"
          >
            For Artists
          </button>
        </div>
      </div>
    </section>
  );
}
