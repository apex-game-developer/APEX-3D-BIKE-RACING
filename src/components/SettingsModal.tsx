import React, { useEffect, useState } from 'react';
import {
  Activity,
  Camera,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  SlidersHorizontal,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  CameraMode,
  GameSettings,
  GraphicsQuality,
  ResolvedGraphicsTier,
  TimeOfDay,
  WeatherMode,
} from '../types/game';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  effectiveGraphicsTier?: ResolvedGraphicsTier;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

const CAMERA_OPTIONS: { id: CameraMode; label: string }[] = [
  { id: 'chase', label: 'Chase' },
  { id: 'low-chase', label: 'Low' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'first-person', label: 'Cockpit' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  settings,
  effectiveGraphicsTier,
  onUpdateSettings,
  onResetProgress,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false,
  );
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  if (!open) return null;

  const canFullscreen =
    typeof document !== 'undefined' &&
    Boolean(document.documentElement?.requestFullscreen);
  const canVibrate =
    typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

  const handleToggleFullscreen = async () => {
    setFullscreenError(null);
    if (!canFullscreen) {
      setFullscreenError('Fullscreen is managed by your browser.');
      return;
    }
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      setFullscreenError('Fullscreen unavailable in this view.');
    }
  };

  const hornVolume = settings.hornVolume ?? 0.94;
  const environmentVolume = settings.environmentVolume ?? 0.78;
  const controlSensitivity = settings.controlSensitivity ?? 1.0;
  const hudVisible = settings.hudVisible ?? true;
  const vibrationEnabled = settings.vibrationEnabled ?? true;
  const showPerformanceMonitor = Boolean(settings.showPerformanceMonitor);
  const configuredQuality = settings.graphicsQuality ?? 'auto';
  const resolvedTierLabel = effectiveGraphicsTier
    ? effectiveGraphicsTier.charAt(0).toUpperCase() + effectiveGraphicsTier.slice(1)
    : 'High';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 hud-safe-inset"
      role="dialog"
      aria-modal="true"
      aria-label="Game settings"
    >
      <div className="flex max-h-[86dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-white/14 bg-[#0B0F18] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 bg-[#0E1422] px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-[#38BDF8]" />
            <div>
              <h2 className="font-display text-sm font-bold text-white sm:text-lg">
                Settings &amp; System Preferences
              </h2>
              <p className="hidden text-[11px] text-slate-400 sm:block">
                Graphics quality, independent audio channels, handling sensitivity, camera &amp; display
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-white/12 bg-[#141C2B] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Landscape-friendly 2-column scrollable body */}
        <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 sm:grid-cols-2 sm:gap-5 sm:p-5">
          {/* LEFT COLUMN: Audio + Graphics */}
          <div className="space-y-4">
            {/* Audio Controls */}
            <section className="rounded-lg border border-white/10 bg-[#0F1523] p-3.5">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-bold tracking-[0.16em] text-[#38BDF8] uppercase">
                  {settings.muted ? (
                    <VolumeX className="h-3.5 w-3.5 text-[#EF4444]" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                  Audio Mixer
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ muted: !settings.muted })}
                  className={`rounded px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    settings.muted
                      ? 'bg-[#EF4444]/20 text-[#FCA5A5]'
                      : 'bg-[#192337] text-slate-200 hover:bg-[#22304B]'
                  }`}
                >
                  {settings.muted ? 'Muted' : 'Audio On'}
                </button>
              </div>

              <div className="space-y-2.5">
                {(
                  [
                    {
                      key: 'masterVolume',
                      label: 'Master Volume',
                      val: settings.masterVolume,
                    },
                    {
                      key: 'engineVolume',
                      label: 'Engine Audio',
                      val: settings.engineVolume,
                    },
                    {
                      key: 'hornVolume',
                      label: 'Horn Volume',
                      val: hornVolume,
                    },
                    {
                      key: 'musicVolume',
                      label: 'Music Soundtrack',
                      val: settings.musicVolume,
                    },
                    {
                      key: 'environmentVolume',
                      label: 'Environment & Wind',
                      val: environmentVolume,
                    },
                    {
                      key: 'sfxVolume',
                      label: 'SFX, Brakes & Siren',
                      val: settings.sfxVolume,
                    },
                  ] as const
                ).map((slider) => (
                  <label key={slider.key} className="block">
                    <div className="mb-1 flex justify-between text-[11px]">
                      <span className="text-slate-300">{slider.label}</span>
                      <span className="font-mono-tabular text-slate-400">
                        {Math.round(slider.val * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={slider.val}
                      onChange={(e) =>
                        onUpdateSettings({
                          [slider.key]: Number(e.target.value),
                        })
                      }
                      className="apex-slider w-full cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </section>

            {/* Graphics Quality */}
            <section className="rounded-lg border border-white/10 bg-[#0F1523] p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-bold tracking-[0.16em] text-[#38BDF8] uppercase">
                  Graphics Quality
                </span>
                <span className="text-[10px] text-slate-400">
                  {configuredQuality === 'auto'
                    ? `Active: ${resolvedTierLabel} (adaptive)`
                    : 'Full bike geometry on all tiers'}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1 rounded-md bg-[#0A0E17] p-1">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'low', label: 'Low' },
                    { id: 'medium', label: 'Medium' },
                    { id: 'high', label: 'High' },
                    { id: 'ultra', label: 'Ultra' },
                  ] as { id: GraphicsQuality; label: string }[]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ graphicsQuality: opt.id })}
                    className={`rounded py-1.5 text-xs font-semibold transition-colors ${
                      configuredQuality === opt.id
                        ? 'bg-[#2563EB] text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Time of Day & Weather */}
              <div className="mt-3 space-y-2.5 border-t border-white/8 pt-3">
                <div>
                  <span className="block text-[11px] text-slate-400">
                    Time of Day
                  </span>
                  <div className="mt-1 grid grid-cols-4 gap-1 rounded bg-[#0A0E17] p-1">
                    {(
                      [
                        { id: 'morning', label: 'Morning' },
                        { id: 'afternoon', label: 'Day' },
                        { id: 'sunset', label: 'Sunset' },
                        { id: 'night', label: 'Night' },
                      ] as { id: TimeOfDay; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ timeOfDay: opt.id })}
                        className={`rounded py-1 text-[11px] font-medium transition-colors ${
                          settings.timeOfDay === opt.id
                            ? 'bg-[#1D2A42] text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] text-slate-400">
                    Weather Conditions
                  </span>
                  <div className="mt-1 grid grid-cols-4 gap-1 rounded bg-[#0A0E17] p-1">
                    {(
                      [
                        { id: 'clear', label: 'Clear' },
                        { id: 'wet', label: 'Wet' },
                        { id: 'rain', label: 'Rain' },
                        { id: 'fog', label: 'Fog' },
                      ] as { id: WeatherMode; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ weather: opt.id })}
                        className={`rounded py-1 text-[11px] font-medium transition-colors ${
                          settings.weather === opt.id
                            ? 'bg-[#1D2A42] text-[#38BDF8]'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT COLUMN: Gameplay, Camera, Display & Save */}
          <div className="space-y-4">
            {/* Gameplay & Handling */}
            <section className="rounded-lg border border-white/10 bg-[#0F1523] p-3.5 space-y-3">
              <span className="block text-[11px] font-bold tracking-[0.16em] text-[#38BDF8] uppercase">
                Gameplay &amp; Controls
              </span>

              {/* Control Sensitivity */}
              <label className="block">
                <div className="mb-1 flex justify-between text-[11px]">
                  <span className="text-slate-300">Steering Sensitivity</span>
                  <span className="font-mono-tabular text-white">
                    {Math.round(controlSensitivity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.6}
                  max={1.6}
                  step={0.05}
                  value={controlSensitivity}
                  onChange={(e) =>
                    onUpdateSettings({
                      controlSensitivity: Number(e.target.value),
                    })
                  }
                  className="apex-slider w-full cursor-pointer"
                />
                <div className="mt-0.5 flex justify-between text-[10px] text-slate-500">
                  <span>Smooth (60%)</span>
                  <span>Balanced (100%)</span>
                  <span>Razor (160%)</span>
                </div>
              </label>

              {/* Camera Selection */}
              <div>
                <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
                  <Camera className="h-3 w-3 text-[#38BDF8]" />
                  Camera View
                </span>
                <div className="mt-1 grid grid-cols-5 gap-1 rounded bg-[#0A0E17] p-1">
                  {CAMERA_OPTIONS.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => onUpdateSettings({ cameraMode: cam.id })}
                      className={`rounded py-1 text-[11px] font-medium transition-colors ${
                        settings.cameraMode === cam.id
                          ? 'bg-[#2563EB] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {cam.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Units & Transmission */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <span className="block text-[11px] text-slate-400">
                    Speed Units
                  </span>
                  <div className="mt-1 grid grid-cols-2 gap-1 rounded bg-[#0A0E17] p-1">
                    {(['kmh', 'mph'] as const).map((unit) => (
                      <button
                        key={unit}
                        type="button"
                        onClick={() => onUpdateSettings({ units: unit })}
                        className={`rounded py-1 text-[11px] font-semibold uppercase ${
                          settings.units === unit
                            ? 'bg-[#1D2A42] text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {unit === 'kmh' ? 'KM/H' : 'MPH'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-[11px] text-slate-400">
                    Transmission
                  </span>
                  <div className="mt-1 grid grid-cols-2 gap-1 rounded bg-[#0A0E17] p-1">
                    {[
                      { val: true, label: 'Auto' },
                      { val: false, label: 'Manual' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ autoTransmission: opt.val })
                        }
                        className={`rounded py-1 text-[11px] font-semibold ${
                          settings.autoTransmission === opt.val
                            ? 'bg-[#1D2A42] text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Display, HUD, Touch & Haptics */}
            <section className="rounded-lg border border-white/10 bg-[#0F1523] p-3.5 space-y-2.5">
              <span className="block text-[11px] font-bold tracking-[0.16em] text-[#38BDF8] uppercase">
                Display &amp; Interface
              </span>

              {/* HUD Visibility */}
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-white">
                    HUD Visibility
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Show telemetry &amp; controls during rides
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ hudVisible: !hudVisible })}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    hudVisible
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#182032] text-slate-300'
                  }`}
                >
                  {hudVisible ? (
                    <Eye className="h-3.5 w-3.5" />
                  ) : (
                    <EyeOff className="h-3.5 w-3.5" />
                  )}
                  <span>{hudVisible ? 'Visible' : 'Hidden'}</span>
                </button>
              </div>

              {/* Fullscreen Toggle */}
              <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                <div>
                  <p className="text-xs font-medium text-white">
                    Fullscreen Mode
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {fullscreenError ?? 'Expand to full landscape viewport'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleFullscreen()}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    isFullscreen
                      ? 'bg-[#E11D48] text-white'
                      : 'bg-[#182032] text-slate-200 hover:bg-[#22304B]'
                  }`}
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                  <span>{isFullscreen ? 'Exit' : 'Enter'}</span>
                </button>
              </div>

              {/* On-Screen Touch Controls */}
              <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                <div>
                  <p className="text-xs font-medium text-white">
                    Touch Controls
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Dual-thumb steering, wheelie, horn, lights &amp; NOS
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      showTouchControls: !settings.showTouchControls,
                    })
                  }
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    settings.showTouchControls
                      ? 'bg-[#E11D48] text-white'
                      : 'bg-[#182032] text-slate-300'
                  }`}
                >
                  {settings.showTouchControls ? 'On' : 'Off'}
                </button>
              </div>

              {/* Vibration / Haptics */}
              <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <Smartphone className="h-3.5 w-3.5 text-slate-400" />
                    Vibration Feedback
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {canVibrate
                      ? 'Haptic pulse on near-miss, shifts & impacts'
                      : 'Supported on mobile devices with vibration'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ vibrationEnabled: !vibrationEnabled })
                  }
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    vibrationEnabled
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#182032] text-slate-300'
                  }`}
                >
                  {vibrationEnabled ? 'On' : 'Off'}
                </button>
              </div>

              {/* Optional Performance Monitor */}
              <div className="flex items-center justify-between gap-3 border-t border-white/8 pt-2.5">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-white">
                    <Activity className="h-3.5 w-3.5 text-[#38BDF8]" />
                    Performance Monitor
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Show live FPS, frame time, resolution &amp; draw calls
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      showPerformanceMonitor: !showPerformanceMonitor,
                    })
                  }
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    showPerformanceMonitor
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#182032] text-slate-300'
                  }`}
                >
                  {showPerformanceMonitor ? 'On' : 'Off'}
                </button>
              </div>
            </section>

            {/* Save Data Reset */}
            <section className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0F1523] p-3.5">
              <div>
                <p className="text-xs font-medium text-slate-200">
                  Career Save Data
                </p>
                <p className="text-[10px] text-slate-400">
                  Reset credits, unlocks, missions &amp; achievements
                </p>
              </div>
              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="rounded-md border border-white/14 px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:border-[#EF4444]/60 hover:text-[#FCA5A5]"
                >
                  Reset Save
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded px-2 py-1.5 text-xs text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmReset(false);
                    }}
                    className="rounded bg-[#EF4444] px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Confirm
                  </button>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
