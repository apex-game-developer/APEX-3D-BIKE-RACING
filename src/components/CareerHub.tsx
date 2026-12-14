import React, { useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  CloudRain,
  Lock,
  Medal,
  Play,
  Sun,
  Trophy,
  Warehouse,
} from 'lucide-react';
import {
  ALL_CAREER_MISSIONS,
  CAREER_CHAPTERS,
  computeChampionshipStanding,
  getEnvironmentInfo,
} from '../data/careerDatabase';
import { getMotorcycleById } from '../data/motorcycleDatabase';
import { ALL_ACHIEVEMENTS } from '../missions/MissionProgressEngine';
import { xpForNextLevel } from '../progression/ProgressionStore';
import type { CareerMission, MedalTier, ProgressionSaveData } from '../types/game';

interface CareerHubProps {
  saveData: ProgressionSaveData;
  onLaunchMission: (mission: CareerMission) => void;
  onOpenShowroom: () => void;
  onBackToMenu: () => void;
}

export const CareerHub: React.FC<CareerHubProps> = ({
  saveData,
  onLaunchMission,
  onOpenShowroom,
  onBackToMenu,
}) => {
  const [viewTab, setViewTab] = useState<'chapters' | 'achievements'>('chapters');
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    CAREER_CHAPTERS[0].id,
  );

  const completedSet = new Set(saveData.completedMissionIds);
  const unlockedAchSet = new Set(saveData.unlockedAchievementIds);
  const completedTotal = saveData.completedMissionIds.length;
  const activeChapter =
    CAREER_CHAPTERS.find((c) => c.id === selectedChapterId) ?? CAREER_CHAPTERS[0];
  const chapterUnlocked =
    completedTotal >= activeChapter.requiredCompletedMissions;
  const rewardBike = getMotorcycleById(activeChapter.rewardBikeId);
  const nextLevelXp = xpForNextLevel(saveData.level);
  const xpPercent = Math.min(100, Math.round((saveData.xp / nextLevelXp) * 100));
  const standing = computeChampionshipStanding(
    saveData.completedMissionIds,
    saveData.missionMedals ?? {},
  );

  const medalStyles: Record<MedalTier, string> = {
    gold: 'border-amber-400/50 bg-amber-500/15 text-amber-300',
    silver: 'border-slate-300/45 bg-slate-300/15 text-slate-100',
    bronze: 'border-orange-400/45 bg-orange-500/15 text-orange-300',
  };

  return (
    <div className="pointer-events-auto fixed inset-0 z-20 flex flex-col bg-[#080A0F]/86">
      {/* Top Navigation Header */}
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
              Superbike Career Mode
            </h1>
            <p className="text-xs text-slate-400">
              {completedTotal} / {ALL_CAREER_MISSIONS.length} Missions Cleared ·{' '}
              {saveData.unlockedAchievementIds.length} / {ALL_ACHIEVEMENTS.length}{' '}
              Achievements
            </p>
          </div>
        </div>

        {/* Player Level + XP + Credits */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:block w-44">
            <div className="flex justify-between text-[11px] font-mono-tabular">
              <span className="font-semibold text-white">
                Level {saveData.level}
              </span>
              <span className="text-slate-400">
                {saveData.xp} / {nextLevelXp} XP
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

      {/* Main Content Area */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col overflow-y-auto px-5 py-6 md:px-10">
        {/* Sub-view Switcher */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            className="flex items-center gap-1 rounded-md border border-white/10 bg-[#0D111A] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewTab === 'chapters'}
              onClick={() => setViewTab('chapters')}
              className={`flex items-center gap-2 rounded px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                viewTab === 'chapters'
                  ? 'bg-[#1D2434] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Trophy className="h-3.5 w-3.5" />
              <span>Racing Chapters</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewTab === 'achievements'}
              onClick={() => setViewTab('achievements')}
              className={`flex items-center gap-2 rounded px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                viewTab === 'achievements'
                  ? 'bg-[#1D2434] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Award className="h-3.5 w-3.5" />
              <span>Achievements ({unlockedAchSet.size}/{ALL_ACHIEVEMENTS.length})</span>
            </button>
          </div>

          <p className="text-xs text-slate-400">
            Active Machine:{' '}
            <span className="font-semibold text-white">
              {getMotorcycleById(saveData.selectedBikeId).model}
            </span>
          </p>
        </div>

        {/* Championship Standings & Medal Summary Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-amber-500/25 bg-[#0D1220] px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-amber-400/35 bg-amber-500/15 text-amber-400">
              <Trophy className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-amber-400">
                World Superbike Championship
              </div>
              <div className="text-sm font-black uppercase text-white">
                {standing.rankTitle}{' '}
                <span className="ml-1 font-mono text-xs text-sky-400">
                  (Rank #{standing.rankPosition})
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-xs">
            <span className="rounded border border-sky-500/30 bg-sky-500/10 px-2.5 py-1 font-bold text-sky-300">
              {standing.points} / {standing.maxPoints} PTS
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-amber-400/30 bg-amber-500/10 px-2 py-1 font-bold text-amber-300">
              <Medal className="h-3.5 w-3.5" /> {standing.goldCount}G
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-slate-300/30 bg-slate-300/10 px-2 py-1 font-bold text-slate-200">
              <Medal className="h-3.5 w-3.5" /> {standing.silverCount}S
            </span>
            <span className="inline-flex items-center gap-1 rounded border border-orange-400/30 bg-orange-500/10 px-2 py-1 font-bold text-orange-300">
              <Medal className="h-3.5 w-3.5" /> {standing.bronzeCount}B
            </span>
          </div>
        </div>

        {viewTab === 'chapters' ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Chapter Navigation Column */}
            <div className="space-y-2 lg:col-span-4">
              {CAREER_CHAPTERS.map((chapter) => {
                const isSelected = chapter.id === activeChapter.id;
                const unlocked =
                  completedTotal >= chapter.requiredCompletedMissions;
                const clearedCount = chapter.missions.filter((m) =>
                  completedSet.has(m.id),
                ).length;
                const allCleared = clearedCount === chapter.missions.length;

                return (
                  <button
                    key={chapter.id}
                    type="button"
                    onClick={() => setSelectedChapterId(chapter.id)}
                    className={`flex w-full items-center justify-between rounded-md border p-3.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#E11D48] bg-[#141926]'
                        : 'border-white/10 bg-[#0D111A]/95 hover:border-white/22'
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <p className="text-[11px] font-mono-tabular text-slate-400">
                        CHAPTER 0{chapter.number}
                      </p>
                      <p className="font-display mt-0.5 text-sm font-semibold text-white truncate">
                        {chapter.title.replace(/^Chapter \d+: /, '')}
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {unlocked
                          ? `${clearedCount} / ${chapter.missions.length} Completed`
                          : `Requires ${chapter.requiredCompletedMissions} clears`}
                      </p>
                    </div>
                    {allCleared ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-[#10B981]" />
                    ) : !unlocked ? (
                      <Lock className="h-4 w-4 shrink-0 text-slate-500" />
                    ) : (
                      <span className="font-mono-tabular text-xs font-semibold text-[#F59E0B]">
                        {clearedCount}/{chapter.missions.length}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Chapter Detail & Missions */}
            <div className="lg:col-span-8">
              <div className="rounded-lg border border-white/10 bg-[#0D111A]/95 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                  <div>
                    <p className="text-xs font-medium tracking-wider text-[#F59E0B] uppercase">
                      Chapter {activeChapter.number}
                    </p>
                    <h2 className="font-display mt-1 text-2xl font-bold text-white">
                      {activeChapter.title.replace(/^Chapter \d+: /, '')}
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      {activeChapter.subtitle}
                    </p>
                  </div>

                  <div className="rounded-md border border-white/10 bg-[#121724] px-3.5 py-2.5 text-right">
                    <span className="block text-[10px] text-slate-400 uppercase">
                      Chapter Reward Bike
                    </span>
                    <span className="font-display text-sm font-semibold text-white">
                      {rewardBike.model}
                    </span>
                    <span className="block text-[11px] text-[#F59E0B]">
                      {saveData.unlockedBikeIds.includes(rewardBike.id)
                        ? 'Unlocked in Garage'
                        : 'Clear Chapter to Unlock'}
                    </span>
                  </div>
                </div>

                {!chapterUnlocked && (
                  <div className="mt-4 rounded-md border border-[#F59E0B]/30 bg-[#1C140A] px-4 py-3 text-xs text-[#FBBF24]">
                    Complete {activeChapter.requiredCompletedMissions - completedTotal}{' '}
                    more mission(s) in earlier chapters to unlock this championship
                    tier.
                  </div>
                )}

                <div className="mt-4 space-y-3">
                  {activeChapter.missions.map((mission) => {
                    const cleared = completedSet.has(mission.id);
                    const envInfo = getEnvironmentInfo(mission.environmentId);
                    const unlockBike = mission.unlockBikeId
                      ? getMotorcycleById(mission.unlockBikeId)
                      : null;

                    return (
                      <div
                        key={mission.id}
                        className="flex flex-col justify-between gap-4 rounded-md border border-white/10 bg-[#111622] p-4 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono-tabular text-xs font-semibold text-slate-400">
                              0{mission.indexInChapter}
                            </span>
                            <h3 className="font-display text-base font-semibold text-white">
                              {mission.title}
                            </h3>
                            {cleared && (
                              <>
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#10B981]">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Cleared
                                </span>
                                {(() => {
                                  const medal =
                                    saveData.missionMedals?.[mission.id] ?? 'bronze';
                                  return (
                                    <span
                                      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${medalStyles[medal]}`}
                                    >
                                      <Medal className="h-3 w-3" />
                                      {medal}
                                    </span>
                                  );
                                })()}
                              </>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-300">
                            {mission.subtitle}
                          </p>
                          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400 font-mono-tabular">
                            <span className="text-white font-medium">
                              Target: {mission.objectiveLabel}
                            </span>
                            <span>Limit: {mission.timeLimitSec}s</span>
                            <span className="inline-flex items-center gap-1">
                              {mission.weather === 'rain' ? (
                                <CloudRain className="h-3 w-3 text-[#38BDF8]" />
                              ) : (
                                <Sun className="h-3 w-3 text-[#F59E0B]" />
                              )}
                              {envInfo.name} · {mission.timeOfDay}
                            </span>
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] font-mono-tabular">
                            <span className="text-[#F59E0B]">
                              +{mission.rewardCredits.toLocaleString()} CR · +
                              {mission.rewardXp} XP
                            </span>
                            {unlockBike && (
                              <span className="text-[#38BDF8]">
                                Unlocks {unlockBike.model}
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!chapterUnlocked}
                          onClick={() => onLaunchMission(mission)}
                          className={`flex h-10 shrink-0 items-center justify-center gap-2 rounded-md px-4 text-xs font-semibold transition-colors whitespace-nowrap ${
                            chapterUnlocked
                              ? 'bg-[#E11D48] text-white hover:bg-[#BE123C]'
                              : 'cursor-not-allowed bg-white/8 text-slate-500'
                          }`}
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>{cleared ? 'Replay' : 'Start Mission'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Achievements Grid */
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ALL_ACHIEVEMENTS.map((ach) => {
              const unlocked = unlockedAchSet.has(ach.id);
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
                    <span className={unlocked ? 'text-[#10B981]' : 'text-slate-500'}>
                      {unlocked ? 'Earned' : 'Locked'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};
