import { useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';

interface EditorialImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  fallbackSubtitle?: string;
  badgeLabel?: string;
  tone?: 'gold' | 'cobalt' | 'ember' | 'stone';
}

const TONE_BACKGROUNDS: Record<'gold' | 'cobalt' | 'ember' | 'stone', string> = {
  gold: 'from-[#0E181A] via-[#0B0C10] to-[#000000]',
  cobalt: 'from-[#081A1D] via-[#0B0C10] to-[#000000]',
  ember: 'from-[#1D0A12] via-[#0B0C10] to-[#000000]',
  stone: 'from-[#14161D] via-[#0B0C10] to-[#000000]',
};

export function EditorialImage({
  src,
  alt,
  className = '',
  fallbackTitle = 'VYBZ NETWORK',
  fallbackSubtitle = 'Editorial visual showcase',
  badgeLabel = 'VYBZ SHOWCASE',
  tone = 'gold',
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${TONE_BACKGROUNDS[tone]} flex flex-col justify-between p-6 text-white ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg
          className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
          viewBox="0 0 300 400"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="146" cy="170" r="106" stroke="#25F4EE" strokeWidth="1" />
          <circle cx="154" cy="170" r="106" stroke="#FE2C55" strokeWidth="1" />
          <path d="M40 290 Q150 230 260 290" stroke="#25F4EE" strokeWidth="1" />
          <path d="M40 315 Q150 255 260 315" stroke="#FE2C55" strokeWidth="0.75" />
        </svg>
        <div className="relative z-10 flex items-center justify-between text-xs text-white/60 font-mono">
          <span>{badgeLabel}</span>
          <Music2 className="w-4 h-4 text-[#25F4EE]" aria-hidden="true" />
        </div>
        <div className="relative z-10 mt-auto">
          <p className="font-display text-2xl font-bold tracking-tight text-white">
            {fallbackTitle}
          </p>
          <p className="mt-1 text-xs text-white/70">{fallbackSubtitle}</p>
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
    />
  );
}
