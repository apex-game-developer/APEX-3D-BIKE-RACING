import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CalendarClock,
  CheckCircle2,
  Crosshair,
  Gift,
  Lock,
  Play,
  Target,
  Warehouse,
} from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  MISSION_TYPE_LABELS,
  RACING_MISSIONS,
  formatMissionValue,
} from '../data/missionsDatabase';
import {
  ALL_ACHIEVEMENTS,
  countUnclaimedRewards,
} from '../missions/MissionProgressEngine';
import { xpForNextLevel } from '../progression/ProgressionStore';
import type {
  MissionDifficulty,
  ProgressionSaveData,
  RacingMissionType,
} from '../types/game';

interface MissionsHubProps {
  saveData: ProgressionSaveData;
  initialTab?: 'missions' | 'daily' | 'achievements';
  onPinMission: (missionId: string) => void;
  onClaimMissionReward: (missionId: string) => void;
  onClaimDailyReward: (challengeId: string) => void;
  onLaunchFreeRide: () => void;
  onOpenShowroom: () => void;
  onBackToMenu: () => void;
}

const DIFFICULTY_FILTERS: { id: 'all' | MissionDifficulty; label: string }[] = [
  { id: 'all', label: 'All Difficulties' },
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];

const TYPE_FILTERS: { id: 'all' | RacingMissionType; label: string }[] = [
  { id: 'all', label: 'All Categories' },
  { id: 'distance', label: 'Distance' },
  { id: 'speed', label: 'Speed' },
  { id: 'overtake', label: 'Overtaking' },
  { id: 'near-miss', label: 'Near Miss' },
  { id: 'wheelie', label: 'Wheelie' },
  { id: 'survival', label: 'Survival' },
  { id: 'traffic', label: 'Traffic' },
];

function getTimeUntilMidnightLabel(): string {
  const now = new Date();
  const midnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
  );
  const diffMs = Math.max(0, midnight.getTime() - now.getTime());
  const hours = Math.floor(diffMs / 3_600_000);
  const mins = Math.floor((diffMs % 3_600_000) / 60_000);
  return `${hours}h ${mins}m`;
}

function getDifficultyColorClass(difficulty: MissionDifficulty): string {
  if (difficulty === 'hard') return 'text-[#FB7185]';
  if (difficulty === 'medium') return 'text-[#FBBF24]';
  return 'text-[#34D399]';
}

export const MissionsHub: React.FC<MissionsHubProps> = ({
  saveData,
  initialTab = 'missions',
  onPinMission,
  onClaimMissionReward,
  onClaimDailyReward,
  onLaunchFreeRide,
  onOpenShowroom,
  onBackToMenu,
}) => {
  const [activeTab, setActiveTab] = useState<'missions' | 'daily' | 'achievements'>(
    initialTab,
  );

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [difficultyFilter, setDifficultyFilter] = useState<
    'all' | MissionDifficulty
  >('all');
  const [typeFilter, setTypeFilter] = useState<'all' | RacingMissionType>('all');

  const completedMissionSet = useMemo(
    () => new Set(saveData.completedRacingMissionIds),
    [saveData.completedRacingMissionIds],
  );
  const claimedMissionSet = useMemo(
    () => new Set(saveData.claimedRacingMissionIds),
    [saveData.claimedRacingMissionIds],
  );
  const unlockedAchievementSet = useMemo(
    () => new Set(saveData.unlockedAchievementIds),
    [saveData.unlockedAchievementIds],
  );

  const nextLevelXp = xpForNextLevel(saveData.level);
  const xpPercent = Math.min(100, Math.round((saveData.xp / nextLevelXp) * 100));
  const unclaimedTotal = countUnclaimedRewards(saveData);
  const unclaimedDailyCount = saveData.dailyChallenges.challenges.filter(
    (c) => c.completed && !c.claimed,
  ).length;
  const unclaimedMissionCount = saveData.completedRacingMissionIds.filter(
    (id) => !claimedMissionSet.has(id),
  ).length;

  const filteredMissions = useMemo(() => {
    return RACING_MISSIONS.filter((m) => {
      if (difficultyFilter !== 'all' && m.difficulty !== difficultyFilter) {
        return false;
      }
      if (typeFilter !== 'all' && m.type !== typeFilter) {
        return false;
      }
      return true;
    });
  }, [difficultyFilter, typeFilter]);

  const resetCountdown = getTimeUntilMidnightLabel();

  return (
    <div className="pointer-events-auto fixed inset-0 z-20 flex flex-col bg-[#080A0F]/88">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-[#0B0E16]/95 px-5 py-4 md:px-10">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onBackToMenu}
            className="flex h-10 items-center gap-2 rounded-md border border-white/12 bg-[#111622] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Main Menu</span>
          </button>
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight text-white">
              Racing Missions &amp; Rewards
            </h1>
            <p className="text-xs text-slate-400">
              {completedMissionSet.size} / {RACING_MISSIONS.length} Missions ·{' '}
              {saveData.dailyChallenges.challenges.filter((c) => c.completed).length} / 3 Daily ·{' '}
              {unlockedAchievementSet.size} / {ALL_ACHIEVEMENTS.length} Achievements
            </p>
          </div>
        </div>

        {/* Player Level + XP + Credits + Garage */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:block w-44">
            <div className="flex justify-between text-[11px] font-mono-tabular">
              <span className="font-semibold text-white">
                Level {saveData.level}
              </span>
              <span className="text-slate-400">
                {saveData.xp.toLocaleString()} / {nextLevelXp.toLocaleString()} XP
              </span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full bg-[#F59E0B]"
                style={{ width: `${xpPercent}%` }}
              />
            </div>
          </div>

          <div className="text-right font-mono-tabular">
            <span className="block text-[10px] text-slate-400">CREDITS</span>
            <span className="text-sm font-semibold text-white">
              {saveData.credits.toLocaleString()} CR
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenShowroom}
            className="flex h-10 items-center gap-2 rounded-md border border-white/12 bg-[#111622] px-3.5 text-xs font-medium text-slate-200 transition-colors hover:border-white/25 hover:text-white whitespace-nowrap shrink-0"
          >
            <Warehouse className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Garage</span>
          </button>
        </div>
      </header>

      {/* Scrollable Content */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col overflow-y-auto px-5 py-6 md:px-10">
        {/* Primary Tab Switcher + Quick Ride Action */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Mission sections"
            className="flex flex-wrap items-center gap-1 rounded-md border border-white/10 bg-[#0D111A] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'missions'}
              onClick={() => setActiveTab('missions')}
              className={`flex h-9 items-center gap-2 rounded px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'missions'
                  ? 'bg-[#1D2434] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Target className="h-3.5 w-3.5" />
              <span>
                Racing Missions
                {unclaimedMissionCount > 0 ? ` (${unclaimedMissionCount} Ready)` : ''}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'daily'}
              onClick={() => setActiveTab('daily')}
              className={`flex h-9 items-center gap-2 rounded px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'daily'
                  ? 'bg-[#1D2434] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5" />
              <span>
                Daily Challenges
                {unclaimedDailyCount > 0 ? ` (${unclaimedDailyCount} Ready)` : ''}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'achievements'}
              onClick={() => setActiveTab('achievements')}
              className={`flex h-9 items-center gap-2 rounded px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'achievements'
                  ? 'bg-[#1D2434] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              <span>
                Achievements ({unlockedAchievementSet.size}/{ALL_ACHIEVEMENTS.length})
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {unclaimedTotal > 0 && (
              <span className="text-xs font-medium text-[#34D399] font-mono-tabular">
                {unclaimedTotal} reward{unclaimedTotal > 1 ? 's' : ''} ready to collect
              </span>
            )}
            <button
              type="button"
              onClick={onLaunchFreeRide}
              className="flex h-10 items-center gap-2 rounded-md bg-[#E11D48] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#BE123C] whitespace-nowrap shrink-0"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Ride Expressway</span>
            </button>
          </div>
        </div>

        {/* TAB 1: RACING MISSIONS */}
        {activeTab === 'missions' && (
          <div className="space-y-5">
            {/* Filter Controls */}
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1 rounded-md border border-white/10 bg-[#0D111A] p-1">
                {DIFFICULTY_FILTERS.map((f) => {
                  const active = difficultyFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setDifficultyFilter(f.id)}
                      className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#E11D48] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1 overflow-x-auto rounded-md border border-white/10 bg-[#0D111A] p-1">
                {TYPE_FILTERS.map((f) => {
                  const active = typeFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTypeFilter(f.id)}
                      className={`rounded px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#1D2434] text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mission Cards Grid */}
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
              {filteredMissions.map((mission) => {
                const completed = completedMissionSet.has(mission.id);
                const claimed = claimedMissionSet.has(mission.id);
                const isPinned = saveData.pinnedRacingMissionId === mission.id;
                const currentRaw = completed
                  ? mission.targetValue
                  : Math.min(
                      mission.targetValue,
                      saveData.racingMissionProgress[mission.id] ?? 0,
                    );
                const pct = Math.min(
                  100,
                  Math.round(
                    (currentRaw / Math.max(0.01, mission.targetValue)) * 100,
                  ),
                );
                const totalCredits =
                  mission.rewardCredits + mission.difficultyBonusCredits;

                return (
                  <div
                    key={mission.id}
                    className={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
                      completed && !claimed
                        ? 'border-[#10B981]/50 bg-[#0D1B17]'
                        : isPinned && !claimed
                          ? 'border-[#F59E0B]/45 bg-[#121622]'
                          : 'border-white/10 bg-[#0D111A]/95'
                    }`}
                  >
                    <div>
                      {/* Clean Unboxed Metadata Line */}
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 text-slate-400 truncate">
                          <span>{MISSION_TYPE_LABELS[mission.type]}</span>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span
                            className={`font-medium ${getDifficultyColorClass(mission.difficulty)}`}
                          >
                            {DIFFICULTY_LABELS[mission.difficulty]}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-medium whitespace-nowrap shrink-0 ${
                            claimed
                              ? 'text-[#34D399]'
                              : completed
                                ? 'text-[#FBBF24]'
                                : isPinned
                                  ? 'text-[#F59E0B]'
                                  : 'text-slate-400'
                          }`}
                        >
                          {claimed
                            ? 'Completed'
                            : completed
                              ? 'Reward Ready'
                              : isPinned
                                ? 'Tracked in HUD'
                                : `${pct}%`}
                        </span>
                      </div>

                      <h3 className="font-display mt-1.5 text-base font-bold text-white">
                        {mission.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {mission.description}
                      </p>

                      {/* Progress Bar + Tabular Readout */}
                      <div className="mt-3.5">
                        <div className="flex items-baseline justify-between gap-2 text-xs font-mono-tabular">
                          <span className="text-slate-400">Progress</span>
                          <span className="font-semibold text-white">
                            {formatMissionValue(currentRaw, mission.unit)} /{' '}
                            {mission.targetValue} {mission.unit}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full transition-[width] duration-200 ${
                              completed ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Footer: Reward Summary + Functional Action */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-3">
                      <div className="font-mono-tabular text-xs">
                        <span className="font-semibold text-[#F59E0B]">
                          +{totalCredits.toLocaleString()} CR
                        </span>
                        <span aria-hidden="true" className="mx-1.5 text-slate-600">
                          ·
                        </span>
                        <span className="text-slate-200">
                          +{mission.rewardXp.toLocaleString()} XP
                        </span>
                        {mission.difficultyBonusCredits > 0 && (
                          <span className="block text-[10px] text-[#34D399]">
                            Includes +{mission.difficultyBonusCredits.toLocaleString()}{' '}
                            CR {DIFFICULTY_LABELS[mission.difficulty]} Bonus
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {completed && !claimed ? (
                          <button
                            type="button"
                            onClick={() => onClaimMissionReward(mission.id)}
                            className="flex h-10 items-center gap-1.5 rounded-md bg-[#10B981] px-4 text-xs font-semibold text-[#04140E] transition-colors hover:bg-[#34D399] whitespace-nowrap"
                          >
                            <Gift className="h-3.5 w-3.5" />
                            <span>Collect Reward</span>
                          </button>
                        ) : claimed ? (
                          <span className="inline-flex h-10 items-center gap-1.5 px-2 text-xs font-medium text-[#34D399] whitespace-nowrap">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Collected</span>
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => onPinMission(mission.id)}
                              className={`flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                                isPinned
                                  ? 'border-[#F59E0B]/60 bg-[#22190B] text-[#FBBF24]'
                                  : 'border-white/12 bg-[#141A26] text-slate-200 hover:border-white/25 hover:text-white'
                              }`}
                            >
                              <Crosshair className="h-3.5 w-3.5" />
                              <span>{isPinned ? 'Tracking' : 'Track in HUD'}</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: DAILY CHALLENGES */}
        {activeTab === 'daily' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Daily Rotating Challenges
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Three fresh expressway objectives rotate every day. Track progress
                  automatically across Free Ride, Time Trial, Highway Rush, and Career.
                </p>
              </div>
              <p className="font-mono-tabular text-xs text-slate-300">
                Rotation {saveData.dailyChallenges.dateKey} · Resets in{' '}
                <span className="font-semibold text-[#F59E0B]">
                  {resetCountdown}
                </span>
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {saveData.dailyChallenges.challenges.map((ch) => {
                const pct = Math.min(
                  100,
                  Math.round(
                    (ch.progress / Math.max(0.01, ch.targetValue)) * 100,
                  ),
                );
                return (
                  <div
                    key={ch.id}
                    className={`flex flex-col justify-between rounded-lg border p-5 ${
                      ch.completed && !ch.claimed
                        ? 'border-[#10B981]/50 bg-[#0D1B17]'
                        : 'border-white/10 bg-[#0D111A]/95'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-400">
                          {MISSION_TYPE_LABELS[ch.type]}
                        </span>
                        <span
                          className={`font-medium ${getDifficultyColorClass(ch.difficulty)}`}
                        >
                          {DIFFICULTY_LABELS[ch.difficulty]}
                        </span>
                      </div>

                      <h3 className="font-display mt-2 text-lg font-bold text-white">
                        {ch.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {ch.description}
                      </p>

                      <div className="mt-4">
                        <div className="flex items-baseline justify-between text-xs font-mono-tabular">
                          <span className="text-slate-400">Progress</span>
                          <span className="font-semibold text-white">
                            {formatMissionValue(ch.progress, ch.unit)} /{' '}
                            {ch.targetValue} {ch.unit}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                          <div
                            className={`h-full transition-[width] duration-200 ${
                              ch.completed ? 'bg-[#10B981]' : 'bg-[#F59E0B]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 border-t border-white/10 pt-3.5">
                      <div className="flex items-center justify-between font-mono-tabular text-xs">
                        <span className="text-slate-400">Daily Reward</span>
                        <span className="font-semibold text-[#F59E0B]">
                          +{ch.rewardCredits.toLocaleString()} CR · +{ch.rewardXp} XP
                        </span>
                      </div>

                      <div className="mt-3">
                        {ch.completed && !ch.claimed ? (
                          <button
                            type="button"
                            onClick={() => onClaimDailyReward(ch.id)}
                            className="flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#10B981] text-xs font-semibold text-[#04140E] transition-colors hover:bg-[#34D399]"
                          >
                            <Gift className="h-4 w-4" />
                            <span>Collect Reward</span>
                          </button>
                        ) : ch.claimed ? (
                          <div className="flex h-10 w-full items-center justify-center gap-1.5 rounded-md border border-[#10B981]/30 bg-[#0B1B15] text-xs font-medium text-[#34D399]">
                            <CheckCircle2 className="h-4 w-4" />
                            <span>Reward Collected</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={onLaunchFreeRide}
                            className="flex h-10 w-full items-center justify-center gap-2 rounded-md border border-white/12 bg-[#141A26] text-xs font-medium text-slate-100 transition-colors hover:border-white/25 hover:bg-[#1B2333]"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                            <span>Ride to Complete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: PERMANENT ACHIEVEMENTS */}
        {activeTab === 'achievements' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  Superbike Legend Achievements
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Permanent milestones saved to your rider profile with instant
                  credit and XP payouts upon unlock.
                </p>
              </div>
              <p className="font-mono-tabular text-xs text-slate-300">
                Lifetime: {saveData.records.totalDistanceKm.toFixed(1)} km ·{' '}
                {saveData.records.totalOvertakes} overtakes ·{' '}
                {Math.round(saveData.records.totalWheelieSec)}s wheelie
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {ALL_ACHIEVEMENTS.map((ach) => {
                const unlocked = unlockedAchievementSet.has(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`flex flex-col justify-between rounded-md border p-4 ${
                      unlocked
                        ? 'border-[#10B981]/40 bg-[#0F1B18]'
                        : 'border-white/10 bg-[#0D111A]/95'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display text-sm font-semibold text-white">
                          {ach.title}
                        </h3>
                        {unlocked ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#10B981]" />
                        ) : (
                          <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                        )}
                      </div>
                      <p className="mt-1.5 text-xs text-slate-400">
                        {ach.description}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-white/8 pt-2.5 text-[11px] font-mono-tabular">
                      <span className="text-[#F59E0B]">
                        +{ach.rewardCredits.toLocaleString()} CR · +{ach.rewardXp} XP
                      </span>
                      <span
                        className={unlocked ? 'text-[#34D399]' : 'text-slate-500'}
                      >
                        {unlocked ? 'Unlocked' : 'Locked'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
