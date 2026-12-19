import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface RotateToLandscapeOverlayProps {
  visible: boolean;
  isRacing?: boolean;
  onExitToMenu?: () => void;
}

/**
 * Full-screen landscape orientation guard displayed across the entire application
 * whenever a mobile phone or tablet is held in portrait orientation.
 */
export const RotateToLandscapeOverlay: React.FC<
  RotateToLandscapeOverlayProps
> = React.memo(({ visible, isRacing = false, onExitToMenu }) => {
  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rotate your device to landscape"
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-[#060910]/98 hud-safe-inset text-center overflow-y-auto"
    >
      <div className="w-full max-w-xs rounded-2xl border border-white/14 bg-[#0D1320] px-5 py-6 sm:px-6 sm:py-8 shadow-2xl">
        {/* Animated Rotating Phone Graphic */}
        <div className="mx-auto flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-2xl border border-[#38BDF8]/35 bg-[#0A1829]">
          <svg
            viewBox="0 0 64 64"
            className="h-14 w-14 text-[#38BDF8] animate-phone-rotate"
            fill="none"
            aria-hidden="true"
          >
            <rect
              x="19"
              y="9"
              width="26"
              height="46"
              rx="4.5"
              stroke="currentColor"
              strokeWidth="2.6"
              fill="#0E223A"
            />
            <line
              x1="28"
              y1="14"
              x2="36"
              y2="14"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M23 36L31 28L36 33L41 27"
              stroke="#E11D48"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="49.5" r="1.7" fill="currentColor" />
            <path
              d="M11 24C9.2 28.8 9.6 34.4 12.2 39"
              stroke="#38BDF8"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <path
              d="M8.5 26.5L11.2 23.2L14 26.2"
              stroke="#38BDF8"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <p className="mt-5 text-[11px] font-semibold tracking-[0.2em] text-[#38BDF8] uppercase">
          Apex Velocity 3D · Landscape Only
        </p>

        <h2 className="font-display mt-2 text-xl font-bold leading-tight tracking-wide text-white [text-wrap:balance]">
          ROTATE YOUR DEVICE TO LANDSCAPE
        </h2>

        <p className="mt-3 text-xs leading-relaxed text-slate-300">
          {isRacing
            ? 'Turn your device horizontally for full-screen highway visibility and dual-thumb racing controls. Your ride is safely paused and will resume automatically.'
            : 'Turn your phone or tablet horizontally to access the full-screen 3D showroom, main menu, and high-speed racing interface.'}
        </p>

        {isRacing && onExitToMenu && (
          <button
            type="button"
            onClick={onExitToMenu}
            className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-white/14 bg-[#141C2E] px-4 text-xs font-medium text-slate-200 transition-colors hover:border-white/28 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Menu</span>
          </button>
        )}
      </div>
    </div>
  );
});
