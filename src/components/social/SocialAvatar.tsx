import { useState } from 'react';
import { BadgeCheck } from 'lucide-react';

interface SocialAvatarProps {
  name: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isOnline?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<SocialAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-[11px]',
  sm: 'w-9 h-9 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-16 h-16 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

function getInitials(name: string): string {
  const parts = (name || 'V').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

export function SocialAvatar({
  name,
  src,
  size = 'md',
  isOnline = false,
  className = '',
}: SocialAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(src && !imgFailed);

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {showImage ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`${SIZE_CLASSES[size]} rounded-full object-cover bg-[#14171A] border border-white/15`}
        />
      ) : (
        <div
          aria-label={name}
          className={`${SIZE_CLASSES[size]} rounded-full bg-gradient-to-br from-[#0e3f42] via-[#101417] to-[#1a1f24] border border-[#25F4EE]/35 text-[#25F4EE] font-display font-bold flex items-center justify-center select-none`}
        >
          {getInitials(name)}
        </div>
      )}
      {isOnline && (
        <span
          aria-label="Online"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#25F4EE] border-2 border-[#000000]"
        />
      )}
    </div>
  );
}

export function SocialVerifiedTick({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <BadgeCheck
      className={`${className} text-[#25F4EE] fill-[#25F4EE]/15 shrink-0 inline-block`}
      aria-label="Verified account"
    />
  );
}
