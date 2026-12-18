interface VerifiedBadgeProps {
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  label?: string;
  className?: string;
}

export function VerifiedBadge({
  size = 'md',
  showLabel = false,
  label = 'Verified',
  className = '',
}: VerifiedBadgeProps) {
  const dim =
    size === 'sm' ? 'w-3.5 h-3.5' : size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';

  return (
    <span
      title="Verified VYBZ Creator"
      aria-label="Verified VYBZ Creator"
      className={`inline-flex items-center gap-1 shrink-0 align-middle ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className={`${dim} shrink-0 drop-shadow-[0_1px_4px_rgba(29,155,240,0.45)]`}
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10.5" fill="#1D9BF0" />
        <path
          d="M8.2 12.4l2.4 2.4 5.2-5.4"
          stroke="#FFFFFF"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showLabel && (
        <span className="text-[11px] font-bold text-[#1D9BF0] tracking-tight">
          {label}
        </span>
      )}
    </span>
  );
}
