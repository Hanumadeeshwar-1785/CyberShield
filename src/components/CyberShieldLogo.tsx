import React from 'react';

interface CyberShieldLogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

export const CyberShieldLogo: React.FC<CyberShieldLogoProps> = ({
  size = 32,
  showWordmark = true,
  className = '',
}) => {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="csShieldGrad" x1="4" y1="3" x2="36" y2="37" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="52%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#7C3AED" />
          </linearGradient>
          <linearGradient id="csShieldFill" x1="20" y1="4" x2="20" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1E3A8A" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#4C1D95" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        {/* Outer precision shield */}
        <path
          d="M20 3L34 8.5V18.8C34 27.6 28.1 34.4 20 37C11.9 34.4 6 27.6 6 18.8V8.5L20 3Z"
          fill="url(#csShieldFill)"
          stroke="url(#csShieldGrad)"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {/* Integrated padlock shackle */}
        <path
          d="M15.8 18.2V15.4C15.8 13.08 17.68 11.2 20 11.2C22.32 11.2 24.2 13.08 24.2 15.4V18.2"
          stroke="#E0F2FE"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        {/* Integrated padlock body */}
        <rect
          x="13.5"
          y="18.2"
          width="13"
          height="9.8"
          rx="2.4"
          fill="url(#csShieldGrad)"
          stroke="#E0F2FE"
          strokeWidth="1.2"
        />
        {/* Keyhole */}
        <circle cx="20" cy="22.4" r="1.45" fill="#060B19" />
        <path d="M20 23.4V25.5" stroke="#060B19" strokeWidth="1.5" strokeLinecap="round" />
      </svg>

      {showWordmark && (
        <span className="font-display text-lg font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0">
          CyberShield
        </span>
      )}
    </div>
  );
};
