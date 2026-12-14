import React from 'react';
import {
  ArrowLeft,
  ChevronRight,
  CloudFog,
  CloudRain,
  Compass,
  Crown,
  Droplets,
  Flame,
  Gauge,
  Infinity as InfinityIcon,
  Moon,
  ShieldAlert,
  Sun,
  Sunrise,
  Sunset,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import { ENVIRONMENT_DATABASE } from '../data/careerDatabase';
import { ALL_GAME_MODES, type GameModeMeta } from '../data/gameModesDatabase';
import { getMotorcycleById } from '../data/motorcycleDatabase';
import type {
  EnvironmentId,
  GameMode,
  ProgressionSaveData,
  TimeOfDay,
  WeatherMode,
} from '../types/game';

interface GameModeSelectorProps {
  progression: ProgressionSaveData;
  onBack: () => void;
  onSelectMode: (mode: GameMode) => void;
  onOpenCareer: () => void;
  onOpenPoliceChase: () => void;
  onSelectEnvironment: (envId: EnvironmentId) => void;
  onSelectTimeOfDay: (time: TimeOfDay) => void;
  onSelectWeather: (weather: WeatherMode) => void;
}

const TIME_OPTIONS: { id: TimeOfDay; label: string; icon: React.ReactNode }[] = [
  { id: 'morning', label: 'Morning', icon: <Sunrise className="h-3.5 w-3.5" /> },
  { id: 'afternoon', label: 'Afternoon', icon: <Sun className="h-3.5 w-3.5" /> },
  { id: 'sunset', label: 'Sunset', icon: <Sunset className="h-3.5 w-3.5" /> },
  { id: 'night', label: 'Night', icon: <Moon className="h-3.5 w-3.5" /> },
];

const WEATHER_OPTIONS: { id: WeatherMode; label: string; icon: React.ReactNode }[] = [
  { id: 'clear', label: 'Clear', icon: <Sun className="h-3.5 w-3.5" /> },
  { id: 'wet', label: 'Wet', icon: <Droplets className="h-3.5 w-3.5" /> },
  { id: 'rain', label: 'Rain', icon: <CloudRain className="h-3.5 w-3.5" /> },
  { id: 'fog', label: 'Fog', icon: <CloudFog className="h-3.5 w-3.5" /> },
];

function getModeIcon(mode: GameMode): React.ReactNode {
  switch (mode) {
    case 'free-ride':
      return <Compass className="h-5 w-5" />;
    case 'career':
      return <Trophy className="h-5 w-5" />;
    case 'championship':
      return <Crown className="h-5 w-5" />;
    case 'quick-race':
      return <Zap className="h-5 w-5" />;
    case 'endless-highway':
      return <InfinityIcon className="h-5 w-5" />;
    case 'time-trial':
      return <Timer className="h-5 w-5" />;
    case 'traffic-challenge':
      return <Gauge className="h-5 w-5" />;
    case 'wheelie-challenge':
      return <Flame className="h-5 w-5" />;
    case 'police-chase':
      return <ShieldAlert className="h-5 w-5" />;
    default:
      return <Zap className="h-5 w-5" />;
  }
}

export const GameModeSelector: React.FC<GameModeSelectorProps> = ({
  progression,
  onBack,
  onSelectMode,
  onOpenCareer,
  onOpenPoliceChase,
  onSelectEnvironment,
  onSelectTimeOfDay,
  onSelectWeather,
}) => {
  const activeBike = getMotorcycleById(progression.selectedBikeId);
  const { environmentId, timeOfDay, weather } = progression.settings;

  const handleLaunchMode = (meta: GameModeMeta) => {
    if (meta.id === 'career') {
      onOpenCareer();
      return;
    }
    if (meta.id === 'police-chase') {
      onOpenPoliceChase();
      return;
    }
    onSelectMode(meta.id);
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between bg-gradient-to-b from-[#060911]/92 via-[#090D16]/82 to-[#060911]/95 text-white overflow-y-auto">
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#080B13]/90 px-5 py-4 md:px-10">
        <div className="flex items-center gap-4">
          <button
            onClick={onBack}
            className="flex items-center gap-2 rounded-lg border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold uppercase tracking-wider text-slate-200 transition hover:border-amber-400/60 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            Menu
          </button>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.26em] text-amber-400">
              Apex Velocity 3D
            </div>
            <h1 className="font-display text-2xl font-black uppercase tracking-tight text-white md:text-3xl">
              Select Racing Mode
            </h1>
          </div>
        </div>

        {/* Equipped Bike Strip */}
        <div className="flex items-center gap-4 rounded-xl border border-amber-500/25 bg-[#0E1320] px-4 py-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              Equipped Machine
            </div>
            <div className="text-sm font-black uppercase tracking-wide text-white">
              {activeBike.model}
            </div>
          </div>
          <div className="h-7 w-px bg-white/10" />
          <div className="text-right font-mono">
            <div className="text-[10px] uppercase tracking-wider text-amber-400">
              {activeBike.bikeClass}
            </div>
            <div className="text-xs font-bold text-sky-300">
              {activeBike.topSpeedKmh} KM/H
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-5 px-5 py-5 md:px-10">
        {/* Corridor, Time & Weather Quick Config Bar */}
        <section className="rounded-xl border border-white/10 bg-[#0C111C]/95 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            {/* Corridor selector */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400 mr-1">
                Corridor
              </span>
              {ENVIRONMENT_DATABASE.map((env) => {
                const selected = env.id === environmentId;
                return (
                  <button
                    key={env.id}
                    onClick={() => onSelectEnvironment(env.id)}
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-bold uppercase tracking-wider transition cursor-pointer ${
                      selected
                        ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                        : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {env.name.split(' ')[0]}
                  </button>
                );
              })}
            </div>

            {/* Time & Weather compact selectors */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#070A12] p-1">
                {TIME_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => onSelectTimeOfDay(t.id)}
                    className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition cursor-pointer ${
                      timeOfDay === t.id
                        ? 'bg-sky-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {t.icon}
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#070A12] p-1">
                {WEATHER_OPTIONS.map((w) => (
                  <button
                    key={w.id}
                    onClick={() => onSelectWeather(w.id)}
                    className={`flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition cursor-pointer ${
                      weather === w.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {w.icon}
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 9-Mode Responsive Landscape Grid */}
        <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_GAME_MODES.map((meta) => (
            <button
              key={meta.id}
              onClick={() => handleLaunchMode(meta)}
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-white/12 bg-[#0C111C]/95 p-5 text-left transition duration-200 hover:-translate-y-0.5 hover:border-amber-400/60 hover:bg-[#111827] cursor-pointer"
            >
              {/* Top color accent bar */}
              <div
                className="absolute inset-x-0 top-0 h-1 transition-opacity group-hover:opacity-100 opacity-85"
                style={{ backgroundColor: meta.accentHex }}
              />

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/5"
                    style={{ color: meta.accentHex }}
                  >
                    {getModeIcon(meta.id)}
                  </div>
                  <span className="rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-300">
                    {meta.hubRoute === 'career'
                      ? '6 Chapters'
                      : meta.hubRoute === 'police-chase'
                        ? '5 Wanted'
                        : meta.timeLimitSec
                          ? `${meta.timeLimitSec}s Timed`
                          : 'Unlimited'}
                  </span>
                </div>

                <h2 className="font-display text-lg font-black uppercase tracking-wide text-white group-hover:text-amber-300 transition-colors">
                  {meta.title}
                </h2>
                <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-wider text-sky-400">
                  {meta.tagline}
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                  {meta.description}
                </p>
              </div>

              <div className="mt-5 space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="uppercase tracking-wider text-slate-400">
                    Objective
                  </span>
                  <span className="font-bold text-slate-100">
                    {meta.objectiveSummary}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="uppercase tracking-wider text-slate-400">
                    Payout
                  </span>
                  <span className="font-mono font-bold text-amber-400">
                    {meta.rewardProfile}
                  </span>
                </div>

                <div className="mt-2 flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition group-hover:bg-amber-500 group-hover:text-slate-950">
                  <span>
                    {meta.id === 'career'
                      ? 'Open Championships'
                      : meta.id === 'police-chase'
                        ? 'Open Pursuit Hub'
                        : 'Start Ride'}
                  </span>
                  <ChevronRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
            </button>
          ))}
        </section>
      </main>
    </div>
  );
};
