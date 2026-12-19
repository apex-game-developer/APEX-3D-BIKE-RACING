import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Camera,
  Pause,
  Play,
  RotateCcw,
  Flag,
  Gamepad2,
  AlertTriangle,
  Flame,
  Trophy,
  CheckCircle2,
  XCircle,
  Gift,
  Target,
  Siren,
  ShieldAlert,
  Lightbulb,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  Eye,
  Medal,
  Zap,
  ArrowUp,
  ArrowDown,
  ArrowDownToLine,
  Crosshair,
  Plane,
} from 'lucide-react';
import type { TouchAction } from '../controls/InputController';
import { getEnvironmentInfo } from '../data/careerDatabase';
import {
  DIFFICULTY_LABELS,
  formatMissionValue,
  getRacingMissionById,
} from '../data/missionsDatabase';
import {
  getEffectivePerformance,
  getMotorcycleById,
} from '../data/motorcycleDatabase';
import { POLICE_DIFFICULTY_CONFIGS } from '../data/policeChaseDatabase';
import {
  ALL_ACHIEVEMENTS,
  resolveTrackedHudMission,
} from '../missions/MissionProgressEngine';
import { useResponsiveHudLayout } from '../hooks/useResponsiveHudLayout';
import {
  isDismountModeAllowed,
  type BikeUpgradeLevels,
  type CameraMode,
  type GameMode,
  type GameSettings,
  type LiveMissionNotification,
  type MotorcycleSpec,
  type ProgressionSaveData,
  type RiderActionState,
  type RunSummary,
  type TelemetrySnapshot,
} from '../types/game';

interface GameplayHUDProps {
  mode: GameMode;
  bikeSpec: MotorcycleSpec;
  bikeUpgrades?: BikeUpgradeLevels;
  telemetry: TelemetrySnapshot;
  saveData: ProgressionSaveData;
  settings: GameSettings;
  cameraMode: CameraMode;
  runSummary: RunSummary | null;
  liveNotification: LiveMissionNotification | null;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleHudVisible?: () => void;
  onOpenSettings: () => void;
  onCycleCamera: () => void;
  onToggleHeadlights: () => void;
  onToggleBeamMode: () => void;
  onToggleIndicatorLeft: () => void;
  onToggleIndicatorRight: () => void;
  onToggleHazard: () => void;
  onToggleTouchControls: () => void;
  onTouchAction: (action: TouchAction, active: boolean) => void;
  onToggleFlight?: () => void;
  onStabiliseFlight?: () => void;
  onLandFlight?: () => void;
  onGetOffBike?: () => void;
  onGetOnBike?: () => void;
  onRestartRun: () => void;
  onFinishAndSave: () => void;
  onReturnToMenu: () => void;
  onOpenPoliceChase: () => void;
  onOpenCareer: () => void;
  onOpenMissions: () => void;
  onOpenShowroom: () => void;
  onClaimMissionReward: (missionId: string) => void;
  onClaimDailyReward: (challengeId: string) => void;
}

const RIDER_ACTION_LABELS: Record<RiderActionState, string> = {
  RIDING: 'RIDING',
  STOPPING: 'SETTLING BIKE...',
  PARKING: 'PARKING...',
  SIDE_STAND_DEPLOYING: 'DEPLOYING STAND...',
  DISMOUNTING: 'DISMOUNTING...',
  STANDING: 'STANDING BESIDE BIKE',
  APPROACHING_BIKE: 'APPROACHING BIKE...',
  MOUNTING: 'MOUNTING BIKE...',
  SIDE_STAND_RETRACTING: 'RETRACTING STAND...',
  ENGINE_STARTING: 'STARTING ENGINE...',
};

const EMPTY_PRESSED: Record<TouchAction, boolean> = {
  left: false,
  right: false,
  throttle: false,
  brake: false,
  nitrous: false,
  wheelie: false,
  horn: false,
  ascend: false,
  descend: false,
};

/** Custom crisp motorcycle wheelie stunt icon */
const WheelieStuntIcon: React.FC<{
  className?: string;
  style?: React.CSSProperties;
}> = ({ className, style }) => (
  <svg
    viewBox="0 0 32 32"
    fill="none"
    className={className}
    style={style}
    aria-hidden="true"
  >
    {/* Rear wheel grounded */}
    <circle cx="9" cy="23.5" r="4.5" stroke="currentColor" strokeWidth="2.2" />
    {/* Front wheel lifted high */}
    <circle cx="24" cy="11.5" r="3.8" stroke="currentColor" strokeWidth="2.2" />
    {/* Tilted sportbike silhouette */}
    <path
      d="M9 23.5L15 16.5L21 15L24 11.5M15 16.5L11.5 14L17 11.5L20 14.5"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Lift arc cue */}
    <path
      d="M25.5 19.5C27 17.6 27.6 15.6 27.6 13.8"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeDasharray="2 2"
    />
  </svg>
);

/** Custom recognizable air-horn / motorcycle horn icon */
const MotorcycleHornIcon: React.FC<{
  className?: string;
  style?: React.CSSProperties;
}> = ({ className, style }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    className={className}
    style={style}
    aria-hidden="true"
  >
    <path
      d="M4.5 16.5V12.5C4.5 11.7 5.2 11 6 11H10.5L17.5 6.8V21.2L10.5 17H6C5.2 17 4.5 16.8 4.5 16.5Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    />
    <path
      d="M20.5 10.5C21.8 11.8 22.3 13 22.3 14C22.3 15 21.8 16.2 20.5 17.5"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M23.2 8.2C25 10 25.8 11.9 25.8 14C25.8 16.1 25 18 23.2 19.8"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

/** Custom motorcycle headlight beam icon (Low vs High beam rays) */
const HeadlightBeamIcon: React.FC<{
  highBeam: boolean;
  active: boolean;
  className?: string;
  style?: React.CSSProperties;
}> = ({ highBeam, active, className, style }) => (
  <svg
    viewBox="0 0 28 28"
    fill="none"
    className={className}
    style={style}
    aria-hidden="true"
  >
    <path
      d="M15 7.5C19.5 7.5 23 10.4 23 14C23 17.6 19.5 20.5 15 20.5C13.8 20.5 13 19.6 13 18.4V9.6C13 8.4 13.8 7.5 15 7.5Z"
      stroke="currentColor"
      strokeWidth="2"
      fill={active ? 'currentColor' : 'none'}
      fillOpacity={active ? 0.22 : 0}
    />
    {highBeam ? (
      <>
        <line x1="4" y1="9.5" x2="10" y2="9.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <line x1="3" y1="14" x2="10" y2="14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <line x1="4" y1="18.5" x2="10" y2="18.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </>
    ) : (
      <>
        <line x1="4.5" y1="10.8" x2="10" y2="9.2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <line x1="4" y1="15.2" x2="10" y2="13.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <line x1="4.5" y1="19.6" x2="10" y2="18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </>
    )}
  </svg>
);

function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const GameplayHUD: React.FC<GameplayHUDProps> = React.memo(({
  mode,
  bikeSpec,
  bikeUpgrades,
  telemetry,
  saveData,
  settings,
  cameraMode,
  runSummary,
  liveNotification,
  onTogglePause,
  onToggleMute,
  onToggleHudVisible,
  onOpenSettings,
  onCycleCamera,
  onToggleHeadlights,
  onToggleBeamMode,
  onToggleIndicatorLeft,
  onToggleIndicatorRight,
  onToggleHazard,
  onToggleTouchControls,
  onTouchAction,
  onToggleFlight,
  onStabiliseFlight,
  onLandFlight,
  onGetOffBike,
  onGetOnBike,
  onRestartRun,
  onFinishAndSave,
  onReturnToMenu,
  onOpenPoliceChase,
  onOpenCareer,
  onOpenMissions,
  onOpenShowroom,
  onClaimMissionReward,
  onClaimDailyReward,
}) => {
  const unitFactor = settings.units === 'mph' ? 0.621371 : 1;
  const unitLabel = settings.units === 'mph' ? 'MPH' : 'KM/H';
  const speedDisplay = Math.round(telemetry.speedKmh * unitFactor);
  const perf = getEffectivePerformance(bikeSpec, bikeUpgrades);
  const ratedTopSpeed = Math.round(perf.topSpeedKmh * unitFactor);
  const flightPhaseLabel =
    telemetry.flightPhase === 'taking-off'
      ? 'TAKEOFF'
      : telemetry.flightPhase === 'flying'
        ? 'AIRBORNE'
        : telemetry.flightPhase === 'stabilizing'
          ? 'STABILISING'
          : telemetry.flightPhase === 'landing'
            ? 'LANDING'
            : 'GROUND';
  const rpmRatio = Math.min(
    1,
    telemetry.rpm / Math.max(1000, telemetry.redlineRpm),
  );
  const rpmSegments = 18;
  const litSegments = Math.round(rpmRatio * rpmSegments);
  const envInfo = getEnvironmentInfo(telemetry.environmentId);

  const modeTitle =
    mode === 'police-chase'
      ? 'Police Chase'
      : mode === 'career'
        ? 'Career Mission'
        : mode === 'championship'
          ? 'Championship'
          : mode === 'quick-race'
            ? 'Quick Race'
            : mode === 'endless-highway'
              ? 'Endless Highway'
              : mode === 'time-trial'
                ? 'Time Trial'
                : mode === 'traffic-challenge'
                  ? 'Traffic Challenge'
                  : mode === 'wheelie-challenge'
                    ? 'Wheelie Challenge'
                    : mode === 'highway-rush'
                      ? 'Highway Rush'
                      : 'Free Ride';

  const cameraLabel =
    cameraMode === 'chase'
      ? 'Chase Cam'
      : cameraMode === 'low-chase'
        ? 'Low Chase'
        : cameraMode === 'front'
          ? 'Front Cam'
          : cameraMode === 'side'
            ? 'Side Cam'
            : 'Cockpit FP';

  // High-speed radial motion vignette intensity (>185 km/h or NOS active)
  const motionBlurOpacity = Math.min(
    0.55,
    Math.max(0, (telemetry.speedKmh - 185) / 210) +
      (telemetry.nitrousActive ? 0.16 : 0),
  );

  // Multi-pointer safe tracking: prevents stuck inputs and guarantees simultaneous
  // Left/Right + Wheelie + Gas/Brake + NOS + Horn never interfere with one another.
  const activePointersRef = useRef<Map<number, TouchAction>>(new Map());
  const [pressedMap, setPressedMap] =
    useState<Record<TouchAction, boolean>>(EMPTY_PRESSED);

  const releaseAllPointers = useCallback(() => {
    const map = activePointersRef.current;
    if (map.size === 0) return;
    const actionsToRelease = new Set<TouchAction>(map.values());
    map.clear();
    actionsToRelease.forEach((act) => onTouchAction(act, false));
    setPressedMap(EMPTY_PRESSED);
  }, [onTouchAction]);

  const releasePointer = useCallback(
    (pointerId: number, fallbackAction: TouchAction) => {
      const map = activePointersRef.current;
      const action = map.get(pointerId) ?? fallbackAction;
      map.delete(pointerId);

      // Keep action pressed if another finger is still holding the same control
      let stillHeld = false;
      map.forEach((act) => {
        if (act === action) stillHeld = true;
      });
      if (!stillHeld) {
        onTouchAction(action, false);
        setPressedMap((prev) =>
          prev[action] ? { ...prev, [action]: false } : prev,
        );
      }
    },
    [onTouchAction],
  );

  const isRiderActionLocked = telemetry.riderActionState !== 'RIDING';

  useEffect(() => {
    if (telemetry.isPaused || runSummary || isRiderActionLocked) {
      releaseAllPointers();
    }
  }, [telemetry.isPaused, runSummary, isRiderActionLocked, releaseAllPointers]);

  useEffect(() => {
    const handleGlobalReset = () => releaseAllPointers();
    const handleVisibility = () => {
      if (document.hidden) releaseAllPointers();
    };
    window.addEventListener('blur', handleGlobalReset);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('blur', handleGlobalReset);
      document.removeEventListener('visibilitychange', handleVisibility);
      releaseAllPointers();
    };
  }, [releaseAllPointers]);

  const bindTouch = (action: TouchAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }
      activePointersRef.current.set(e.pointerId, action);
      onTouchAction(action, true);
      setPressedMap((prev) =>
        prev[action] ? prev : { ...prev, [action]: true },
      );
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      releasePointer(e.pointerId, action);
    },
    onPointerCancel: (e: React.PointerEvent) => {
      releasePointer(e.pointerId, action);
    },
    onLostPointerCapture: (e: React.PointerEvent) => {
      releasePointer(e.pointerId, action);
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const mission = telemetry.activeMission;
  const policeChase = telemetry.policeChase;
  const hasActiveMissionOrChase = Boolean(mission || policeChase);
  const trackedHudMission = useMemo(
    () => (hasActiveMissionOrChase ? null : resolveTrackedHudMission(saveData)),
    [hasActiveMissionOrChase, saveData],
  );
  const claimedMissionSet = useMemo(
    () => new Set(saveData.claimedRacingMissionIds),
    [saveData.claimedRacingMissionIds],
  );

  const policeStatusLabel = policeChase
    ? policeChase.status === 'busted-warning'
      ? 'BUSTED RISK'
      : policeChase.status === 'closing'
        ? 'CLOSING IN'
        : policeChase.status === 'evading'
          ? 'EVADING'
          : policeChase.status === 'escaped'
            ? 'ESCAPED'
            : policeChase.status === 'busted'
              ? 'BUSTED'
              : 'IN PURSUIT'
    : '';

  const policeStrobePhase =
    Math.floor(telemetry.sessionTimeSec * 4.5) % 2 === 0;

  const isTouchHud = settings.showTouchControls;
  const layout = useResponsiveHudLayout();
  const isTightLandscape = layout.tier === 'xs' || layout.tier === 'sm';
  const isCompactSightlineHud =
    isTouchHud || layout.height <= 500 || layout.width < 1024;
  const compactRpmSegments = 12;
  const compactLitSegments = Math.round(rpmRatio * compactRpmSegments);

  const hudPaddingStyle: React.CSSProperties | undefined = isTouchHud
    ? {
        paddingTop: `max(${layout.padTop}px, env(safe-area-inset-top))`,
        paddingRight: `max(${layout.padRight}px, env(safe-area-inset-right))`,
        paddingBottom: `max(${layout.padBottom}px, env(safe-area-inset-bottom))`,
        paddingLeft: `max(${layout.padLeft}px, env(safe-area-inset-left))`,
      }
    : undefined;

  const hudHidden = settings.hudVisible === false && !telemetry.isPaused && !runSummary;

  if (hudHidden) {
    return (
      <div
        data-hud-mode="hidden"
        className="pointer-events-none fixed inset-x-0 top-0 z-20 flex h-[100dvh] min-h-0 w-full items-start justify-end hud-safe-inset"
      >
        <div className="pointer-events-auto flex items-center gap-1.5">
          {onToggleHudVisible && (
            <button
              type="button"
              onClick={onToggleHudVisible}
              aria-label="Show HUD"
              className="hud-glass-panel flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-white transition-colors hover:border-[#38BDF8]"
            >
              <Eye className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Show HUD</span>
            </button>
          )}
          <button
            type="button"
            onClick={onTogglePause}
            aria-label="Pause game"
            className="hud-glass-panel flex h-9 w-9 items-center justify-center rounded-lg text-white transition-colors hover:border-[#38BDF8]"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      data-hud-mode={isTouchHud ? 'touch' : 'desktop'}
      data-hud-tier={layout.tier}
      style={hudPaddingStyle}
      className={`pointer-events-none fixed inset-x-0 top-0 z-20 flex h-[100dvh] min-h-0 w-full flex-col justify-between overflow-hidden ${
        isTouchHud
          ? ''
          : 'hud-safe-inset pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:pb-[max(1rem,env(safe-area-inset-bottom))] md:p-5'
      }`}
    >
      {/* Subtle High-Speed Peripheral Vignette / Speed Tunnel Cue (Zero backdrop-filter) */}
      {motionBlurOpacity > 0.02 && !telemetry.isPaused && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-150"
          style={{
            opacity: motionBlurOpacity,
            background: telemetry.nitrousActive
              ? 'radial-gradient(circle at center, rgba(0,0,0,0) 56%, rgba(56,189,248,0.22) 86%, rgba(2,6,23,0.72) 100%)'
              : 'radial-gradient(circle at center, rgba(0,0,0,0) 60%, rgba(15,23,42,0.45) 88%, rgba(2,6,23,0.75) 100%)',
          }}
        />
      )}

      {/* Subtle Far-Edge Police Red/Blue Emergency Light Reflection (Zero center obstruction) */}
      {policeChase && policeChase.strobeIntensity > 0.14 && !telemetry.isPaused && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-0 transition-opacity duration-100"
          style={{
            opacity: Math.min(0.42, policeChase.strobeIntensity * 0.42),
            background: policeStrobePhase
              ? 'radial-gradient(circle at 0% 14%, rgba(239,68,68,0.34) 0%, rgba(0,0,0,0) 36%), radial-gradient(circle at 100% 14%, rgba(37,99,235,0.16) 0%, rgba(0,0,0,0) 30%)'
              : 'radial-gradient(circle at 0% 14%, rgba(239,68,68,0.16) 0%, rgba(0,0,0,0) 30%), radial-gradient(circle at 100% 14%, rgba(37,99,235,0.38) 0%, rgba(0,0,0,0) 36%)',
          }}
        />
      )}

      {/* TOP BAR — Adaptive Race Info (Left), Contextual Mission/Objective (Center), Quick Settings (Right) */}
      <div
        data-hud-zone="top-bar"
        className="relative z-10 flex w-full min-w-0 shrink-0 items-start justify-between"
        style={{ gap: isTouchHud ? layout.topGap : 12 }}
      >
        {/* TOP LEFT: Compact Horizontal Game Information Panel + Out-of-Flow Non-Blocking Side Toast Stack */}
        <div className="relative flex min-w-0 shrink flex-col items-start">
          <div
            data-hud-zone="top-info"
            style={isTouchHud ? { maxWidth: layout.topInfoMaxW } : undefined}
            className={`hud-glass-panel min-w-0 shrink overflow-hidden ${
              isTouchHud && isTightLandscape
                ? 'rounded-lg px-2 py-1'
                : 'rounded-xl px-2.5 py-1.5 sm:px-3.5 sm:py-2'
            }`}
          >
            <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-slate-300 whitespace-nowrap overflow-hidden">
              <span className="font-semibold text-white truncate">{modeTitle}</span>
              {!isTouchHud && (
                <>
                  <span aria-hidden="true" className="hidden md:inline text-slate-600">
                    ·
                  </span>
                  <span className="hidden md:inline truncate max-w-[150px] text-slate-300">
                    {bikeSpec.model}
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden lg:inline text-slate-600"
                  >
                    ·
                  </span>
                  <span className="hidden lg:inline text-slate-400">
                    {envInfo.name}
                  </span>
                </>
              )}
              {isTouchHud && !isTightLandscape && (
                <>
                  <span aria-hidden="true" className="text-slate-600 shrink-0">
                    ·
                  </span>
                  <span className="truncate text-slate-400">
                    {bikeSpec.model}
                  </span>
                </>
              )}
              {telemetry.nearMissCombo > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-600 shrink-0">
                    ·
                  </span>
                  <span className="font-mono-tabular font-bold text-[#FBBF24] shrink-0">
                    ×{telemetry.nearMissCombo}
                  </span>
                </>
              )}
            </div>

            <div
              className={`mt-0.5 flex items-center font-mono-tabular whitespace-nowrap ${
                isTouchHud && isTightLandscape ? 'gap-2' : 'gap-2.5 sm:gap-3.5'
              }`}
            >
              <div className="flex items-baseline gap-1">
                <span className="text-[8px] sm:text-[9px] font-medium tracking-wider text-slate-400">
                  SCR
                </span>
                <span className="text-xs sm:text-sm font-bold text-white">
                  {telemetry.score.toLocaleString()}
                </span>
              </div>
              <span aria-hidden="true" className="h-3 w-px bg-white/12 shrink-0" />
              <div className="flex items-baseline gap-1">
                <span className="text-[8px] sm:text-[9px] font-medium tracking-wider text-slate-400">
                  KM
                </span>
                <span className="text-xs sm:text-sm font-semibold text-slate-100">
                  {telemetry.distanceKm.toFixed(2)}
                </span>
              </div>
              <span aria-hidden="true" className="h-3 w-px bg-white/12 shrink-0" />
              <div className="flex items-baseline gap-1">
                <span className="text-[8px] sm:text-[9px] font-medium tracking-wider text-slate-400">
                  {telemetry.timeRemainingSec !== null ? 'LEFT' : 'TIME'}
                </span>
                <span
                  className={`text-xs sm:text-sm font-semibold ${
                    telemetry.timeRemainingSec !== null &&
                    telemetry.timeRemainingSec < 15
                      ? 'text-[#EF4444]'
                      : 'text-slate-100'
                  }`}
                >
                  {formatClock(
                    telemetry.timeRemainingSec ?? telemetry.sessionTimeSec,
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Non-Blocking Left-Edge Mission, Achievement & Callout Stack (Out of Flex Flow — Never Pushes Bottom Controls) */}
          <div
            data-hud-zone="top-left-toasts"
            className="pointer-events-none absolute left-0 top-full z-20 mt-1 flex w-max max-w-[260px] sm:max-w-sm flex-col items-start gap-1"
          >
            {isCompactSightlineHud && !policeChase && (
              <>
                {mission ? (
                  <div className="w-[236px] sm:w-[272px] max-w-full rounded-md border border-[#F59E0B]/40 bg-[#090C13]/90 px-2 py-1">
                    <div className="flex items-center justify-between gap-2 text-[9px] sm:text-[10px]">
                      <span className="min-w-0 font-semibold text-[#FBBF24] truncate">
                        {mission.title}
                      </span>
                      <span className="font-mono-tabular text-white shrink-0 whitespace-nowrap">
                        {mission.unit === 'km'
                          ? mission.currentValue.toFixed(2)
                          : mission.currentValue}
                        /{mission.targetValue} {mission.unit}
                      </span>
                    </div>
                    <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                      <div
                        className="h-full bg-[#F59E0B] transition-all duration-150"
                        style={{
                          width: `${Math.round(mission.progressRatio * 100)}%`,
                        }}
                      />
                    </div>
                    {mission.maxCollisions !== null && (
                      <p className="mt-0.5 text-[8px] text-slate-400 font-mono-tabular leading-none">
                        Hits: {mission.collisions}/{mission.maxCollisions} max
                      </p>
                    )}
                  </div>
                ) : telemetry.modeObjectiveText ? (
                  <div className="w-[236px] sm:w-[272px] max-w-full rounded-md border border-[#38BDF8]/45 bg-[#090C13]/90 px-2 py-1">
                    <div className="flex items-center justify-between gap-2 text-[9px] sm:text-[10px]">
                      <span className="flex min-w-0 items-center gap-1 font-semibold text-[#7DD3FC]">
                        <Zap className="h-2.5 w-2.5 shrink-0 text-[#F59E0B]" />
                        <span className="truncate">{modeTitle}</span>
                      </span>
                      {telemetry.modeProgressRatio !== null && (
                        <span className="font-mono-tabular text-white shrink-0 whitespace-nowrap">
                          {Math.round(telemetry.modeProgressRatio * 100)}%
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono-tabular text-[9px] font-medium text-white truncate">
                      {telemetry.modeObjectiveText}
                    </p>
                    {telemetry.modeProgressRatio !== null && (
                      <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-[#38BDF8] transition-[width] duration-150"
                          style={{
                            width: `${Math.round(telemetry.modeProgressRatio * 100)}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                ) : trackedHudMission ? (
                  <div
                    className={`w-[236px] sm:w-[272px] max-w-full rounded-md border bg-[#090C13]/90 px-2 py-1 ${
                      trackedHudMission.completed
                        ? 'border-[#10B981]/50'
                        : 'border-white/14'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[9px] sm:text-[10px]">
                      <span className="flex min-w-0 items-center gap-1 font-semibold text-white">
                        <Target
                          className={`h-2.5 w-2.5 shrink-0 ${
                            trackedHudMission.completed
                              ? 'text-[#10B981]'
                              : 'text-[#F59E0B]'
                          }`}
                        />
                        <span className="truncate">
                          {trackedHudMission.mission.title}
                        </span>
                      </span>
                      <span className="font-mono-tabular text-[#F59E0B] font-semibold shrink-0 whitespace-nowrap">
                        +
                        {(
                          trackedHudMission.mission.rewardCredits +
                          trackedHudMission.mission.difficultyBonusCredits
                        ).toLocaleString()}{' '}
                        CR
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                        <div
                          className={`h-full transition-[width] duration-150 ${
                            trackedHudMission.completed
                              ? 'bg-[#10B981]'
                              : 'bg-[#F59E0B]'
                          }`}
                          style={{
                            width: `${Math.round(trackedHudMission.progressRatio * 100)}%`,
                          }}
                        />
                      </div>
                      <span
                        className={`text-[8.5px] sm:text-[9px] font-mono-tabular shrink-0 whitespace-nowrap leading-none ${
                          trackedHudMission.completed
                            ? 'text-[#34D399]'
                            : 'text-slate-300'
                        }`}
                      >
                        {trackedHudMission.completed
                          ? 'Done'
                          : `${formatMissionValue(trackedHudMission.currentValue, trackedHudMission.mission.unit)}/${trackedHudMission.mission.targetValue}${trackedHudMission.mission.unit}`}
                      </span>
                    </div>
                  </div>
                ) : null}
              </>
            )}

            {/* Live Mission / Daily / Achievement Completion Toast (Compact & Zero Reward Truncation) */}
            <AnimatePresence>
              {liveNotification && !telemetry.isPaused && (
                <motion.div
                  key={liveNotification.id}
                  initial={{ opacity: 0, x: -12, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -10, scale: 0.96 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="flex max-w-full items-center gap-1.5 sm:gap-2 rounded-md border border-[#10B981]/55 bg-[#0A1A15]/95 px-2 py-1 sm:px-2.5 sm:py-1.5 shadow-lg"
                >
                  <CheckCircle2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 shrink-0 text-[#34D399]" />
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[10px] sm:text-[11px] font-semibold text-white leading-tight truncate">
                      {liveNotification.title}
                    </p>
                    <div className="mt-0.5 flex items-center justify-between gap-2 text-[9px] sm:text-[10px] font-mono-tabular leading-tight">
                      <span className="min-w-0 truncate text-[#A7F3D0]">
                        {liveNotification.subtitle}
                      </span>
                      <span className="shrink-0 whitespace-nowrap font-semibold text-[#FBBF24]">
                        {liveNotification.rewardText}
                      </span>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Compact Mobile Wheelie & Near-Miss Callout Chips (Out of Center Road Sightline) */}
            {isCompactSightlineHud &&
              (telemetry.isWheelie || telemetry.nearMissCombo > 0) && (
                <div className="flex flex-wrap items-center gap-1">
                  {telemetry.isWheelie && (
                    <div className="rounded border border-[#E11D48]/60 bg-[#220A12]/90 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-semibold leading-none text-[#FDA4AF] font-mono-tabular whitespace-nowrap">
                      Wheelie {Math.round(telemetry.wheelieAngleDeg)}°
                    </div>
                  )}
                  {telemetry.nearMissCombo > 0 && (
                    <div className="rounded border border-[#F59E0B]/45 bg-[#1B1408]/90 px-1.5 py-0.5 text-[9px] sm:text-[10px] font-semibold leading-none text-[#FBBF24] font-mono-tabular whitespace-nowrap">
                      Near Miss ×{telemetry.nearMissCombo}
                    </div>
                  )}
                </div>
              )}
          </div>
        </div>

        {/* Center Objective Tracker & Urgent Top-Edge Warnings (Clear Sightline on Mobile) */}
        <div
          data-hud-zone="top-center"
          style={
            isTouchHud && layout.showTopCenterSeparate
              ? { maxWidth: layout.topCenterMaxW, width: layout.topCenterMaxW }
              : undefined
          }
          className="pointer-events-none flex min-w-0 shrink flex-col items-center gap-1"
        >
          {policeChase ? (
            <div
              className={`w-full rounded-lg border border-[#3B82F6]/45 bg-[#090C13]/90 ${
                isCompactSightlineHud
                  ? 'max-w-[205px] px-2 py-1'
                  : 'max-w-[270px] px-2.5 py-1.5'
              }`}
            >
              <div
                className={`flex items-center justify-between gap-1.5 font-mono-tabular ${
                  isCompactSightlineHud ? 'text-[9px]' : 'text-[10px]'
                }`}
              >
                <span className="flex items-center gap-1 font-semibold text-white">
                  <Siren className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#EF4444]" />
                  <span>WANTED L{policeChase.wantedLevel}</span>
                </span>
                <span
                  className={`font-semibold truncate ${
                    policeChase.status === 'busted-warning' ||
                    policeChase.status === 'closing'
                      ? 'text-[#FCA5A5]'
                      : policeChase.status === 'evading'
                        ? 'text-[#34D399]'
                        : 'text-[#93C5FD]'
                  }`}
                >
                  {policeStatusLabel}
                </span>
                {!isCompactSightlineHud && (
                  <span className="text-slate-300 shrink-0">
                    {policeChase.pursuingCount}{' '}
                    {policeChase.pursuingCount === 1 ? 'Unit' : 'Units'}
                  </span>
                )}
              </div>

              {/* 5-Level Wanted Meter */}
              <div
                className={`grid grid-cols-5 gap-1 ${
                  isCompactSightlineHud ? 'mt-1' : 'mt-1.5'
                }`}
              >
                {[1, 2, 3, 4, 5].map((lvl) => {
                  const active = lvl <= policeChase.wantedLevel;
                  const unlockedByDiff = lvl <= policeChase.maxWantedLevel;
                  return (
                    <div
                      key={lvl}
                      className={`${
                        isCompactSightlineHud ? 'h-1' : 'h-1.5'
                      } rounded-[1px] ${
                        active
                          ? lvl % 2 === 1
                            ? 'bg-[#EF4444]'
                            : 'bg-[#3B82F6]'
                          : unlockedByDiff
                            ? 'bg-white/15'
                            : 'bg-white/5'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Escape Progress Bar & Remaining Distance */}
              <div
                className={`flex items-center justify-between font-mono-tabular ${
                  isCompactSightlineHud ? 'mt-1 text-[8px]' : 'mt-2 text-[10px]'
                }`}
              >
                <span className="text-slate-400">ESCAPE</span>
                <span className="font-semibold text-white">
                  {policeChase.remainingDistanceKm.toFixed(2)} km left
                </span>
              </div>
              <div
                className={`mt-0.5 w-full overflow-hidden rounded-full bg-white/10 ${
                  isCompactSightlineHud ? 'h-1' : 'h-1.5'
                }`}
              >
                <div
                  className="h-full bg-[#3B82F6] transition-[width] duration-150"
                  style={{
                    width: `${Math.round(policeChase.escapeProgressRatio * 100)}%`,
                  }}
                />
              </div>

              {/* Optional Secondary Objective Indicators (Desktop) */}
              {!isCompactSightlineHud &&
                (policeChase.speedTargetKmh !== null ||
                  policeChase.targetDurationSec > 0 ||
                  policeChase.maxCollisions !== null) && (
                  <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tabular text-slate-300">
                    {policeChase.speedTargetKmh !== null && (
                      <span
                        className={
                          policeChase.speedTargetMet
                            ? 'text-[#34D399]'
                            : 'text-[#FBBF24]'
                        }
                      >
                        {policeChase.speedTargetMet ? '✓ ' : ''}
                        {Math.round(policeChase.speedTargetKmh * unitFactor)}{' '}
                        {unitLabel}
                      </span>
                    )}
                    {policeChase.targetDurationSec > 0 && (
                      <span
                        className={
                          policeChase.survivalElapsedSec >=
                          policeChase.targetDurationSec
                            ? 'text-[#34D399]'
                            : 'text-slate-300'
                        }
                      >
                        {Math.min(
                          Math.floor(policeChase.survivalElapsedSec),
                          policeChase.targetDurationSec,
                        )}
                        /{policeChase.targetDurationSec}s
                      </span>
                    )}
                    {policeChase.maxCollisions !== null && (
                      <span
                        className={
                          policeChase.collisions >= policeChase.maxCollisions
                            ? 'text-[#FCA5A5]'
                            : 'text-slate-300'
                        }
                      >
                        Hits {policeChase.collisions}/{policeChase.maxCollisions}
                      </span>
                    )}
                  </div>
                )}

              {/* Busted Risk Warning Bar */}
              {policeChase.bustedProgress > 0.02 && (
                <div
                  className={`border-t border-white/10 ${
                    isCompactSightlineHud ? 'mt-1 pt-1' : 'mt-2 pt-1.5'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between font-semibold text-[#FCA5A5] ${
                      isCompactSightlineHud ? 'text-[8px]' : 'text-[10px]'
                    }`}
                  >
                    <span className="flex items-center gap-1">
                      <ShieldAlert className="h-2.5 w-2.5 sm:h-3 sm:w-3 text-[#EF4444]" />
                      BUSTED RISK
                    </span>
                    <span className="font-mono-tabular">
                      {Math.round(policeChase.bustedProgress * 100)}%
                    </span>
                  </div>
                  <div className="mt-0.5 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-[#EF4444]"
                      style={{
                        width: `${Math.round(policeChase.bustedProgress * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          ) : !isCompactSightlineHud ? (
            mission ? (
              <div className="w-full max-w-[256px] rounded-lg border border-[#F59E0B]/40 bg-[#090C13]/90 px-2.5 py-1.5">
                <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px]">
                  <span className="font-semibold text-[#FBBF24] truncate">
                    {mission.title}
                  </span>
                  <span className="font-mono-tabular text-white shrink-0">
                    {mission.unit === 'km'
                      ? mission.currentValue.toFixed(2)
                      : mission.currentValue}
                    /{mission.targetValue} {mission.unit}
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full bg-[#F59E0B] transition-all duration-150"
                    style={{ width: `${Math.round(mission.progressRatio * 100)}%` }}
                  />
                </div>
                {mission.maxCollisions !== null && (
                  <p className="mt-0.5 text-[9px] text-slate-400 font-mono-tabular">
                    Hits: {mission.collisions}/{mission.maxCollisions} max
                  </p>
                )}
              </div>
            ) : telemetry.modeObjectiveText ? (
              <div className="w-full max-w-[264px] rounded-lg border border-[#38BDF8]/45 bg-[#090C13]/90 px-2.5 py-1.5">
                <div className="flex items-center justify-between gap-1.5 text-[10px] sm:text-[11px]">
                  <span className="flex items-center gap-1 font-semibold text-[#7DD3FC] truncate">
                    <Zap className="h-3 w-3 shrink-0 text-[#F59E0B]" />
                    <span className="truncate">{modeTitle}</span>
                  </span>
                  {telemetry.modeProgressRatio !== null && (
                    <span className="font-mono-tabular text-white shrink-0">
                      {Math.round(telemetry.modeProgressRatio * 100)}%
                    </span>
                  )}
                </div>
                <p className="mt-0.5 font-mono-tabular text-[10px] font-medium text-white truncate">
                  {telemetry.modeObjectiveText}
                </p>
                {telemetry.modeProgressRatio !== null && (
                  <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full bg-[#38BDF8] transition-[width] duration-150"
                      style={{
                        width: `${Math.round(telemetry.modeProgressRatio * 100)}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            ) : trackedHudMission ? (
              <div
                className={`w-full max-w-[256px] rounded-lg border bg-[#090C13]/88 px-2.5 py-1.5 ${
                  trackedHudMission.completed
                    ? 'border-[#10B981]/50'
                    : 'border-white/14'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 text-[10px]">
                  <span className="flex items-center gap-1 font-semibold text-white truncate">
                    <Target
                      className={`h-3 w-3 shrink-0 ${
                        trackedHudMission.completed
                          ? 'text-[#10B981]'
                          : 'text-[#F59E0B]'
                      }`}
                    />
                    <span className="truncate">
                      {trackedHudMission.mission.title}
                    </span>
                  </span>
                  <span className="text-[9px] text-slate-400 shrink-0">
                    {DIFFICULTY_LABELS[trackedHudMission.mission.difficulty]}
                  </span>
                </div>
                <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      trackedHudMission.completed
                        ? 'bg-[#10B981]'
                        : 'bg-[#F59E0B]'
                    }`}
                    style={{
                      width: `${Math.round(trackedHudMission.progressRatio * 100)}%`,
                    }}
                  />
                </div>
                <div className="mt-1 flex items-center justify-between gap-1.5 text-[9px] sm:text-[10px] font-mono-tabular">
                  <span
                    className={`truncate ${
                      trackedHudMission.completed
                        ? 'text-[#34D399]'
                        : 'text-slate-300'
                    }`}
                  >
                    {trackedHudMission.completed
                      ? 'Complete · Collect'
                      : `${formatMissionValue(trackedHudMission.currentValue, trackedHudMission.mission.unit)}/${trackedHudMission.mission.targetValue} ${trackedHudMission.mission.unit}`}
                  </span>
                  <span className="text-[#F59E0B] font-semibold shrink-0">
                    +
                    {(
                      trackedHudMission.mission.rewardCredits +
                      trackedHudMission.mission.difficultyBonusCredits
                    ).toLocaleString()}{' '}
                    CR
                  </span>
                </div>
              </div>
            ) : null
          ) : null}

          {policeChase?.warningBanner && !telemetry.isPaused && (
            <div className="flex items-center gap-1.5 rounded-md border border-[#3B82F6]/55 bg-[#0A1324]/92 px-2.5 py-0.5 text-[10px] sm:text-[11px] font-semibold text-[#BFDBFE]">
              <Siren className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#EF4444]" />
              <span className="truncate">{policeChase.warningBanner}</span>
            </div>
          )}

          {isCompactSightlineHud ? (
            telemetry.collisionWarning && (
              <div className="flex items-center gap-1.5 rounded-md border border-[#EF4444]/60 bg-[#1F0B10]/90 px-2 py-0.5 text-[10px] font-semibold text-[#FCA5A5]">
                <AlertTriangle className="h-3 w-3 text-[#EF4444]" />
                <span>Traffic Ahead</span>
              </div>
            )
          ) : (
            (telemetry.collisionWarning ||
              telemetry.isWheelie ||
              telemetry.nearMissCombo > 0) && (
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                {telemetry.collisionWarning && (
                  <div className="flex items-center gap-1.5 rounded-md border border-[#EF4444]/60 bg-[#1F0B10]/92 px-2.5 py-1 text-xs font-semibold text-[#FCA5A5]">
                    <AlertTriangle className="h-3.5 w-3.5 text-[#EF4444]" />
                    <span>Traffic Ahead</span>
                  </div>
                )}
                {telemetry.isWheelie && (
                  <div className="rounded-md border border-[#E11D48]/60 bg-[#220A12]/90 px-2.5 py-1 text-xs font-semibold text-[#FDA4AF] font-mono-tabular">
                    Wheelie {Math.round(telemetry.wheelieAngleDeg)}° · +Bonus
                  </div>
                )}
                {telemetry.nearMissCombo > 0 && (
                  <div className="rounded-md border border-[#F59E0B]/45 bg-[#1B1408]/90 px-2.5 py-1 text-xs font-semibold text-[#FBBF24] font-mono-tabular">
                    Near Miss ×{telemetry.nearMissCombo}
                  </div>
                )}
              </div>
            )
          )}
        </div>

        {/* TOP RIGHT: Quick Settings + Compact Mobile Speed/Gear/RPM Strip */}
        <div
          data-hud-zone="top-right"
          className="flex shrink-0 flex-col items-end"
          style={{ gap: isTouchHud ? 5 : 6 }}
        >
          <div
            className="pointer-events-auto flex items-center"
            style={{ gap: isTouchHud ? layout.topGap : 6 }}
          >
            {/* Desktop-only top-right Horn, Headlights & Turn Signals (in Touch Mode they live in grouped Right-Side panels) */}
            {!isTouchHud && (
              <>
                <button
                  type="button"
                  {...bindTouch('horn')}
                  title="Horn (Hold H)"
                  aria-label="Motorcycle Horn"
                  className={`flex h-9 sm:h-10 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap touch-control-pad ${
                    telemetry.hornActive || pressedMap.horn
                      ? 'border-[#F59E0B] bg-[#F59E0B]/25 text-[#FBBF24]'
                      : 'border-white/14 bg-[#080C15]/88 text-slate-200 hover:border-white/28 hover:text-white'
                  }`}
                >
                  <MotorcycleHornIcon className="h-4 w-4 text-[#FBBF24]" />
                  <span className="hidden md:inline">Horn</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleHeadlights}
                  title="Toggle Headlights (L)"
                  aria-label="Toggle Headlights"
                  className={`flex h-9 sm:h-10 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    telemetry.headlightsOn
                      ? telemetry.beamMode === 'high'
                        ? 'border-[#38BDF8]/70 bg-[#0A2033]/92 text-[#7DD3FC]'
                        : 'border-[#F59E0B]/65 bg-[#1B1509]/92 text-[#FBBF24]'
                      : 'border-white/14 bg-[#080C15]/88 text-slate-400 hover:text-white'
                  }`}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">
                    {telemetry.headlightsOn
                      ? telemetry.beamMode === 'high'
                        ? 'High'
                        : 'Low'
                      : 'Off'}
                  </span>
                </button>
                {telemetry.headlightsOn && (
                  <button
                    type="button"
                    onClick={onToggleBeamMode}
                    title="Switch Low / High Beam (B)"
                    aria-label="Switch Beam Mode"
                    className={`hidden sm:flex h-9 sm:h-10 items-center rounded-lg border px-2 text-[11px] font-mono-tabular font-semibold transition-colors whitespace-nowrap ${
                      telemetry.beamMode === 'high'
                        ? 'border-[#38BDF8]/70 bg-[#0A2033]/92 text-[#7DD3FC]'
                        : 'border-white/14 bg-[#080C15]/88 text-slate-200 hover:border-[#38BDF8]/50'
                    }`}
                  >
                    {telemetry.beamMode === 'high' ? 'HI' : 'LO'}
                  </button>
                )}

                {/* Desktop Turn Signals & Hazard Strip (Z / V / X) */}
                <div className="hidden sm:flex items-center overflow-hidden rounded-lg border border-white/14 bg-[#080C15]/88">
                  <button
                    type="button"
                    onClick={onToggleIndicatorLeft}
                    title="Left Indicator (Z)"
                    aria-label="Toggle Left Turn Indicator"
                    aria-pressed={
                      telemetry.indicatorMode === 'left' ||
                      telemetry.indicatorMode === 'hazard'
                    }
                    className={`flex h-9 w-8 sm:h-10 sm:w-9 items-center justify-center transition-colors ${
                      (telemetry.indicatorMode === 'left' ||
                        telemetry.indicatorMode === 'hazard') &&
                      telemetry.indicatorBlinkOn
                        ? 'bg-[#F59E0B]/35 text-[#FDE047]'
                        : telemetry.indicatorMode === 'left' ||
                            telemetry.indicatorMode === 'hazard'
                          ? 'bg-[#F59E0B]/12 text-[#D97706]'
                          : 'text-slate-400 hover:text-amber-300'
                    }`}
                  >
                    <ChevronLeft className="h-4 w-4 stroke-[2.6]" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleHazard}
                    title="Hazard Lights (V)"
                    aria-label="Toggle Hazard Lights"
                    aria-pressed={telemetry.indicatorMode === 'hazard'}
                    className={`flex h-9 w-8 sm:h-10 sm:w-9 items-center justify-center border-x border-white/10 transition-colors ${
                      telemetry.indicatorMode === 'hazard' &&
                      telemetry.indicatorBlinkOn
                        ? 'bg-[#F59E0B]/35 text-[#FDE047]'
                        : telemetry.indicatorMode === 'hazard'
                          ? 'bg-[#F59E0B]/14 text-[#D97706]'
                          : 'text-slate-400 hover:text-amber-300'
                    }`}
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onToggleIndicatorRight}
                    title="Right Indicator (X)"
                    aria-label="Toggle Right Turn Indicator"
                    aria-pressed={
                      telemetry.indicatorMode === 'right' ||
                      telemetry.indicatorMode === 'hazard'
                    }
                    className={`flex h-9 w-8 sm:h-10 sm:w-9 items-center justify-center transition-colors ${
                      (telemetry.indicatorMode === 'right' ||
                        telemetry.indicatorMode === 'hazard') &&
                      telemetry.indicatorBlinkOn
                        ? 'bg-[#F59E0B]/35 text-[#FDE047]'
                        : telemetry.indicatorMode === 'right' ||
                            telemetry.indicatorMode === 'hazard'
                          ? 'bg-[#F59E0B]/12 text-[#D97706]'
                          : 'text-slate-400 hover:text-amber-300'
                    }`}
                  >
                    <ChevronRight className="h-4 w-4 stroke-[2.6]" />
                  </button>
                </div>
              </>
            )}

            {/* Sound Toggle */}
            <button
              type="button"
              onClick={onToggleMute}
              title={settings.muted ? 'Unmute Audio' : 'Mute Audio'}
              aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
              style={
                isTouchHud
                  ? {
                      width: layout.topBtnSize,
                      height: layout.topBtnSize,
                      borderRadius: layout.borderRadiusSm,
                    }
                  : undefined
              }
              className={`flex items-center justify-center border transition-colors ${
                isTouchHud ? '' : 'h-9 w-9 sm:h-10 sm:w-10 rounded-lg'
              } ${
                settings.muted
                  ? 'border-[#EF4444]/50 bg-[#1F0B10]/90 text-[#FCA5A5]'
                  : 'border-[#38BDF8]/40 bg-[#080C15]/88 text-[#7DD3FC] hover:border-[#38BDF8]/70 hover:text-white'
              }`}
            >
              {settings.muted ? (
                <VolumeX
                  style={{ width: layout.topIconSize, height: layout.topIconSize }}
                />
              ) : (
                <Volume2
                  style={{ width: layout.topIconSize, height: layout.topIconSize }}
                />
              )}
            </button>

            {/* Camera Angle */}
            <button
              type="button"
              onClick={onCycleCamera}
              title="Switch Camera (C)"
              aria-label="Switch camera view"
              style={
                isTouchHud
                  ? {
                      width: layout.topBtnSize,
                      height: layout.topBtnSize,
                      borderRadius: layout.borderRadiusSm,
                    }
                  : undefined
              }
              className={`flex items-center justify-center border border-white/14 bg-[#080C15]/88 text-slate-200 transition-colors hover:border-white/28 hover:text-white whitespace-nowrap ${
                isTouchHud
                  ? ''
                  : 'h-9 sm:h-10 gap-1.5 rounded-lg px-2.5 text-xs font-medium'
              }`}
            >
              <Camera
                style={{ width: layout.topIconSize, height: layout.topIconSize }}
              />
              {!isTouchHud && <span className="hidden lg:inline">{cameraLabel}</span>}
            </button>

            {/* Touch HUD Mode Toggle */}
            <button
              type="button"
              onClick={onToggleTouchControls}
              title="Toggle Mobile Touch HUD"
              aria-label="Toggle mobile touch controls"
              style={
                isTouchHud
                  ? {
                      width: layout.topBtnSize,
                      height: layout.topBtnSize,
                      borderRadius: layout.borderRadiusSm,
                    }
                  : undefined
              }
              className={`flex items-center justify-center border transition-colors ${
                isTouchHud ? '' : 'h-9 w-9 sm:h-10 sm:w-10 rounded-lg'
              } ${
                isTouchHud
                  ? 'border-[#38BDF8]/75 bg-[#0C2540]/92 text-[#7DD3FC]'
                  : 'border-white/14 bg-[#080C15]/88 text-slate-300 hover:text-white'
              }`}
            >
              <Gamepad2
                style={{ width: layout.topIconSize, height: layout.topIconSize }}
              />
            </button>

            {/* Settings */}
            <button
              type="button"
              onClick={onOpenSettings}
              title="Settings"
              aria-label="Open settings"
              style={
                isTouchHud
                  ? {
                      width: layout.topBtnSize,
                      height: layout.topBtnSize,
                      borderRadius: layout.borderRadiusSm,
                    }
                  : undefined
              }
              className={`flex items-center justify-center border border-white/14 bg-[#080C15]/88 text-slate-200 transition-colors hover:border-white/28 hover:text-white ${
                isTouchHud ? '' : 'h-9 w-9 sm:h-10 sm:w-10 rounded-lg'
              }`}
            >
              <SlidersHorizontal
                style={{ width: layout.topIconSize, height: layout.topIconSize }}
              />
            </button>

            {/* Pause */}
            <button
              type="button"
              onClick={onTogglePause}
              title="Pause (Esc)"
              aria-label="Pause race"
              style={
                isTouchHud
                  ? {
                      width: layout.topBtnSize,
                      height: layout.topBtnSize,
                      borderRadius: layout.borderRadiusSm,
                    }
                  : undefined
              }
              className={`flex items-center justify-center border border-white/14 bg-[#080C15]/88 text-slate-100 transition-colors hover:border-white/28 hover:text-white ${
                isTouchHud ? '' : 'h-9 w-9 sm:h-10 sm:w-10 rounded-lg'
              }`}
            >
              <Pause
                style={{ width: layout.topIconSize, height: layout.topIconSize }}
              />
            </button>
          </div>

          {/* Mobile Landscape Compact Speed / Gear / RPM Cluster (Tucked cleanly at Top-Right) */}
          {isTouchHud && layout.showSpeedInTopRight && (
            <div
              data-hud-zone="speed-strip"
              className="hud-glass-panel rounded-lg px-2.5 py-1"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-1">
                  <span
                    style={{
                      fontSize:
                        speedDisplay >= 1000
                          ? Math.max(15, layout.speedReadoutFontPx - 2)
                          : layout.speedReadoutFontPx,
                    }}
                    className="font-display font-bold leading-none text-white tabular-nums"
                  >
                    {speedDisplay}
                  </span>
                  <span className="text-[8px] font-semibold tracking-wider text-slate-400">
                    {unitLabel}
                  </span>
                </div>
                <span aria-hidden="true" className="h-4 w-px bg-white/14" />
                <div className="flex items-baseline gap-0.5">
                  <span className="text-[8px] font-medium text-slate-400">G</span>
                  <span
                    style={{ fontSize: Math.max(15, layout.speedReadoutFontPx - 3) }}
                    className={`font-display font-bold leading-none tabular-nums ${
                      telemetry.isNeutral ? 'text-emerald-400' : 'text-[#F59E0B]'
                    }`}
                  >
                    {telemetry.isNeutral ? 'N' : telemetry.gear}
                  </span>
                </div>
              </div>
              <div
                style={{ width: Math.max(layout.speedBarWidth, telemetry.isFlyingBike ? 116 : 0) }}
                className="mt-1 grid grid-cols-12 gap-0.5"
              >
                {Array.from({ length: compactRpmSegments }).map((_, i) => {
                  const active = i < compactLitSegments;
                  const colorClass = !active
                    ? 'bg-white/12'
                    : i >= 10
                      ? 'bg-[#EF4444]'
                      : i >= 7
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#38BDF8]';
                  return (
                    <div key={i} className={`h-1 rounded-[1px] ${colorClass}`} />
                  );
                })}
              </div>
              {telemetry.isFlyingBike && (
                <div className="mt-1 flex items-center justify-between gap-2 border-t border-white/10 pt-0.5 font-mono-tabular text-[8.5px]">
                  <span
                    className={
                      telemetry.flightActive
                        ? 'font-bold text-[#38BDF8]'
                        : 'text-slate-400'
                    }
                  >
                    {flightPhaseLabel}
                  </span>
                  <span className="font-bold text-white">
                    ALT {telemetry.altitudeM.toFixed(1)}m
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM AREA: Adaptive Landscape Mobile Touch Controls OR Desktop Instrument Cluster */}
      {isTouchHud ? (
        <div
          data-hud-zone="bottom-controls"
          className="relative z-10 flex w-full shrink-0 items-end justify-between pb-0.5"
        >
          {/* BOTTOM LEFT: Dedicated Steering & Wheelie Cluster (+ Flight Controls ONLY when a Flying Bike is equipped) */}
          <div
            data-hud-zone="left-controls"
            className={`flex flex-col items-start touch-control-pad transition-opacity duration-200 ${
              isRiderActionLocked
                ? 'pointer-events-none opacity-35'
                : 'pointer-events-auto'
            }`}
            style={{ gap: layout.leftStackGap }}
          >
            {telemetry.isFlyingBike && (
              <div
                data-hud-zone="flight-mode-bar"
                className="flex items-center"
                style={{ gap: Math.max(4, layout.leftStackGap - 1) }}
              >
                <button
                  type="button"
                  data-hud-control="flight-toggle"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleFlight?.();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Toggle flight mode"
                  aria-pressed={telemetry.flightActive}
                  style={{
                    height: isTightLandscape ? 28 : 32,
                    borderRadius: layout.borderRadiusSm,
                  }}
                  className={`touch-control-pad flex items-center gap-1 border px-2 font-display text-[9px] sm:text-[10px] font-bold tracking-wider uppercase transition-transform active:scale-95 whitespace-nowrap ${
                    telemetry.flightActive
                      ? 'border-[#38BDF8] bg-[#0284C7]/45 text-white shadow-[0_0_14px_rgba(56,189,248,0.45)]'
                      : 'border-[#38BDF8]/55 bg-[#081526]/88 text-[#7DD3FC]'
                  }`}
                >
                  <Plane className="h-3 w-3 shrink-0" />
                  <span>{telemetry.flightActive ? 'FLIGHT ON' : 'FLIGHT OFF'}</span>
                </button>

                <button
                  type="button"
                  data-hud-control="flight-stabilise"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onStabiliseFlight?.();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Stabilise altitude and pitch"
                  disabled={!telemetry.flightActive}
                  style={{
                    height: isTightLandscape ? 28 : 32,
                    borderRadius: layout.borderRadiusSm,
                  }}
                  className={`touch-control-pad flex items-center gap-1 border px-2 font-display text-[9px] sm:text-[10px] font-bold tracking-wider uppercase transition-transform active:scale-95 whitespace-nowrap ${
                    telemetry.flightPhase === 'stabilizing'
                      ? 'border-[#10B981] bg-[#10B981]/35 text-[#A7F3D0]'
                      : telemetry.flightActive
                        ? 'border-white/25 bg-[#0B1424]/88 text-slate-100'
                        : 'border-white/10 bg-[#080C15]/60 text-slate-500'
                  }`}
                >
                  <Crosshair className="h-3 w-3 shrink-0" />
                  <span>STAB</span>
                </button>

                <button
                  type="button"
                  data-hud-control="flight-land"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onLandFlight?.();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Land smoothly on highway"
                  disabled={!telemetry.flightActive && telemetry.altitudeM <= 0.02}
                  style={{
                    height: isTightLandscape ? 28 : 32,
                    borderRadius: layout.borderRadiusSm,
                  }}
                  className={`touch-control-pad flex items-center gap-1 border px-2 font-display text-[9px] sm:text-[10px] font-bold tracking-wider uppercase transition-transform active:scale-95 whitespace-nowrap ${
                    telemetry.flightPhase === 'landing'
                      ? 'border-[#F59E0B] bg-[#F59E0B]/35 text-[#FDE68A]'
                      : telemetry.flightActive || telemetry.altitudeM > 0.02
                        ? 'border-[#F59E0B]/55 bg-[#1B1306]/86 text-[#FBBF24]'
                        : 'border-white/10 bg-[#080C15]/60 text-slate-500'
                  }`}
                >
                  <ArrowDownToLine className="h-3 w-3 shrink-0" />
                  <span>LAND</span>
                </button>
              </div>
            )}

            <div
              className="flex items-end"
              style={{ gap: Math.max(4, layout.leftStackGap) }}
            >
              {/* Dedicated LEFT-SIDE Wheelie Stunt Button (Blue accent -> Amber active) */}
              <button
                type="button"
                data-hud-control="wheelie"
                {...bindTouch('wheelie')}
                aria-label="Hold to perform wheelie"
                aria-pressed={pressedMap.wheelie || telemetry.isWheelie}
                style={{
                  width: layout.wheelieBtnW,
                  height: layout.wheelieBtnH,
                  borderRadius: layout.borderRadiusLg,
                }}
                className={`touch-control-pad flex flex-col items-center justify-center gap-0.5 border transition-transform duration-100 ${
                  pressedMap.wheelie || telemetry.isWheelie
                    ? 'scale-95 border-[#F59E0B] bg-[#F59E0B]/32 text-[#FDE68A] shadow-[0_0_18px_rgba(245,158,11,0.38)]'
                    : telemetry.flightActive
                      ? 'border-white/14 bg-[#081526]/58 text-slate-400'
                      : 'border-[#38BDF8]/65 bg-[#081526]/86 text-[#7DD3FC] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                }`}
              >
                <WheelieStuntIcon
                  style={{ width: layout.iconSizeMd, height: layout.iconSizeMd }}
                />
                <span
                  style={{ fontSize: layout.labelFontPx }}
                  className="font-display font-bold tracking-[0.11em] uppercase leading-none whitespace-nowrap"
                >
                  WHEELIE
                </span>
              </button>

              {telemetry.isFlyingBike && (
                <>
                  <button
                    type="button"
                    data-hud-control="ascend"
                    {...bindTouch('ascend')}
                    aria-label="Hold to ascend"
                    aria-pressed={pressedMap.ascend}
                    style={{
                      width: isTightLandscape ? 50 : 58,
                      height: layout.wheelieBtnH,
                      borderRadius: layout.borderRadiusLg,
                    }}
                    className={`touch-control-pad flex flex-col items-center justify-center gap-0.5 border transition-transform duration-100 ${
                      pressedMap.ascend
                        ? 'scale-95 border-[#38BDF8] bg-[#0EA5E9]/45 text-white shadow-[0_0_16px_rgba(56,189,248,0.45)]'
                        : 'border-[#38BDF8]/65 bg-[#081A2E]/88 text-[#7DD3FC]'
                    }`}
                  >
                    <ArrowUp
                      style={{ width: layout.iconSizeSm + 2, height: layout.iconSizeSm + 2 }}
                    />
                    <span
                      style={{ fontSize: Math.max(8, layout.labelFontPx - 1) }}
                      className="font-display font-bold tracking-wider uppercase leading-none whitespace-nowrap"
                    >
                      ASC
                    </span>
                  </button>

                  <button
                    type="button"
                    data-hud-control="descend"
                    {...bindTouch('descend')}
                    aria-label="Hold to descend"
                    aria-pressed={pressedMap.descend}
                    style={{
                      width: isTightLandscape ? 50 : 58,
                      height: layout.wheelieBtnH,
                      borderRadius: layout.borderRadiusLg,
                    }}
                    className={`touch-control-pad flex flex-col items-center justify-center gap-0.5 border transition-transform duration-100 ${
                      pressedMap.descend
                        ? 'scale-95 border-[#8B5CF6] bg-[#7C3AED]/45 text-white shadow-[0_0_16px_rgba(139,92,246,0.45)]'
                        : 'border-[#8B5CF6]/55 bg-[#120D28]/86 text-[#C4B5FD]'
                    }`}
                  >
                    <ArrowDown
                      style={{ width: layout.iconSizeSm + 2, height: layout.iconSizeSm + 2 }}
                    />
                    <span
                      style={{ fontSize: Math.max(8, layout.labelFontPx - 1) }}
                      className="font-display font-bold tracking-wider uppercase leading-none whitespace-nowrap"
                    >
                      DESC
                    </span>
                  </button>
                </>
              )}
            </div>

            {/* Left & Right Steering Paddles */}
            <div className="flex items-center" style={{ gap: layout.steerGap }}>
              <button
                type="button"
                data-hud-control="steer-left"
                {...bindTouch('left')}
                aria-label="Steer left"
                aria-pressed={pressedMap.left}
                style={{
                  width: layout.steerBtnW,
                  height: layout.steerBtnH,
                  borderRadius: layout.borderRadiusLg,
                }}
                className={`touch-control-pad flex items-center justify-center border transition-transform duration-100 ${
                  pressedMap.left
                    ? 'scale-95 border-[#38BDF8] bg-[#1D4ED8]/45 text-white shadow-[0_0_18px_rgba(56,189,248,0.4)]'
                    : 'border-white/22 bg-[#080C15]/84 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                }`}
              >
                <ChevronLeft
                  style={{ width: layout.iconSizeLg, height: layout.iconSizeLg }}
                  className="stroke-[2.6]"
                />
              </button>
              <button
                type="button"
                data-hud-control="steer-right"
                {...bindTouch('right')}
                aria-label="Steer right"
                aria-pressed={pressedMap.right}
                style={{
                  width: layout.steerBtnW,
                  height: layout.steerBtnH,
                  borderRadius: layout.borderRadiusLg,
                }}
                className={`touch-control-pad flex items-center justify-center border transition-transform duration-100 ${
                  pressedMap.right
                    ? 'scale-95 border-[#38BDF8] bg-[#1D4ED8]/45 text-white shadow-[0_0_18px_rgba(56,189,248,0.4)]'
                    : 'border-white/22 bg-[#080C15]/84 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                }`}
              >
                <ChevronRight
                  style={{ width: layout.iconSizeLg, height: layout.iconSizeLg }}
                  className="stroke-[2.6]"
                />
              </button>
            </div>
          </div>

          {/* BOTTOM RIGHT: Organized Performance, Lighting, Indicators & Pedals Cluster */}
          <div
            data-hud-zone="right-controls"
            className={`flex flex-col items-end touch-control-pad transition-opacity duration-200 ${
              isRiderActionLocked
                ? 'pointer-events-none opacity-35'
                : 'pointer-events-auto'
            }`}
            style={{ gap: layout.rightStackGap }}
          >
            {/* Group 1: Compact Amber Turn Signals/Hazard + Headlight ON/OFF & High Beam */}
            <div
              className="flex items-center"
              style={{ gap: layout.utilityGroupGap }}
            >
              {/* Indicators Sub-Group: Left / Hazard / Right */}
              <div className="hud-glass-panel flex items-center gap-0.5 rounded-xl p-0.5 sm:p-1">
                <button
                  type="button"
                  data-hud-control="indicator-left"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleIndicatorLeft();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Toggle left turn indicator"
                  aria-pressed={
                    telemetry.indicatorMode === 'left' ||
                    telemetry.indicatorMode === 'hazard'
                  }
                  style={{
                    width: layout.utilityBtnW,
                    height: layout.utilityBtnH,
                    borderRadius: layout.borderRadiusSm - 2,
                  }}
                  className={`touch-control-pad flex items-center justify-center border transition-colors active:scale-95 ${
                    (telemetry.indicatorMode === 'left' ||
                      telemetry.indicatorMode === 'hazard') &&
                    telemetry.indicatorBlinkOn
                      ? 'border-[#FBBF24] bg-[#F59E0B]/40 text-[#FEF08A] shadow-[0_0_12px_rgba(245,158,11,0.48)]'
                      : telemetry.indicatorMode === 'left' ||
                          telemetry.indicatorMode === 'hazard'
                        ? 'border-[#F59E0B]/55 bg-[#241604]/85 text-[#D97706]'
                        : 'border-white/12 bg-[#0D1320]/85 text-amber-300/80'
                  }`}
                >
                  <ChevronLeft
                    style={{ width: layout.iconSizeMd, height: layout.iconSizeMd }}
                    className="stroke-[2.6]"
                  />
                </button>
                <button
                  type="button"
                  data-hud-control="hazard"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleHazard();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Toggle hazard lights"
                  aria-pressed={telemetry.indicatorMode === 'hazard'}
                  style={{
                    width: layout.utilityBtnW,
                    height: layout.utilityBtnH,
                    borderRadius: layout.borderRadiusSm - 2,
                  }}
                  className={`touch-control-pad flex items-center justify-center border transition-colors active:scale-95 ${
                    telemetry.indicatorMode === 'hazard' &&
                    telemetry.indicatorBlinkOn
                      ? 'border-[#FBBF24] bg-[#F59E0B]/40 text-[#FEF08A] shadow-[0_0_12px_rgba(245,158,11,0.48)]'
                      : telemetry.indicatorMode === 'hazard'
                        ? 'border-[#F59E0B]/55 bg-[#241604]/85 text-[#D97706]'
                        : 'border-white/12 bg-[#0D1320]/85 text-amber-300/80'
                  }`}
                >
                  <AlertTriangle
                    style={{ width: layout.iconSizeSm, height: layout.iconSizeSm }}
                  />
                </button>
                <button
                  type="button"
                  data-hud-control="indicator-right"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleIndicatorRight();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Toggle right turn indicator"
                  aria-pressed={
                    telemetry.indicatorMode === 'right' ||
                    telemetry.indicatorMode === 'hazard'
                  }
                  style={{
                    width: layout.utilityBtnW,
                    height: layout.utilityBtnH,
                    borderRadius: layout.borderRadiusSm - 2,
                  }}
                  className={`touch-control-pad flex items-center justify-center border transition-colors active:scale-95 ${
                    (telemetry.indicatorMode === 'right' ||
                      telemetry.indicatorMode === 'hazard') &&
                    telemetry.indicatorBlinkOn
                      ? 'border-[#FBBF24] bg-[#F59E0B]/40 text-[#FEF08A] shadow-[0_0_12px_rgba(245,158,11,0.48)]'
                      : telemetry.indicatorMode === 'right' ||
                          telemetry.indicatorMode === 'hazard'
                        ? 'border-[#F59E0B]/55 bg-[#241604]/85 text-[#D97706]'
                        : 'border-white/12 bg-[#0D1320]/85 text-amber-300/80'
                  }`}
                >
                  <ChevronRight
                    style={{ width: layout.iconSizeMd, height: layout.iconSizeMd }}
                    className="stroke-[2.6]"
                  />
                </button>
              </div>

              {/* Headlights Sub-Group: ON/OFF + High/Low Beam */}
              <div className="hud-glass-panel flex items-center gap-0.5 rounded-xl p-0.5 sm:p-1">
                <button
                  type="button"
                  data-hud-control="headlight"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleHeadlights();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Toggle motorcycle headlights"
                  aria-pressed={telemetry.headlightsOn}
                  style={{
                    width: layout.utilityBtnW + 4,
                    height: layout.utilityBtnH,
                    borderRadius: layout.borderRadiusSm - 2,
                  }}
                  className={`touch-control-pad flex flex-col items-center justify-center border transition-colors active:scale-95 ${
                    telemetry.headlightsOn
                      ? telemetry.beamMode === 'high'
                        ? 'border-[#38BDF8] bg-[#0B2540]/92 text-[#BAE6FD]'
                        : 'border-[#F59E0B] bg-[#211706]/92 text-[#FDE68A]'
                      : 'border-white/14 bg-[#0D1320]/85 text-slate-400'
                  }`}
                >
                  <HeadlightBeamIcon
                    highBeam={telemetry.headlightsOn && telemetry.beamMode === 'high'}
                    active={telemetry.headlightsOn}
                    style={{ width: layout.iconSizeSm + 1, height: layout.iconSizeSm + 1 }}
                  />
                  <span className="font-display text-[8px] font-bold tracking-wider leading-none mt-0.5 whitespace-nowrap">
                    {telemetry.headlightsOn ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  data-hud-control="high-beam"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onToggleBeamMode();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Switch high or low beam"
                  aria-pressed={telemetry.headlightsOn && telemetry.beamMode === 'high'}
                  style={{
                    width: layout.utilityBtnW + 4,
                    height: layout.utilityBtnH,
                    borderRadius: layout.borderRadiusSm - 2,
                  }}
                  className={`touch-control-pad flex flex-col items-center justify-center border font-mono-tabular transition-colors active:scale-95 ${
                    telemetry.headlightsOn && telemetry.beamMode === 'high'
                      ? 'border-[#38BDF8] bg-[#1D4ED8]/45 text-white'
                      : telemetry.headlightsOn
                        ? 'border-[#F59E0B]/55 bg-[#1B1306]/86 text-[#FBBF24]'
                        : 'border-white/12 bg-[#0D1320]/80 text-slate-500'
                  }`}
                >
                  <span className="text-[10px] font-bold leading-none whitespace-nowrap">
                    {telemetry.beamMode === 'high' ? 'HI' : 'LO'}
                  </span>
                  <span className="text-[7px] tracking-wider uppercase opacity-80 mt-0.5 leading-none whitespace-nowrap">
                    BEAM
                  </span>
                </button>
              </div>
            </div>

            {/* Group 2: Performance & Alert Action Row (Horn + NOS Boost aligned cleanly above Pedals) */}
            <div className="flex items-center" style={{ gap: layout.actionGap }}>
              {/* Dedicated Amber Horn Button (Press-and-Hold) */}
              <button
                type="button"
                data-hud-control="horn"
                {...bindTouch('horn')}
                aria-label="Hold for motorcycle horn"
                aria-pressed={pressedMap.horn || telemetry.hornActive}
                style={{
                  width: layout.actionBtnW,
                  height: layout.actionBtnH,
                  borderRadius: layout.borderRadiusSm + 2,
                }}
                className={`touch-control-pad flex flex-col items-center justify-center gap-0.5 border transition-transform duration-100 ${
                  pressedMap.horn || telemetry.hornActive
                    ? 'scale-95 border-[#FBBF24] bg-[#F59E0B]/35 text-[#FEF08A] shadow-[0_0_16px_rgba(245,158,11,0.45)]'
                    : 'border-[#F59E0B]/60 bg-[#1B1306]/86 text-[#FBBF24] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                }`}
              >
                <MotorcycleHornIcon
                  style={{ width: layout.iconSizeSm + 2, height: layout.iconSizeSm + 2 }}
                />
                <span
                  style={{ fontSize: layout.labelFontPx }}
                  className="font-display font-bold tracking-wider leading-none whitespace-nowrap"
                >
                  HORN
                </span>
              </button>

              {/* Dedicated Blue NOS Boost Button with Live Charge Bar */}
              <button
                type="button"
                data-hud-control="nos"
                {...bindTouch('nitrous')}
                aria-label="Hold for Nitrous Boost"
                aria-pressed={pressedMap.nitrous || telemetry.nitrousActive}
                style={{
                  width: layout.actionBtnW,
                  height: layout.actionBtnH,
                  borderRadius: layout.borderRadiusSm + 2,
                }}
                className={`touch-control-pad relative flex flex-col items-center justify-center overflow-hidden border transition-transform duration-100 ${
                  pressedMap.nitrous || telemetry.nitrousActive
                    ? 'scale-95 border-[#38BDF8] bg-[#0EA5E9]/38 text-white shadow-[0_0_18px_rgba(56,189,248,0.48)]'
                    : 'border-[#38BDF8]/60 bg-[#081526]/86 text-[#7DD3FC] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                }`}
              >
                <div className="flex items-center gap-0.5">
                  <Flame
                    style={{ width: layout.iconSizeSm - 1, height: layout.iconSizeSm - 1 }}
                    className="text-[#38BDF8]"
                  />
                  <span
                    style={{ fontSize: layout.labelFontPx }}
                    className="font-display font-bold tracking-wider leading-none whitespace-nowrap"
                  >
                    NOS
                  </span>
                </div>
                <span className="font-mono-tabular text-[9px] text-slate-200 leading-none mt-0.5">
                  {telemetry.nitrousCharge}%
                </span>
                <div className="absolute inset-x-0 bottom-0 h-1 bg-white/10">
                  <div
                    className={`h-full ${
                      telemetry.nitrousActive ? 'bg-[#F59E0B]' : 'bg-[#38BDF8]'
                    }`}
                    style={{ width: `${telemetry.nitrousCharge}%` }}
                  />
                </div>
              </button>
            </div>

            {/* Group 3: Primary Pedals Row (Distinct Red Brake + Larger Green Accelerator) */}
            <div className="flex items-end" style={{ gap: layout.pedalGap }}>
              {/* Separate Red Brake Pedal */}
              <button
                type="button"
                data-hud-control="brake"
                {...bindTouch('brake')}
                aria-label="Hold to brake"
                aria-pressed={pressedMap.brake}
                style={{
                  width: layout.brakeBtnW,
                  height: layout.brakeBtnH,
                  borderRadius: layout.borderRadiusLg,
                }}
                className={`touch-control-pad flex flex-col items-center justify-center gap-1 border transition-transform duration-100 ${
                  pressedMap.brake
                    ? 'scale-95 border-[#F87171] bg-[#DC2626]/75 text-white shadow-[0_0_20px_rgba(239,68,68,0.5)]'
                    : 'border-[#EF4444]/75 bg-[#2A0B12]/88 text-[#FCA5A5] shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                }`}
              >
                <span className="h-1.5 w-6 rounded-full bg-current opacity-85" />
                <span
                  style={{ fontSize: Math.max(10, layout.pedalFontPx - 1) }}
                  className="font-display font-bold tracking-wider uppercase leading-none whitespace-nowrap"
                >
                  BRAKE
                </span>
              </button>

              {/* Larger Green Accelerator (GAS) Pedal */}
              <button
                type="button"
                data-hud-control="gas"
                {...bindTouch('throttle')}
                aria-label="Hold to accelerate"
                aria-pressed={pressedMap.throttle}
                style={{
                  width: layout.gasBtnW,
                  height: layout.gasBtnH,
                  borderRadius: layout.borderRadiusLg,
                }}
                className={`touch-control-pad flex flex-col items-center justify-center gap-1 border transition-transform duration-100 ${
                  pressedMap.throttle
                    ? 'scale-95 border-[#6EE7B7] bg-[#10B981]/80 text-white shadow-[0_0_24px_rgba(16,185,129,0.55)]'
                    : 'border-[#10B981]/85 bg-[#072B1F]/90 text-[#6EE7B7] shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                }`}
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  style={{ width: layout.iconSizeMd, height: layout.iconSizeMd }}
                  aria-hidden="true"
                >
                  <path
                    d="M6 16L12 10L18 16M6 11L12 5L18 11"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span
                  style={{ fontSize: layout.pedalFontPx + 1 }}
                  className="font-display font-bold tracking-wider uppercase text-white leading-none whitespace-nowrap"
                >
                  GAS
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* DESKTOP MODE: Classic Keyboard Hints + Clickable Flight Controls (when flying bike) + Digital Superbike Instrument Cluster */
        <div className="relative z-10 flex items-end justify-between gap-4">
          <div className="flex flex-col items-start gap-2">
            {telemetry.isFlyingBike && (
              <div
                data-hud-zone="desktop-flight-deck"
                className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-[#38BDF8]/35 bg-[#08101E]/90 p-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
              >
                <button
                  type="button"
                  onClick={() => onToggleFlight?.()}
                  title="Toggle Flight Mode (F)"
                  className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-display font-bold tracking-wider uppercase transition-colors ${
                    telemetry.flightActive
                      ? 'border-[#38BDF8] bg-[#0284C7]/45 text-white'
                      : 'border-[#38BDF8]/45 bg-[#0B1D33] text-[#7DD3FC] hover:text-white'
                  }`}
                >
                  <Plane className="h-3.5 w-3.5" />
                  <span>{telemetry.flightActive ? 'Flight On' : 'Flight Off'}</span>
                </button>
                <button
                  type="button"
                  {...bindTouch('ascend')}
                  title="Hold to Ascend (Space)"
                  className={`flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-display font-bold tracking-wider uppercase transition-colors ${
                    pressedMap.ascend
                      ? 'border-[#38BDF8] bg-[#0EA5E9]/45 text-white'
                      : 'border-white/15 bg-[#0E1729] text-slate-200 hover:border-[#38BDF8]/50'
                  }`}
                >
                  <ArrowUp className="h-3.5 w-3.5 text-[#38BDF8]" />
                  <span>Ascend</span>
                </button>
                <button
                  type="button"
                  {...bindTouch('descend')}
                  title="Hold to Descend (Left Ctrl / U)"
                  className={`flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-display font-bold tracking-wider uppercase transition-colors ${
                    pressedMap.descend
                      ? 'border-[#8B5CF6] bg-[#7C3AED]/45 text-white'
                      : 'border-white/15 bg-[#120F24] text-slate-200 hover:border-[#8B5CF6]/55'
                  }`}
                >
                  <ArrowDown className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>Descend</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStabiliseFlight?.()}
                  disabled={!telemetry.flightActive}
                  title="Stabilise Altitude & Level Craft (T)"
                  className={`flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-display font-bold tracking-wider uppercase transition-colors ${
                    telemetry.flightPhase === 'stabilizing'
                      ? 'border-[#10B981] bg-[#10B981]/30 text-[#A7F3D0]'
                      : telemetry.flightActive
                        ? 'border-white/15 bg-[#0E1729] text-slate-200 hover:border-[#10B981]/50'
                        : 'border-white/8 bg-[#0B101B]/60 text-slate-500'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  <span>Stabilise</span>
                </button>
                <button
                  type="button"
                  onClick={() => onLandFlight?.()}
                  disabled={!telemetry.flightActive && telemetry.altitudeM <= 0.02}
                  title="Smoothly Land on Expressway (G)"
                  className={`flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-display font-bold tracking-wider uppercase transition-colors ${
                    telemetry.flightPhase === 'landing'
                      ? 'border-[#F59E0B] bg-[#F59E0B]/30 text-[#FDE68A]'
                      : telemetry.flightActive || telemetry.altitudeM > 0.02
                        ? 'border-[#F59E0B]/45 bg-[#1B1306] text-[#FBBF24] hover:border-[#F59E0B]'
                        : 'border-white/8 bg-[#0B101B]/60 text-slate-500'
                  }`}
                >
                  <ArrowDownToLine className="h-3.5 w-3.5" />
                  <span>Land</span>
                </button>
              </div>
            )}

            <div className="hidden lg:block text-xs text-slate-400">
              <span>W/S Gas &amp; Brake</span>
              <span aria-hidden="true" className="mx-2 text-slate-600">
                ·
              </span>
              <span>A/D Steer</span>
              <span aria-hidden="true" className="mx-2 text-slate-600">
                ·
              </span>
              <span>Left Shift Wheelie</span>
              <span aria-hidden="true" className="mx-2 text-slate-600">
                ·
              </span>
              <span>N Nitrous</span>
              {telemetry.isFlyingBike ? (
                <>
                  <span aria-hidden="true" className="mx-2 text-slate-600">
                    ·
                  </span>
                  <span className="text-[#7DD3FC]">
                    F Flight · Space/Ctrl Alt · T Stab · G Land
                  </span>
                </>
              ) : (
                <>
                  <span aria-hidden="true" className="mx-2 text-slate-600">
                    ·
                  </span>
                  <span>H Horn</span>
                  <span aria-hidden="true" className="mx-2 text-slate-600">
                    ·
                  </span>
                  <span>L/B Lights</span>
                  <span aria-hidden="true" className="mx-2 text-slate-600">
                    ·
                  </span>
                  <span>Z/X/V Signals</span>
                </>
              )}
              <span aria-hidden="true" className="mx-2 text-slate-600">
                ·
              </span>
              <span>C Camera</span>
              {isDismountModeAllowed(mode) && telemetry.isMountFeatureAllowed && (
                <>
                  <span aria-hidden="true" className="mx-2 text-slate-600">
                    ·
                  </span>
                  <span className="text-[#7DD3FC]">M Get Off/On</span>
                </>
              )}
            </div>
          </div>

          <div className="ml-auto w-[235px] sm:w-[270px] rounded-xl border border-white/14 bg-[#080C15]/90 px-3.5 py-2.5 sm:px-4 sm:py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
            {telemetry.indicatorMode !== 'off' && (
              <div className="mb-1.5 flex items-center justify-between text-[10px] font-mono-tabular">
                <span
                  className={`flex items-center gap-0.5 font-bold ${
                    (telemetry.indicatorMode === 'left' ||
                      telemetry.indicatorMode === 'hazard') &&
                    telemetry.indicatorBlinkOn
                      ? 'text-[#FDE047]'
                      : 'text-slate-600'
                  }`}
                >
                  <ChevronLeft className="h-3.5 w-3.5 stroke-[2.8]" />
                  <span>LEFT</span>
                </span>
                {telemetry.indicatorMode === 'hazard' && (
                  <span
                    className={`font-bold tracking-wider ${
                      telemetry.indicatorBlinkOn
                        ? 'text-[#F59E0B]'
                        : 'text-slate-600'
                    }`}
                  >
                    HAZARD
                  </span>
                )}
                <span
                  className={`flex items-center gap-0.5 font-bold ${
                    (telemetry.indicatorMode === 'right' ||
                      telemetry.indicatorMode === 'hazard') &&
                    telemetry.indicatorBlinkOn
                      ? 'text-[#FDE047]'
                      : 'text-slate-600'
                  }`}
                >
                  <span>RIGHT</span>
                  <ChevronRight className="h-3.5 w-3.5 stroke-[2.8]" />
                </span>
              </div>
            )}
            <div className="mb-2 grid grid-cols-18 gap-1">
              {Array.from({ length: rpmSegments }).map((_, i) => {
                const active = i < litSegments;
                const colorClass = !active
                  ? 'bg-white/10'
                  : i >= 14
                    ? 'bg-[#EF4444]'
                    : i >= 10
                      ? 'bg-[#F59E0B]'
                      : 'bg-slate-100';
                return (
                  <div key={i} className={`h-1.5 sm:h-2 rounded-[1px] ${colorClass}`} />
                );
              })}
            </div>

            <div className="flex items-end justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className={`font-display font-bold leading-none text-white tabular-nums ${
                      speedDisplay >= 1000
                        ? 'text-2xl sm:text-3xl'
                        : 'text-3xl sm:text-4xl'
                    }`}
                  >
                    {speedDisplay}
                  </span>
                  <span className="text-[10px] sm:text-[11px] font-medium text-slate-400">
                    {unitLabel}
                  </span>
                </div>
                <p className="mt-1 font-mono-tabular text-[10px] sm:text-[11px] text-slate-400 truncate">
                  {telemetry.rpm.toLocaleString()} RPM · Lean{' '}
                  {Math.abs(telemetry.leanAngleDeg).toFixed(0)}°
                </p>
              </div>

              <div className="text-right shrink-0">
                <span className="block text-[9px] sm:text-[10px] text-slate-400">
                  GEAR
                </span>
                <span
                  className={`font-display text-2xl sm:text-3xl font-bold leading-none tabular-nums ${
                    telemetry.isNeutral ? 'text-emerald-400' : 'text-[#F59E0B]'
                  }`}
                >
                  {telemetry.isNeutral ? 'N' : telemetry.gear}
                </span>
              </div>
            </div>

            {telemetry.isFlyingBike && (
              <div className="mt-1.5 flex items-center justify-between border-t border-white/10 pt-1.5 font-mono-tabular text-[10px]">
                <span
                  className={
                    telemetry.flightActive
                      ? 'font-bold text-[#38BDF8]'
                      : 'text-slate-400'
                  }
                >
                  {flightPhaseLabel}
                </span>
                <span className="font-bold text-white">
                  ALT {telemetry.altitudeM.toFixed(1)}m
                </span>
              </div>
            )}

            {/* Nitrous Bar */}
            <div className="mt-2 flex items-center gap-2">
              <Flame
                className={`h-3.5 w-3.5 shrink-0 ${
                  telemetry.nitrousActive ? 'text-[#F59E0B]' : 'text-slate-400'
                }`}
              />
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className={`h-full transition-all duration-100 ${
                    telemetry.nitrousActive ? 'bg-[#F59E0B]' : 'bg-[#38BDF8]'
                  }`}
                  style={{ width: `${telemetry.nitrousCharge}%` }}
                />
              </div>
              <span className="font-mono-tabular text-[11px] text-slate-300 w-8 text-right">
                {telemetry.nitrousCharge}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* STRICT MODE-GATED GET OFF BIKE / GET ON BIKE FUTURISTIC ACTION CTA (Free Ride & Endless Highway ONLY) */}
      <AnimatePresence>
        {isDismountModeAllowed(mode) &&
          telemetry.isMountFeatureAllowed &&
          !telemetry.isPaused &&
          !runSummary &&
          (telemetry.canDismountBike ||
            telemetry.canMountBike ||
            isRiderActionLocked) && (
            <motion.div
              key="mount-action-bar"
              initial={{ opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              data-hud-zone="rider-mount-cta"
              style={
                isTouchHud
                  ? {
                      paddingBottom: `max(${Math.max(8, layout.padBottom)}px, env(safe-area-inset-bottom))`,
                    }
                  : undefined
              }
              className={`pointer-events-none fixed inset-x-0 z-20 flex justify-center px-3 ${
                isTouchHud
                  ? 'bottom-0'
                  : 'bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-[max(1.25rem,env(safe-area-inset-bottom))]'
              }`}
            >
              {telemetry.canMountBike ? (
                <button
                  type="button"
                  data-hud-control="get-on-bike"
                  onPointerDown={(e) => {
                    if (!isTouchHud) return;
                    e.preventDefault();
                    e.stopPropagation();
                    onGetOnBike?.();
                  }}
                  onClick={() => {
                    if (isTouchHud) return;
                    onGetOnBike?.();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Get on motorcycle"
                  className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#10B981]/80 bg-[#061F18]/92 px-3.5 py-2 sm:px-5 sm:py-2.5 text-white shadow-[0_0_24px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(255,255,255,0.18)] transition-transform hover:border-[#34D399] hover:bg-[#082C22]/95 active:scale-95 whitespace-nowrap"
                >
                  <span className="h-2 w-2 rounded-full bg-[#34D399] shadow-[0_0_8px_#34D399]" />
                  <span className="font-display text-[11px] sm:text-xs font-bold tracking-[0.14em] uppercase">
                    GET ON BIKE
                  </span>
                  {!isTouchHud && (
                    <span className="rounded border border-white/20 bg-white/8 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-emerald-200">
                      M
                    </span>
                  )}
                </button>
              ) : telemetry.canDismountBike ? (
                <button
                  type="button"
                  data-hud-control="get-off-bike"
                  onPointerDown={(e) => {
                    if (!isTouchHud) return;
                    e.preventDefault();
                    e.stopPropagation();
                    onGetOffBike?.();
                  }}
                  onClick={() => {
                    if (isTouchHud) return;
                    onGetOffBike?.();
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  aria-label="Get off motorcycle"
                  className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#38BDF8]/75 bg-[#071526]/92 px-3.5 py-2 sm:px-5 sm:py-2.5 text-white shadow-[0_0_22px_rgba(56,189,248,0.32),inset_0_1px_0_rgba(255,255,255,0.18)] transition-transform hover:border-[#7DD3FC] hover:bg-[#0B203A]/95 active:scale-95 whitespace-nowrap"
                >
                  <span className="h-2 w-2 rounded-full bg-[#38BDF8] shadow-[0_0_8px_#38BDF8]" />
                  <span className="font-display text-[11px] sm:text-xs font-bold tracking-[0.14em] uppercase">
                    GET OFF BIKE
                  </span>
                  {!isTouchHud && (
                    <span className="rounded border border-white/20 bg-white/8 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-sky-200">
                      M
                    </span>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  data-hud-control="rider-action-status"
                  className="pointer-events-auto flex items-center gap-2 rounded-xl border border-[#F59E0B]/45 bg-[#120F0A]/90 px-3.5 py-1.5 sm:px-4 sm:py-2 text-[#FDE68A] opacity-90 whitespace-nowrap"
                >
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#F59E0B]" />
                  <span className="font-display text-[10px] sm:text-[11px] font-bold tracking-[0.14em] uppercase">
                    {RIDER_ACTION_LABELS[telemetry.riderActionState]}
                  </span>
                </button>
              )}
            </motion.div>
          )}
      </AnimatePresence>

      {/* Pause Modal (Responsive for short landscape phones and desktop) */}
      {telemetry.isPaused && !runSummary && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-2.5 sm:p-4 hud-safe-inset">
          <div className="max-h-[86dvh] w-full max-w-md overflow-y-auto rounded-xl border border-white/14 bg-[#0D1119] p-3.5 sm:p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-lg sm:text-2xl font-bold text-white">
                Session Paused
              </h2>
              <span className="font-mono-tabular text-[11px] text-slate-400 shrink-0">
                {telemetry.distanceKm.toFixed(2)} km
              </span>
            </div>
            <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400">
              {modeTitle} · {envInfo.name}
            </p>
            <div className="mt-2 rounded-md border border-white/10 bg-[#121722] px-2.5 py-1.5 sm:px-3 sm:py-2">
              <p className="font-display text-xs sm:text-sm font-semibold text-white">
                {bikeSpec.model}
              </p>
              <p className="mt-0.5 text-[10px] sm:text-[11px] text-slate-400 font-mono-tabular">
                {bikeSpec.bikeClass} · {bikeSpec.engineConfig} · {perf.horsepower} HP ·{' '}
                {ratedTopSpeed} {unitLabel}
              </p>
            </div>

            <div className="mt-3 sm:mt-4 grid grid-cols-1 gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="flex h-9 sm:h-11 items-center justify-center gap-2 rounded-md bg-[#E11D48] text-xs sm:text-sm font-semibold text-white hover:bg-[#BE123C]"
              >
                <Play className="h-3.5 w-3.5 sm:h-4 sm:w-4 fill-current" />
                <span>Resume Ride</span>
              </button>
              <div className="grid grid-cols-2 gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={onRestartRun}
                  className="flex h-9 sm:h-10 items-center justify-center gap-1.5 rounded-md border border-white/12 bg-[#141A26] text-xs sm:text-sm font-medium text-slate-100 hover:bg-[#1C2434] whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Restart</span>
                </button>
                {mode !== 'career' && mode !== 'police-chase' ? (
                  <button
                    type="button"
                    onClick={onFinishAndSave}
                    className="flex h-9 sm:h-10 items-center justify-center gap-1.5 rounded-md border border-white/12 bg-[#141A26] text-xs sm:text-sm font-medium text-slate-100 hover:bg-[#1C2434] whitespace-nowrap"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    <span>Finish &amp; Claim</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={
                      mode === 'police-chase' ? onOpenPoliceChase : onOpenCareer
                    }
                    className="flex h-9 sm:h-10 items-center justify-center rounded-md border border-white/12 bg-[#141A26] text-xs sm:text-sm font-medium text-slate-200 hover:bg-[#1C2434] whitespace-nowrap"
                  >
                    {mode === 'police-chase' ? 'Chase Hub' : 'Career Hub'}
                  </button>
                )}
              </div>
              {mode !== 'career' && mode !== 'police-chase' && (
                <button
                  type="button"
                  onClick={onReturnToMenu}
                  className="h-8 sm:h-9 rounded-md text-xs font-medium text-slate-400 hover:text-white"
                >
                  Exit to Main Menu
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Run Summary Modal (Mobile-Safe Compact Landscape Dialog) */}
      {runSummary && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-2.5 sm:p-4 hud-safe-inset">
          <div className="max-h-[86dvh] w-full max-w-md overflow-y-auto rounded-xl border border-white/14 bg-[#0D1119] p-3.5 sm:p-5 md:p-6">
            <p className="text-[10px] sm:text-xs font-medium tracking-wider text-[#F59E0B] uppercase truncate">
              {runSummary.policeChallengeTitle
                ? `Police Chase · ${runSummary.policeChallengeTitle}${
                    runSummary.policeDifficulty
                      ? ` (${POLICE_DIFFICULTY_CONFIGS[runSummary.policeDifficulty].label})`
                      : ''
                  }`
                : runSummary.missionTitle
                  ? `Career Mission · ${runSummary.missionTitle}`
                  : `Session Complete · ${bikeSpec.model}`}
            </p>

            <div className="mt-1 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                {runSummary.policeChallengeId ? (
                  runSummary.policeEscaped ? (
                    <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6 shrink-0 text-[#10B981]" />
                  ) : (
                    <XCircle className="h-5 w-5 sm:h-6 sm:w-6 shrink-0 text-[#EF4444]" />
                  )
                ) : runSummary.missionId ? (
                  runSummary.missionSucceeded ? (
                    <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6 shrink-0 text-[#10B981]" />
                  ) : (
                    <XCircle className="h-5 w-5 sm:h-6 sm:w-6 shrink-0 text-[#EF4444]" />
                  )
                ) : typeof runSummary.modeChallengeSucceeded === 'boolean' ? (
                  runSummary.modeChallengeSucceeded ? (
                    <CheckCircle2 className="h-5 w-5 sm:h-6 sm:w-6 shrink-0 text-[#10B981]" />
                  ) : (
                    <XCircle className="h-5 w-5 sm:h-6 sm:w-6 shrink-0 text-[#EF4444]" />
                  )
                ) : null}
                <h2 className="font-display text-lg sm:text-2xl font-bold text-white leading-tight truncate">
                  {runSummary.policeChallengeId
                    ? runSummary.policeEscaped
                      ? 'Pursuit Evaded — Escaped'
                      : 'Pursuit Failed — Intercepted'
                    : runSummary.missionId
                      ? runSummary.missionSucceeded
                        ? 'Mission Completed'
                        : 'Mission Failed'
                      : typeof runSummary.modeChallengeSucceeded === 'boolean'
                        ? runSummary.modeChallengeSucceeded
                          ? `${modeTitle} Cleared`
                          : `${modeTitle} Ended`
                        : 'Run Telemetry Summary'}
                </h2>
              </div>

              {runSummary.medalEarned && (
                <span
                  className={`flex items-center gap-1 rounded border px-1.5 py-0.5 sm:px-2 sm:py-1 text-[10px] sm:text-xs font-bold uppercase tracking-wider shrink-0 ${
                    runSummary.medalEarned === 'gold'
                      ? 'border-amber-400/60 bg-amber-500/20 text-amber-300'
                      : runSummary.medalEarned === 'silver'
                        ? 'border-slate-300/50 bg-slate-400/20 text-slate-200'
                        : 'border-orange-500/50 bg-orange-500/20 text-orange-300'
                  }`}
                >
                  <Medal className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                  <span>{runSummary.medalEarned}</span>
                </span>
              )}
            </div>

            {runSummary.modeChallengeSummary && (
              <p className="mt-1 text-[11px] sm:text-xs text-slate-300">
                {runSummary.modeChallengeSummary}
              </p>
            )}

            <div className="mt-2.5 sm:mt-4 grid grid-cols-2 gap-2 sm:gap-3 border-y border-white/10 py-2.5 sm:py-4 font-mono-tabular">
              <div>
                <span className="text-[10px] sm:text-xs text-slate-400">Final Score</span>
                <p className="mt-0.5 text-base sm:text-xl font-bold text-white">
                  {runSummary.score.toLocaleString()}
                </p>
                {runSummary.isNewBestScore && (
                  <span className="text-[10px] sm:text-[11px] text-[#F59E0B]">New Record</span>
                )}
              </div>
              <div>
                <span className="text-[10px] sm:text-xs text-slate-400">Top Velocity</span>
                <p className="mt-0.5 text-base sm:text-xl font-bold text-white">
                  {Math.round(runSummary.topSpeedKmh * unitFactor)} {unitLabel}
                </p>
                {runSummary.isNewTopSpeed && (
                  <span className="text-[10px] sm:text-[11px] text-[#F59E0B]">New Record</span>
                )}
              </div>
              <div>
                <span className="text-[10px] sm:text-xs text-slate-400">Overtakes</span>
                <p className="mt-0.5 text-sm sm:text-base font-semibold text-slate-100">
                  {runSummary.overtakes}
                </p>
              </div>
              <div>
                <span className="text-[10px] sm:text-xs text-slate-400">Near Misses</span>
                <p className="mt-0.5 text-sm sm:text-base font-semibold text-slate-100">
                  {runSummary.nearMisses}
                </p>
              </div>
              <div>
                <span className="text-[10px] sm:text-xs text-slate-400">Distance</span>
                <p className="mt-0.5 text-sm sm:text-base font-semibold text-slate-100">
                  {runSummary.distanceKm.toFixed(2)} km
                </p>
              </div>
              <div>
                <span className="text-[10px] sm:text-xs text-slate-400">
                  {runSummary.policeChallengeId
                    ? 'Max Wanted / Time'
                    : 'Wheelie / Survival'}
                </span>
                <p className="mt-0.5 text-sm sm:text-base font-semibold text-slate-100">
                  {runSummary.policeChallengeId
                    ? `Level ${runSummary.policeMaxWantedLevel ?? 1} · ${(runSummary.policeDurationSec ?? 0).toFixed(1)}s`
                    : `${runSummary.wheelieTimeSec.toFixed(1)}s · ${runSummary.bestSurvivalSec.toFixed(0)}s`}
                </p>
              </div>
            </div>

            <div className="mt-2.5 sm:mt-4 flex items-center justify-between gap-2 text-xs sm:text-sm font-mono-tabular">
              <span className="text-slate-300">Session Payout</span>
              <span className="font-semibold text-[#F59E0B]">
                +{runSummary.creditsEarned.toLocaleString()} CR · +
                {runSummary.xpEarned.toLocaleString()} XP
              </span>
            </div>

            {/* Completed Racing Missions & Daily Challenges Collectable Right Here */}
            {(runSummary.completedRacingMissionIds.length > 0 ||
              runSummary.completedDailyChallengeIds.length > 0) && (
              <div className="mt-2.5 sm:mt-3 space-y-1.5 sm:space-y-2 rounded-md border border-[#10B981]/35 bg-[#0A1A14] p-2.5 sm:p-3">
                <p className="text-[11px] sm:text-xs font-semibold text-[#34D399]">
                  Missions &amp; Daily Challenges Completed
                </p>
                {runSummary.completedRacingMissionIds.map((mId) => {
                  const m = getRacingMissionById(mId);
                  if (!m) return null;
                  const claimed = claimedMissionSet.has(m.id);
                  return (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 border-t border-white/8 pt-1.5 sm:pt-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-white truncate">
                          {m.title}
                        </p>
                        <p className="font-mono-tabular text-[10px] sm:text-[11px] text-[#F59E0B]">
                          +{(m.rewardCredits + m.difficultyBonusCredits).toLocaleString()} CR · +{m.rewardXp} XP
                        </p>
                      </div>
                      {claimed ? (
                        <span className="text-[10px] sm:text-[11px] font-medium text-[#34D399] shrink-0">
                          Collected
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onClaimMissionReward(m.id)}
                          className="flex h-7 sm:h-8 items-center gap-1 rounded bg-[#10B981] px-2 sm:px-2.5 text-[10px] sm:text-[11px] font-semibold text-[#04140E] hover:bg-[#34D399] whitespace-nowrap shrink-0"
                        >
                          <Gift className="h-3 w-3" />
                          <span>Collect</span>
                        </button>
                      )}
                    </div>
                  );
                })}

                {runSummary.completedDailyChallengeIds.map((dId) => {
                  const ch = saveData.dailyChallenges.challenges.find(
                    (c) => c.id === dId,
                  );
                  if (!ch) return null;
                  return (
                    <div
                      key={ch.id}
                      className="flex items-center justify-between gap-2 border-t border-white/8 pt-1.5 sm:pt-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-white truncate">
                          Daily: {ch.title}
                        </p>
                        <p className="font-mono-tabular text-[10px] sm:text-[11px] text-[#F59E0B]">
                          +{ch.rewardCredits.toLocaleString()} CR · +{ch.rewardXp} XP
                        </p>
                      </div>
                      {ch.claimed ? (
                        <span className="text-[10px] sm:text-[11px] font-medium text-[#34D399] shrink-0">
                          Collected
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onClaimDailyReward(ch.id)}
                          className="flex h-7 sm:h-8 items-center gap-1 rounded bg-[#10B981] px-2 sm:px-2.5 text-[10px] sm:text-[11px] font-semibold text-[#04140E] hover:bg-[#34D399] whitespace-nowrap shrink-0"
                        >
                          <Gift className="h-3 w-3" />
                          <span>Collect</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Unlocked Bikes Banner */}
            {runSummary.unlockedBikeIds.length > 0 && (
              <div className="mt-2.5 rounded-md border border-[#38BDF8]/40 bg-[#0B1B28] px-3 py-2 text-[11px] sm:text-xs">
                <p className="font-semibold text-[#7DD3FC]">
                  New Superbike Unlocked
                </p>
                <p className="mt-0.5 text-slate-200">
                  {runSummary.unlockedBikeIds
                    .map((id) => getMotorcycleById(id).model)
                    .join(', ')}{' '}
                  added to your Garage.
                </p>
              </div>
            )}

            {/* Unlocked Achievements Banner */}
            {runSummary.unlockedAchievementIds.length > 0 && (
              <div className="mt-2 rounded-md border border-[#10B981]/40 bg-[#0B1F18] px-3 py-2 text-[11px] sm:text-xs">
                <p className="flex items-center gap-1.5 font-semibold text-[#34D399]">
                  <Trophy className="h-3.5 w-3.5" />
                  <span>Achievement Unlocked</span>
                </p>
                <p className="mt-0.5 text-slate-200">
                  {runSummary.unlockedAchievementIds
                    .map(
                      (id) =>
                        ALL_ACHIEVEMENTS.find((a) => a.id === id)?.title ?? id,
                    )
                    .join(' · ')}
                </p>
              </div>
            )}

            <div className="mt-3 sm:mt-5 grid grid-cols-2 gap-2 sm:gap-2.5">
              <button
                type="button"
                onClick={onRestartRun}
                className="h-9 sm:h-11 rounded-md bg-[#E11D48] text-xs sm:text-sm font-semibold text-white hover:bg-[#BE123C]"
              >
                {runSummary.policeChallengeId
                  ? 'Retry Pursuit'
                  : runSummary.missionId
                    ? 'Retry Mission'
                    : 'Ride Again'}
              </button>
              <button
                type="button"
                onClick={
                  runSummary.policeChallengeId
                    ? onOpenPoliceChase
                    : runSummary.missionId
                      ? onOpenCareer
                      : runSummary.completedRacingMissionIds.length > 0 ||
                          runSummary.completedDailyChallengeIds.length > 0
                        ? onOpenMissions
                        : onOpenShowroom
                }
                className="h-9 sm:h-11 rounded-md border border-white/14 bg-[#141A26] text-xs sm:text-sm font-medium text-white hover:bg-[#1E2738]"
              >
                {runSummary.policeChallengeId
                  ? 'Police Chase Hub'
                  : runSummary.missionId
                    ? 'Career Hub'
                    : runSummary.completedRacingMissionIds.length > 0 ||
                        runSummary.completedDailyChallengeIds.length > 0
                      ? 'Missions Hub'
                      : 'Open Garage'}
              </button>
            </div>
            <button
              type="button"
              onClick={onReturnToMenu}
              className="mt-1.5 sm:mt-2.5 h-8 sm:h-9 w-full text-xs font-medium text-slate-400 hover:text-white"
            >
              Return to Main Menu
            </button>
          </div>
        </div>
      )}
    </div>
  );
});
