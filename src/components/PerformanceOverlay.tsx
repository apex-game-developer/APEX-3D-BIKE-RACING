import React from 'react';
import type { PerformanceStatsSnapshot } from '../types/game';

interface PerformanceOverlayProps {
  stats: PerformanceStatsSnapshot | null;
  visible: boolean;
}

const QUALITY_LABELS: Record<string, string> = {
  auto: 'Auto',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  ultra: 'Ultra',
};

export const PerformanceOverlay: React.FC<PerformanceOverlayProps> = React.memo(({
  stats,
  visible,
}) => {
  if (!visible || !stats) return null;

  const fpsColor =
    stats.currentFps >= 55
      ? 'text-[#34D399]'
      : stats.currentFps >= 36
        ? 'text-[#FBBF24]'
        : 'text-[#F87171]';

  const qualityText =
    stats.configuredQuality === 'auto'
      ? `Auto · ${QUALITY_LABELS[stats.effectiveQuality] ?? stats.effectiveQuality}`
      : QUALITY_LABELS[stats.effectiveQuality] ?? stats.effectiveQuality;

  return (
    <aside
      aria-label="Performance monitor"
      className="pointer-events-none fixed left-2.5 top-2.5 z-[60] select-none rounded-lg border border-white/14 bg-[#080C15]/88 px-2.5 py-2 font-mono text-[10px] leading-tight text-slate-200 shadow-lg sm:left-3.5 sm:top-3.5"
    >
      <div className="mb-1 flex items-center justify-between gap-4 border-b border-white/10 pb-1">
        <span className="font-semibold tracking-[0.14em] text-[#38BDF8] uppercase">
          Perf Monitor
        </span>
        <span className="text-[9px] text-slate-400">{qualityText}</span>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">FPS</span>
          <span className={`font-bold ${fpsColor}`}>{stats.currentFps}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">AVG</span>
          <span className="text-slate-100">{stats.avgFps}</span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">FRAME</span>
          <span className="text-slate-100">{stats.frameTimeMs} ms</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">CALLS</span>
          <span className="text-slate-100">{stats.drawCalls}</span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">RES</span>
          <span className="text-slate-100">
            {stats.resolutionWidth}×{stats.resolutionHeight}@{stats.dpr}x
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">OBJS</span>
          <span className="text-slate-100">{stats.activeObjectCount}</span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">TRAFFIC</span>
          <span className="text-slate-100">{stats.activeTrafficCount}</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-slate-400">MEM</span>
          <span className="text-slate-100">
            {stats.approxMemoryMb !== null ? `${stats.approxMemoryMb} MB` : `${Math.round(stats.triangles / 1000)}k tri`}
          </span>
        </div>
      </div>
    </aside>
  );
});
