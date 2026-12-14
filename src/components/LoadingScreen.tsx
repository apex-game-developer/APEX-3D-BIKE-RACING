import React from 'react';
import type { LoadingStageEvent } from '../types/game';

interface LoadingScreenProps {
  stage: LoadingStageEvent;
  visible: boolean;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  stage,
  visible,
}) => {
  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-0 z-50 flex flex-col justify-between bg-[#070A11] hud-safe-inset md:px-14 md:py-12 transition-opacity duration-500 ease-out ${
        visible
          ? 'opacity-100 pointer-events-auto'
          : 'opacity-0 pointer-events-none'
      }`}
    >
      {/* Subtle atmospheric horizon light wash */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 45% at 50% 88%, rgba(225, 29, 72, 0.16), transparent 70%), radial-gradient(ellipse 60% 40% at 22% 20%, rgba(56, 189, 248, 0.1), transparent 65%)',
        }}
      />

      {/* Top row: studio mark & version */}
      <div className="relative z-10 flex items-center justify-between text-xs text-slate-400">
        <span className="font-display font-bold tracking-wide text-slate-200 uppercase">
          Apex Velocity 3D
        </span>
        <span className="font-mono-tabular text-[11px] text-[#38BDF8]">
          Release v1.0 · Three.js WebGL
        </span>
      </div>

      {/* Center hero title */}
      <div className="relative z-10 mx-auto max-w-2xl text-center">
        <p className="mb-1.5 text-xs font-semibold tracking-[0.22em] text-[#38BDF8] uppercase sm:text-sm">
          Superbike Legends
        </p>
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl md:text-6xl uppercase [text-wrap:balance]">
          Apex Velocity 3D
        </h1>
        <p className="mx-auto mt-2.5 max-w-lg text-xs leading-relaxed text-slate-400 sm:mt-4 sm:text-sm">
          20 precision-engineered superbikes, 7 global expressway corridors, and
          9 competitive racing disciplines.
        </p>
      </div>

      {/* Bottom progress telemetry */}
      <div className="relative z-10 mx-auto w-full max-w-xl">
        <div className="mb-2 flex items-baseline justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-100 truncate sm:text-sm">
              {stage.stageLabel}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400 truncate">
              {stage.detail}
            </p>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-white shrink-0 sm:text-sm">
            {Math.round(stage.progress)}%
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#38BDF8] to-[#E11D48] transition-all duration-300 ease-out"
            style={{ width: `${Math.min(100, Math.max(4, stage.progress))}%` }}
          />
        </div>
      </div>
    </div>
  );
};
