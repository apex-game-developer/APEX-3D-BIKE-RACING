import React, { useMemo, useState } from 'react';
import {
  Award,
  Car,
  ChevronRight,
  CloudFog,
  CloudRain,
  Compass,
  Crown,
  Droplets,
  Flame,
  Gauge,
  Globe2,
  Infinity as InfinityIcon,
  LayoutGrid,
  Play,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Target,
  Timer,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Warehouse,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  ENVIRONMENT_DATABASE,
  getEnvironmentInfo,
} from '../data/careerDatabase';
import {
  ALL_GAME_MODES,
  getGameModeMeta,
  type GameModeMeta,
} from '../data/gameModesDatabase';
import {
  MOTORCYCLE_DATABASE,
  getEffectivePerformance,
  getMotorcycleById,
} from '../data/motorcycleDatabase';
import { useResponsiveHudLayout } from '../hooks/useResponsiveHudLayout';
import { countUnclaimedRewards } from '../missions/MissionProgressEngine';
import type {
  EnvironmentId,
  GameMode,
  ProgressionSaveData,
  TimeOfDay,
  WeatherMode,
} from '../types/game';

interface MainMenuProps {
  saveData: ProgressionSaveData;
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  onStartRace: (mode: GameMode) => void;
  onOpenModes: () => void;
  onOpenProfile: () => void;
  onOpenPoliceChase: () => void;
  onOpenMissions: (tab?: 'missions' | 'daily' | 'achievements') => void;
  onOpenCareer: () => void;
  onOpenShowroom: (tab?: 'catalog' | 'liveries' | 'customize' | 'upgrades') => void;
  onOpenSettings: () => void;
  onToggleMute: () => void;
  onChangeEnvironment: (envId: EnvironmentId) => void;
  onChangeTimeOfDay: (time: TimeOfDay) => void;
  onChangeWeather: (weather: WeatherMode) => void;
}

const TIME_OPTIONS: { id: TimeOfDay; label: string }[] = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Day' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
];

const WEATHER_OPTIONS: { id: WeatherMode; label: string }[] = [
  { id: 'clear', label: 'Clear' },
  { id: 'wet', label: 'Wet' },
  { id: 'rain', label: 'Rain' },
  { id: 'fog', label: 'Fog' },
];

function getModeIcon(mode: GameMode, className: string): React.ReactNode {
  switch (mode) {
    case 'free-ride':
      return <Compass className={className} />;
    case 'quick-race':
      return <Zap className={className} />;
    case 'career':
      return <Trophy className={className} />;
    case 'championship':
      return <Crown className={className} />;
    case 'endless-highway':
      return <InfinityIcon className={className} />;
    case 'time-trial':
      return <Timer className={className} />;
    case 'traffic-challenge':
      return <Gauge className={className} />;
    case 'wheelie-challenge':
      return <Flame className={className} />;
    case 'police-chase':
      return <ShieldAlert className={className} />;
    default:
      return <Zap className={className} />;
  }
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  selectedMode,
  onSelectMode,
  onStartRace,
  onOpenModes,
  onOpenProfile,
  onOpenPoliceChase,
  onOpenMissions,
  onOpenCareer,
  onOpenShowroom,
  onOpenSettings,
  onToggleMute,
  onChangeEnvironment,
  onChangeTimeOfDay,
  onChangeWeather,
}) => {
  const [worldDrawerOpen, setWorldDrawerOpen] = useState(false);
  const layout = useResponsiveHudLayout();
  const isCompactHeight = layout.height <= 460;
  const isVeryCompact = layout.height <= 385;

  const activeBike = getMotorcycleById(saveData.selectedBikeId);
  const activeUpgrades = saveData.upgrades[activeBike.id];
  const perf = getEffectivePerformance(activeBike, activeUpgrades);
  const unitFactor = saveData.settings.units === 'mph' ? 0.621371 : 1;
  const unitLabel = saveData.settings.units === 'mph' ? 'mph' : 'km/h';
  const topSpeedDisplay = Math.round(perf.topSpeedKmh * unitFactor);

  const activeModeMeta: GameModeMeta = useMemo(
    () => getGameModeMeta(selectedMode),
    [selectedMode],
  );
  const activeEnvInfo = getEnvironmentInfo(saveData.settings.environmentId);
  const unclaimedRewards = countUnclaimedRewards(saveData);
  const hasPlayedBefore =
    saveData.records.totalDistanceKm > 0 || saveData.records.bestTopSpeedKmh > 0;

  const handlePrimaryPlay = () => {
    if (selectedMode === 'career') {
      onOpenCareer();
      return;
    }
    if (selectedMode === 'police-chase') {
      onOpenPoliceChase();
      return;
    }
    onStartRace(selectedMode);
  };

  const handleModeCardClick = (meta: GameModeMeta) => {
    if (meta.id === selectedMode) {
      // Clicking the already-selected mode launches it directly
      if (meta.id === 'career') onOpenCareer();
      else if (meta.id === 'police-chase') onOpenPoliceChase();
      else onStartRace(meta.id);
      return;
    }
    onSelectMode(meta.id);
  };

  const envShortName =
    saveData.settings.environmentId === 'metropolitan'
      ? 'Metro'
      : saveData.settings.environmentId === 'neon-night'
        ? 'Neon'
        : saveData.settings.environmentId === 'mountain'
          ? 'Alpine'
          : saveData.settings.environmentId === 'desert'
            ? 'Desert'
            : saveData.settings.environmentId === 'coastal'
              ? 'Coastal'
              : saveData.settings.environmentId === 'rainy-urban'
                ? 'Storm'
                : 'Future';

  return (
    <div
      data-menu-layout="landscape-v1"
      className="pointer-events-none fixed inset-0 z-20 flex h-dvh w-dvw flex-col justify-between overflow-hidden hud-safe-inset"
    >
      {/* Directional dark metallic scrim on left & bottom keeping live 3D motorcycle showcase clear */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(6, 10, 18, 0.9) 0%, rgba(6, 10, 18, 0.62) 34%, rgba(6, 10, 18, 0.08) 60%, rgba(6, 10, 18, 0.16) 100%), linear-gradient(180deg, rgba(6, 10, 18, 0.78) 0%, rgba(6, 10, 18, 0) 20%, rgba(6, 10, 18, 0) 64%, rgba(6, 10, 18, 0.88) 100%)',
        }}
      />

      {/* A. TOP HEADER BAR */}
      <header className="pointer-events-auto relative z-20 flex shrink-0 items-center justify-between gap-2 sm:gap-4">
        {/* Brand Logo & Subtitle */}
        <div className="min-w-0 shrink-0">
          <div className="flex items-baseline gap-2">
            <span
              className={`font-display font-extrabold tracking-tight text-white uppercase whitespace-nowrap ${
                isCompactHeight ? 'text-sm sm:text-base' : 'text-lg sm:text-xl'
              }`}
            >
              APEX VELOCITY 3D
            </span>
            <span
              className={`hidden font-semibold tracking-[0.2em] text-[#38BDF8] uppercase whitespace-nowrap sm:inline ${
                isCompactHeight ? 'text-[9px]' : 'text-[11px]'
              }`}
            >
              SUPERBIKE LEGENDS
            </span>
          </div>
          <p className="text-[9px] font-semibold tracking-[0.18em] text-[#38BDF8] uppercase sm:hidden">
            SUPERBIKE LEGENDS
          </p>
        </div>

        {/* Right Utility Cluster: Profile, World/Weather, Sound, Settings */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Player Profile Bar */}
          <button
            type="button"
            onClick={onOpenProfile}
            className={`hud-glass-panel flex items-center gap-2 rounded-md text-slate-200 transition-colors hover:border-[#38BDF8]/60 hover:text-white whitespace-nowrap ${
              isCompactHeight ? 'h-8 px-2.5 text-[11px]' : 'h-9 px-3 text-xs'
            }`}
          >
            <User className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" />
            <span className="max-w-[92px] truncate font-semibold text-white">
              {saveData.riderName}
            </span>
            <span className="hidden text-slate-500 md:inline">·</span>
            <span className="hidden font-mono-tabular text-slate-300 md:inline">
              Lvl {saveData.level}
            </span>
            <span className="text-slate-500">·</span>
            <span className="font-mono-tabular font-semibold text-[#FBBF24]">
              {saveData.credits.toLocaleString()} CR
            </span>
          </button>

          {/* Environment / Time / Weather Selector Trigger */}
          <button
            type="button"
            onClick={() => setWorldDrawerOpen((prev) => !prev)}
            aria-expanded={worldDrawerOpen}
            aria-label="Select highway environment and weather"
            className={`hud-glass-panel flex items-center gap-1.5 rounded-md text-slate-200 transition-colors hover:border-[#38BDF8]/60 hover:text-white whitespace-nowrap ${
              worldDrawerOpen ? 'border-[#38BDF8] text-white' : ''
            } ${isCompactHeight ? 'h-8 px-2.5 text-[11px]' : 'h-9 px-3 text-xs'}`}
          >
            <Globe2 className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" />
            <span className="font-medium">{envShortName}</span>
            <span className="hidden text-slate-400 lg:inline capitalize">
              · {saveData.settings.timeOfDay} · {saveData.settings.weather}
            </span>
          </button>

          {/* Audio Mute Toggle */}
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={saveData.settings.muted ? 'Unmute audio' : 'Mute audio'}
            className={`hud-glass-panel flex items-center justify-center rounded-md text-slate-200 transition-colors hover:border-[#38BDF8]/60 hover:text-white ${
              isCompactHeight ? 'h-8 w-8' : 'h-9 w-9'
            }`}
          >
            {saveData.settings.muted ? (
              <VolumeX className="h-3.5 w-3.5 text-[#EF4444]" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#38BDF8]" />
            )}
          </button>

          {/* Settings Button */}
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open settings"
            className={`hud-glass-panel flex items-center gap-1.5 rounded-md text-slate-200 transition-colors hover:border-[#38BDF8]/60 hover:text-white whitespace-nowrap ${
              isCompactHeight ? 'h-8 px-2.5 text-[11px]' : 'h-9 px-3 text-xs'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span className="hidden sm:inline font-medium">Settings</span>
          </button>
        </div>

        {/* World / Time / Weather Floating Popover */}
        {worldDrawerOpen && (
          <div className="absolute top-full right-0 z-30 mt-2 w-[310px] sm:w-[390px] rounded-xl border border-white/15 bg-[#0A101B]/98 p-3 text-xs shadow-2xl">
            <div className="mb-2 flex items-center justify-between border-b border-white/10 pb-1.5">
              <span className="text-[10px] font-bold tracking-[0.18em] text-[#38BDF8] uppercase">
                Highway Corridor · {activeEnvInfo.name}
              </span>
              <button
                type="button"
                onClick={() => setWorldDrawerOpen(false)}
                aria-label="Close corridor picker"
                className="text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {ENVIRONMENT_DATABASE.map((env) => {
                const active = saveData.settings.environmentId === env.id;
                const label =
                  env.id === 'metropolitan'
                    ? 'Metro'
                    : env.id === 'neon-night'
                      ? 'Neon'
                      : env.id === 'mountain'
                        ? 'Alpine'
                        : env.id === 'desert'
                          ? 'Desert'
                          : env.id === 'coastal'
                            ? 'Coastal'
                            : env.id === 'rainy-urban'
                              ? 'Storm'
                              : 'Future';
                return (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => onChangeEnvironment(env.id)}
                    className={`rounded px-2 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[#121A2B] text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <div>
                <span className="mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                  Time of Day
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {TIME_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeTimeOfDay(opt.id)}
                      className={`rounded py-1 text-[10px] font-semibold transition-colors ${
                        saveData.settings.timeOfDay === opt.id
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#121A2B] text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mb-1 block text-[10px] uppercase tracking-wider text-slate-400">
                  Weather
                </span>
                <div className="grid grid-cols-2 gap-1">
                  {WEATHER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeWeather(opt.id)}
                      className={`flex items-center justify-center gap-1 rounded py-1 text-[10px] font-semibold transition-colors ${
                        saveData.settings.weather === opt.id
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#121A2B] text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.id === 'clear' ? (
                        <Sun className="h-2.5 w-2.5" />
                      ) : opt.id === 'wet' ? (
                        <Droplets className="h-2.5 w-2.5" />
                      ) : opt.id === 'rain' ? (
                        <CloudRain className="h-2.5 w-2.5" />
                      ) : (
                        <CloudFog className="h-2.5 w-2.5" />
                      )}
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* B. MAIN SHOWCASE AREA (Left Editorial Lockup + Open Center-Right 3D Motorcycle Stage) */}
      <main className="relative z-10 flex min-h-0 flex-1 items-center justify-between gap-4 py-1 sm:py-2">
        <div
          className={`pointer-events-auto flex flex-col justify-center ${
            isVeryCompact
              ? 'max-w-[270px]'
              : isCompactHeight
                ? 'max-w-[310px]'
                : 'max-w-[420px]'
          }`}
        >
          {/* Equipped Superbike Spec Eyebrow */}
          <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.14em] text-[#38BDF8] uppercase sm:text-xs">
            <span className="truncate">{activeBike.model}</span>
            <span className="text-slate-500">·</span>
            <span className="font-mono-tabular text-slate-200 whitespace-nowrap">
              {perf.horsepower} HP
            </span>
            <span className="text-slate-500">·</span>
            <span className="font-mono-tabular text-slate-200 whitespace-nowrap">
              {topSpeedDisplay} {unitLabel}
            </span>
          </div>

          {/* Hero Title */}
          <h1
            className={`font-display font-extrabold tracking-tight text-white uppercase leading-[1.02] ${
              isVeryCompact
                ? 'mt-1 text-xl'
                : isCompactHeight
                  ? 'mt-1 text-2xl sm:text-3xl'
                  : 'mt-2 text-4xl lg:text-5xl'
            }`}
          >
            OWN EVERY HORIZON
          </h1>

          {/* Short Mode Description */}
          <p
            className={`text-slate-300 leading-snug line-clamp-2 ${
              isVeryCompact
                ? 'mt-1 text-[11px]'
                : isCompactHeight
                  ? 'mt-1.5 text-xs'
                  : 'mt-2.5 text-sm'
            }`}
          >
            {activeModeMeta.description}
          </p>

          {/* Prominent PLAY / CONTINUE Action + All Modes Grid Button */}
          <div
            className={`flex items-center gap-2 ${
              isVeryCompact ? 'mt-2' : isCompactHeight ? 'mt-2.5' : 'mt-5'
            }`}
          >
            <button
              type="button"
              onClick={handlePrimaryPlay}
              className={`flex items-center justify-center gap-2 rounded-lg bg-[#E11D48] font-display font-bold tracking-wider text-white uppercase shadow-lg shadow-[#E11D48]/30 transition-colors hover:bg-[#BE123C] whitespace-nowrap ${
                isVeryCompact
                  ? 'h-9 px-4 text-xs'
                  : isCompactHeight
                    ? 'h-10 px-5 text-xs'
                    : 'h-12 px-7 text-sm'
              }`}
            >
              <Play className="h-4 w-4 fill-current shrink-0" />
              <span>
                {hasPlayedBefore ? 'CONTINUE' : 'PLAY'} · {activeModeMeta.title}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenModes}
              aria-label="View all 9 game modes"
              className={`hud-glass-panel flex items-center justify-center gap-1.5 rounded-lg font-semibold text-slate-200 transition-colors hover:border-[#38BDF8] hover:text-white whitespace-nowrap ${
                isVeryCompact
                  ? 'h-9 px-2.5 text-[11px]'
                  : isCompactHeight
                    ? 'h-10 px-3 text-xs'
                    : 'h-12 px-4 text-xs'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5 text-[#38BDF8] shrink-0" />
              <span className="hidden sm:inline">All Modes</span>
            </button>
          </div>
        </div>

        {/* Compact Right-Edge Equipped Bike Tag (keeps center 3D bike completely unobstructed) */}
        <button
          type="button"
          onClick={() => onOpenShowroom('catalog')}
          className="pointer-events-auto hidden self-start md:flex flex-col items-end rounded-lg border border-white/12 bg-[#080E1A]/82 px-3 py-2 text-right transition-colors hover:border-[#38BDF8]/60"
        >
          <span className="text-[10px] font-semibold tracking-[0.16em] text-[#38BDF8] uppercase">
            {activeBike.bikeClass} · {activeBike.manufacturer}
          </span>
          <span className="font-display text-sm font-bold text-white">
            {activeBike.model}
          </span>
          <span className="mt-0.5 text-[11px] font-mono-tabular text-slate-300">
            {saveData.unlockedBikeIds.length}/{MOTORCYCLE_DATABASE.length} Bikes Unlocked
          </span>
        </button>
      </main>

      {/* C + D. BOTTOM SECTION: All 9 Game Modes Strip + 6-Item Bottom Navigation Bar */}
      <footer className="pointer-events-auto relative z-20 flex shrink-0 flex-col gap-1.5 sm:gap-2">
        {/* C. Horizontal 9-Mode Selection Strip */}
        <div
          role="listbox"
          aria-label="Game Modes"
          className="flex items-stretch gap-1.5 overflow-x-auto pb-0.5 sm:gap-2"
        >
          {ALL_GAME_MODES.map((meta) => {
            const isSelected = meta.id === selectedMode;
            return (
              <button
                key={meta.id}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => handleModeCardClick(meta)}
                className={`group flex shrink-0 flex-col justify-between rounded-lg border text-left transition-colors ${
                  isVeryCompact
                    ? 'w-[126px] px-2.5 py-1.5'
                    : isCompactHeight
                      ? 'w-[144px] px-2.5 py-1.5'
                      : 'w-[162px] px-3 py-2'
                } ${
                  isSelected
                    ? 'border-[#38BDF8] bg-[#0B2038]/94 text-white'
                    : 'border-white/12 bg-[#080D17]/88 text-slate-300 hover:border-white/28 hover:bg-[#0E1626]/94 hover:text-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    style={{ color: isSelected ? '#38BDF8' : meta.accentHex }}
                    className="shrink-0"
                  >
                    {getModeIcon(
                      meta.id,
                      isVeryCompact ? 'h-3.5 w-3.5' : 'h-4 w-4',
                    )}
                  </span>
                  <span
                    className={`font-mono-tabular text-[9px] font-semibold uppercase tracking-wider truncate ${
                      isSelected ? 'text-[#38BDF8]' : 'text-slate-500'
                    }`}
                  >
                    {isSelected
                      ? 'Selected'
                      : meta.timeLimitSec
                        ? `${meta.timeLimitSec}s`
                        : meta.hubRoute === 'career'
                          ? '6 Ch'
                          : meta.hubRoute === 'police-chase'
                            ? 'Pursuit'
                            : 'Open'}
                  </span>
                </div>
                <div className="mt-1">
                  <p
                    className={`font-display font-bold leading-tight truncate text-white ${
                      isVeryCompact ? 'text-[11px]' : 'text-xs'
                    }`}
                  >
                    {meta.title}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-slate-400">
                    {meta.tagline}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* D. Bottom 6-Item Navigation Bar */}
        <nav
          aria-label="Primary game navigation"
          className="hud-glass-panel grid grid-cols-6 gap-1 rounded-lg p-1"
        >
          {(
            [
              {
                id: 'garage',
                label: 'Garage',
                icon: <Warehouse className="h-3.5 w-3.5 shrink-0" />,
                onClick: () => onOpenShowroom('customize'),
                accent: false,
                badge: null as string | null,
              },
              {
                id: 'collection',
                label: 'Bike Collection',
                shortLabel: 'Bikes',
                icon: <Car className="h-3.5 w-3.5 shrink-0" />,
                onClick: () => onOpenShowroom('catalog'),
                accent: false,
                badge: `${saveData.unlockedBikeIds.length}/${MOTORCYCLE_DATABASE.length}`,
              },
              {
                id: 'upgrades',
                label: 'Upgrades',
                icon: <Wrench className="h-3.5 w-3.5 shrink-0" />,
                onClick: () => onOpenShowroom('upgrades'),
                accent: false,
                badge: null as string | null,
              },
              {
                id: 'missions',
                label: 'Missions',
                icon: <Target className="h-3.5 w-3.5 shrink-0" />,
                onClick: () => onOpenMissions('missions'),
                accent: unclaimedRewards > 0,
                badge: unclaimedRewards > 0 ? `${unclaimedRewards}` : null,
              },
              {
                id: 'achievements',
                label: 'Achievements',
                shortLabel: 'Awards',
                icon: <Award className="h-3.5 w-3.5 shrink-0" />,
                onClick: () => onOpenMissions('achievements'),
                accent: false,
                badge: `${saveData.unlockedAchievementIds.length}`,
              },
              {
                id: 'profile',
                label: 'Profile',
                icon: <User className="h-3.5 w-3.5 shrink-0" />,
                onClick: onOpenProfile,
                accent: false,
                badge: `L${saveData.level}`,
              },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className={`flex items-center justify-center gap-1.5 rounded-md font-medium transition-colors whitespace-nowrap ${
                isCompactHeight ? 'h-8 px-1.5 text-[11px]' : 'h-9 px-2.5 text-xs'
              } ${
                item.accent
                  ? 'bg-[#E11D48]/20 text-white hover:bg-[#E11D48]/35'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className={item.accent ? 'text-[#FB7185]' : 'text-[#38BDF8]'}>
                {item.icon}
              </span>
              <span className="truncate">
                {'shortLabel' in item ? (
                  <>
                    <span className="sm:hidden">{item.shortLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </>
                ) : (
                  item.label
                )}
              </span>
              {item.badge && (
                <span
                  className={`hidden font-mono-tabular text-[10px] lg:inline ${
                    item.accent ? 'font-bold text-[#FB7185]' : 'text-slate-400'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </nav>
      </footer>
    </div>
  );
};
