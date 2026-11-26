import React from 'react';

interface AppyLogoProps {
  variant?: 'mark' | 'nav' | 'header' | 'splash';
  className?: string;
}

export const AppyLogo: React.FC<AppyLogoProps> = ({ variant = 'nav', className = '' }) => {
  const iconSize =
    variant === 'splash' ? 84 : variant === 'header' ? 48 : variant === 'mark' ? 36 : 34;

  return (
    <div className={`inline-flex items-center gap-2.5 select-none shrink-0 ${className}`}>
      <div
        className="relative flex items-center justify-center shrink-0"
        style={{ width: iconSize, height: iconSize }}
      >
        <svg
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full drop-shadow-[0_6px_18px_rgba(255,45,107,0.28)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="appyFrameGrad" x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1B1B28" />
              <stop offset="100%" stopColor="#0C0C14" />
            </linearGradient>
            <linearGradient id="appyStrokeGrad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#00F0FF" />
              <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#FF2D6B" />
            </linearGradient>
            <linearGradient id="appyCoralGrad" x1="22" y1="18" x2="48" y2="46" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FF5286" />
              <stop offset="100%" stopColor="#FF1A5E" />
            </linearGradient>
          </defs>

          {/* Sleek obsidian rounded film frame */}
          <rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="16"
            fill="url(#appyFrameGrad)"
            stroke="url(#appyStrokeGrad)"
            strokeWidth="2.2"
          />

          {/* Subtle film-strip sprocket notches on left & right */}
          <rect x="9.5" y="15" width="3.5" height="6" rx="1.5" fill="#00F0FF" fillOpacity="0.65" />
          <rect x="9.5" y="29" width="3.5" height="6" rx="1.5" fill="#FFFFFF" fillOpacity="0.35" />
          <rect x="9.5" y="43" width="3.5" height="6" rx="1.5" fill="#FF2D6B" fillOpacity="0.7" />

          <rect x="51" y="15" width="3.5" height="6" rx="1.5" fill="#00F0FF" fillOpacity="0.45" />
          <rect x="51" y="29" width="3.5" height="6" rx="1.5" fill="#FFFFFF" fillOpacity="0.25" />
          <rect x="51" y="43" width="3.5" height="6" rx="1.5" fill="#FF2D6B" fillOpacity="0.55" />

          {/* Electric cyan kinetic offset play triangle */}
          <path
            d="M22.5 18.8C22.5 16.9 24.6 15.7 26.2 16.7L44.2 27.9C45.7 28.8 45.7 31 44.2 31.9L26.2 43.1C24.6 44.1 22.5 42.9 22.5 41V18.8Z"
            fill="#00F0FF"
            opacity="0.92"
          />

          {/* Energetic coral-pink offset play triangle */}
          <path
            d="M26.5 22.8C26.5 20.9 28.6 19.7 30.2 20.7L48.2 31.9C49.7 32.8 49.7 35 48.2 35.9L30.2 47.1C28.6 48.1 26.5 46.9 26.5 45V22.8Z"
            fill="url(#appyCoralGrad)"
            opacity="0.95"
          />

          {/* Crisp bright white overlap core */}
          <path
            d="M26.5 22.8C26.5 20.9 28.6 19.7 30.2 20.7L44.2 29.4C45.3 30.1 45.3 31.7 44.2 32.4L30.2 41.1C28.6 42.1 26.5 40.9 26.5 39V22.8Z"
            fill="#FFFFFF"
          />
        </svg>
      </div>

      {variant !== 'mark' && (
        <div className="flex flex-col leading-none">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-bold tracking-tight text-white whitespace-nowrap ${
                variant === 'splash'
                  ? 'text-4xl'
                  : variant === 'header'
                  ? 'text-2xl'
                  : 'text-xl'
              }`}
              style={{ fontFamily: 'var(--font-sans)' }}
            >
              অ্যাপী
            </span>
            <span
              className={`font-semibold tracking-wide bg-gradient-to-r from-[#00F0FF] to-[#FF2D6B] bg-clip-text text-transparent whitespace-nowrap ${
                variant === 'splash'
                  ? 'text-lg'
                  : variant === 'header'
                  ? 'text-sm'
                  : 'text-xs'
              }`}
              style={{ fontFamily: 'var(--font-display)' }}
            >
              APY
            </span>
          </div>
          {variant === 'splash' && (
            <span className="text-xs text-zinc-400 tracking-wide mt-1.5">
              Short Reels · Live Moments
            </span>
          )}
        </div>
      )}
    </div>
  );
};
