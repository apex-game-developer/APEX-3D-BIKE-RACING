import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Gauge,
  Play,
  ShieldAlert,
  Siren,
  Warehouse,
} from 'lucide-react';
import { getEnvironmentInfo } from '../data/careerDatabase';
import {
  getEffectivePerformance,
  getMotorcycleById,
} from '../data/motorcycleDatabase';
import {
  POLICE_CHALLENGE_BLUEPRINTS,
  POLICE_DIFFICULTY_CONFIGS,
  POLICE_DIFFICULTY_ORDER,
  buildPoliceChaseChallenge,
} from '../data/policeChaseDatabase';
import type {
  PoliceChaseChallenge,
  PoliceDifficulty,
  ProgressionSaveData,
} from '../types/game';

interface PoliceChaseHubProps {
  saveData: ProgressionSaveData;
  onLaunchChase: (challenge: PoliceChaseChallenge) => void;
  onOpenShowroom: () => void;
  onBackToMenu: () => void;
}

const WANTED_ESCALATION_STEPS = [
  { level: 1, title: 'Level 1', units: '1 Police SUV' },
  { level: 2, title: 'Level 2', units: 'SUV + Sports Patrol' },
  { level: 3, title: 'Level 3', units: '3 Coordinated Units' },
  { level: 4, title: 'Level 4', units: 'Interceptors Join' },
  { level: 5, title: 'Level 5', units: '5-Unit Full Dragnet' },
];

export const PoliceChaseHub: React.FC<PoliceChaseHubProps> = ({
  saveData,
  onLaunchChase,
  onOpenShowroom,
  onBackToMenu,
}) => {
  const [difficulty, setDifficulty] = useState<PoliceDifficulty>('normal');

  const diffConfig = POLICE_DIFFICULTY_CONFIGS[difficulty];
  const activeBike = getMotorcycleById(saveData.selectedBikeId);
  const perf = getEffectivePerformance(
    activeBike,
    saveData.upgrades[activeBike.id],
  );
  const unitFactor = saveData.settings.units === 'mph' ? 0.621371 : 1;
  const unitLabel = saveData.settings.units === 'mph' ? 'mph' : 'km/h';

  const completedSet = useMemo(
    () => new Set(saveData.completedPoliceChallengeIds),
    [saveData.completedPoliceChallengeIds],
  );

  const challenges = useMemo(
    () =>
      POLICE_CHALLENGE_BLUEPRINTS.map((bp) =>
        buildPoliceChaseChallenge(bp.id, difficulty),
      ),
    [difficulty],
  );

  const completedAtDifficulty = challenges.filter((c) =>
    completedSet.has(c.id),
  ).length;

  return (
    <div className="pointer-events-auto fixed inset-0 z-20 flex flex-col bg-[#070A11]/90 text-white">
      {/* Top Tactical Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0A0E17]/95 px-5 py-3.5 md:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToMenu}
            className="flex h-9 items-center gap-1.5 rounded-md border border-white/12 bg-[#111622] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Menu</span>
          </button>
          <div>
            <div className="flex items-center gap-2">
              <Siren className="h-4 w-4 text-[#EF4444]" />
              <h1 className="font-display text-lg font-bold tracking-tight text-white md:text-xl">
                Police Chase Mode
              </h1>
            </div>
            <p className="text-[11px] text-slate-400">
              Evade SUV, Sports Patrol, and Interceptor units across escalating 5-level pursuits
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 text-xs text-slate-300 font-mono-tabular">
            <span>Level {saveData.level}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-semibold text-[#F59E0B]">
              {saveData.credits.toLocaleString()} CR
            </span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="text-slate-200">
              {saveData.completedPoliceChallengeIds.length} /{' '}
              {POLICE_CHALLENGE_BLUEPRINTS.length * POLICE_DIFFICULTY_ORDER.length}{' '}
              Cleared
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenShowroom}
            className="flex h-9 items-center gap-2 rounded-md border border-white/12 bg-[#111622] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap"
          >
            <Warehouse className="h-3.5 w-3.5 text-slate-300" />
            <span>{activeBike.model}</span>
            <span className="font-mono-tabular text-slate-400">
              {Math.round(perf.topSpeedKmh * unitFactor)} {unitLabel}
            </span>
          </button>
        </div>
      </header>

      {/* Main Scrollable Dispatch Content */}
      <div className="flex-1 overflow-y-auto px-5 py-5 md:px-8 md:py-6">
        <div className="mx-auto max-w-6xl space-y-5">
          {/* Difficulty Selector & Escalation Matrix */}
          <section className="rounded-lg border border-white/12 bg-[#0D111B]/95 p-4 md:p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-[#60A5FA] uppercase">
                  Pursuit Intensity &amp; Difficulty
                </p>
                <p className="mt-1 text-sm text-slate-300">
                  {diffConfig.subtitle}
                </p>
              </div>

              <div
                role="tablist"
                aria-label="Police chase difficulty"
                className="grid grid-cols-4 gap-1.5 rounded-md border border-white/10 bg-[#080B12] p-1"
              >
                {POLICE_DIFFICULTY_ORDER.map((diffId) => {
                  const cfg = POLICE_DIFFICULTY_CONFIGS[diffId];
                  const active = diffId === difficulty;
                  const accentClass =
                    diffId === 'extreme'
                      ? 'bg-[#DC2626] text-white'
                      : diffId === 'hard'
                        ? 'bg-[#EA580C] text-white'
                        : diffId === 'normal'
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#059669] text-white';
                  return (
                    <button
                      key={diffId}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setDifficulty(diffId)}
                      className={`rounded px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? accentClass
                          : 'text-slate-400 hover:bg-white/5 hover:text-white'
                      }`}
                    >
                      {cfg.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Key Difficulty Telemetry & 5-Level Wanted Legend */}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/10 pt-4 sm:grid-cols-4 font-mono-tabular text-xs">
              <div>
                <span className="block text-[10px] text-slate-400">
                  MAX WANTED LEVEL
                </span>
                <span className="mt-0.5 block text-sm font-semibold text-white">
                  Level {diffConfig.maxWantedLevel} / 5
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400">
                  UNIT SPEED SCALE
                </span>
                <span className="mt-0.5 block text-sm font-semibold text-white">
                  {Math.round(diffConfig.speedScale * 100)}%
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400">
                  REWARD MULTIPLIER
                </span>
                <span className="mt-0.5 block text-sm font-semibold text-[#F59E0B]">
                  {diffConfig.rewardMultiplier.toFixed(2)}× CR &amp; XP
                </span>
              </div>
              <div>
                <span className="block text-[10px] text-slate-400">
                  {diffConfig.label.toUpperCase()} CLEARED
                </span>
                <span className="mt-0.5 block text-sm font-semibold text-[#34D399]">
                  {completedAtDifficulty} / {challenges.length}
                </span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {WANTED_ESCALATION_STEPS.map((step) => {
                const enabled = step.level <= diffConfig.maxWantedLevel;
                return (
                  <div
                    key={step.level}
                    className={`rounded border px-2.5 py-2 text-xs ${
                      enabled
                        ? step.level >= 4
                          ? 'border-[#EF4444]/40 bg-[#1B0D12]'
                          : 'border-[#3B82F6]/35 bg-[#0D1627]'
                        : 'border-white/8 bg-[#090C13] opacity-45'
                    }`}
                  >
                    <p className="font-mono-tabular text-[10px] font-semibold text-slate-300">
                      {step.title}
                    </p>
                    <p className="mt-0.5 text-[11px] font-medium text-white">
                      {step.units}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 5 Escape Challenge Contracts */}
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {challenges.map((challenge) => {
              const cleared = completedSet.has(challenge.id);
              const envInfo = getEnvironmentInfo(challenge.environmentId);

              return (
                <article
                  key={challenge.id}
                  className={`flex flex-col justify-between rounded-lg border bg-[#0D111B]/95 p-5 transition-colors ${
                    cleared
                      ? 'border-[#10B981]/45'
                      : 'border-white/12 hover:border-[#3B82F6]/50'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-[#60A5FA]">
                          {envInfo.name} ·{' '}
                          {challenge.weather === 'rain' ? 'Rain' : 'Clear'} ·{' '}
                          {challenge.timeOfDay.charAt(0).toUpperCase() +
                            challenge.timeOfDay.slice(1)}
                        </p>
                        <h2 className="font-display mt-1 text-lg font-bold text-white">
                          {challenge.title}
                        </h2>
                      </div>
                      {cleared && (
                        <span className="flex items-center gap-1 rounded border border-[#10B981]/40 bg-[#0B2018] px-2 py-0.5 text-[10px] font-semibold text-[#34D399] shrink-0">
                          <CheckCircle2 className="h-3 w-3" />
                          Escaped
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-300">
                      {challenge.description}
                    </p>

                    {/* Structured Escape Objectives */}
                    <div className="mt-4 space-y-1.5 border-y border-white/10 py-3 text-xs font-mono-tabular">
                      <div className="flex items-center justify-between text-slate-200">
                        <span className="text-slate-400">Escape Distance</span>
                        <span className="font-semibold">
                          {challenge.targetDistanceKm.toFixed(1)} km
                        </span>
                      </div>
                      {challenge.targetSpeedKmh && (
                        <div className="flex items-center justify-between text-slate-200">
                          <span className="flex items-center gap-1 text-slate-400">
                            <Gauge className="h-3 w-3" />
                            Speed Target
                          </span>
                          <span className="font-semibold text-[#FBBF24]">
                            {Math.round(challenge.targetSpeedKmh * unitFactor)}{' '}
                            {unitLabel}
                          </span>
                        </div>
                      )}
                      {challenge.targetDurationSec > 0 && (
                        <div className="flex items-center justify-between text-slate-200">
                          <span className="text-slate-400">Survival Target</span>
                          <span className="font-semibold">
                            {challenge.targetDurationSec}s
                          </span>
                        </div>
                      )}
                      {typeof challenge.maxCollisions === 'number' && (
                        <div className="flex items-center justify-between text-slate-200">
                          <span className="flex items-center gap-1 text-slate-400">
                            <ShieldAlert className="h-3 w-3 text-[#EF4444]" />
                            Collision Limit
                          </span>
                          <span className="font-semibold text-[#FCA5A5]">
                            Max {challenge.maxCollisions} hits
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between text-slate-200">
                        <span className="flex items-center gap-1 text-slate-400">
                          <Clock className="h-3 w-3" />
                          Escape Window
                        </span>
                        <span>{challenge.timeLimitSec}s</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div className="mb-3 flex items-center justify-between text-xs font-mono-tabular">
                      <span className="text-slate-400">
                        {cleared ? 'Replay Bonus' : 'Escape Bounty'}
                      </span>
                      <span className="font-semibold text-[#F59E0B]">
                        +
                        {(cleared
                          ? Math.round(challenge.rewardCredits * 0.4)
                          : challenge.rewardCredits
                        ).toLocaleString()}{' '}
                        CR · +
                        {(cleared
                          ? Math.round(challenge.rewardXp * 0.4)
                          : challenge.rewardXp
                        ).toLocaleString()}{' '}
                        XP
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLaunchChase(challenge)}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#E11D48] text-xs font-semibold text-white transition-colors hover:bg-[#BE123C]"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      <span>Launch {diffConfig.label} Pursuit</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      </div>
    </div>
  );
};
