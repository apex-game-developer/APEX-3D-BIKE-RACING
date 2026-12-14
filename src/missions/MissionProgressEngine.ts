import { CAREER_ACHIEVEMENTS } from '../data/careerDatabase';
import {
  EXTRA_RACING_ACHIEVEMENTS,
  RACING_MISSIONS,
  getRacingMissionById,
} from '../data/missionsDatabase';
import type {
  CareerAchievement,
  MissionTrackingMode,
  ProgressionSaveData,
  RacingMissionDefinition,
  RacingMissionType,
} from '../types/game';

export interface LiveSessionDelta {
  deltaDistanceKm: number;
  deltaOvertakes: number;
  deltaNearMisses: number;
  deltaWheelieSec: number;
  peakSpeedKmh: number;
  bestWheelieStreakSec: number;
  bestSurvivalSec: number;
}

export const ALL_ACHIEVEMENTS: CareerAchievement[] = [
  ...CAREER_ACHIEVEMENTS,
  ...EXTRA_RACING_ACHIEVEMENTS,
];

export function getAchievementById(id: string): CareerAchievement | undefined {
  return ALL_ACHIEVEMENTS.find((a) => a.id === id);
}

/**
 * Computes updated progress for a single mission or daily challenge objective
 * given an incremental gameplay delta.
 */
export function computeUpdatedObjectiveProgress(
  currentProgress: number,
  targetValue: number,
  type: RacingMissionType,
  trackingMode: MissionTrackingMode,
  delta: LiveSessionDelta,
): number {
  let next = currentProgress;

  if (trackingMode === 'peak') {
    if (type === 'speed') {
      next = Math.max(currentProgress, delta.peakSpeedKmh);
    }
  } else if (trackingMode === 'streak') {
    if (type === 'survival') {
      next = Math.max(currentProgress, delta.bestSurvivalSec);
    } else if (type === 'wheelie') {
      next = Math.max(currentProgress, delta.bestWheelieStreakSec);
    }
  } else {
    // Cumulative tracking
    switch (type) {
      case 'distance':
        next = currentProgress + Math.max(0, delta.deltaDistanceKm);
        break;
      case 'overtake':
      case 'traffic':
        next = currentProgress + Math.max(0, delta.deltaOvertakes);
        break;
      case 'near-miss':
        next = currentProgress + Math.max(0, delta.deltaNearMisses);
        break;
      case 'wheelie':
        next = currentProgress + Math.max(0, delta.deltaWheelieSec);
        break;
      case 'survival':
        next = Math.max(currentProgress, delta.bestSurvivalSec);
        break;
      case 'speed':
        next = Math.max(currentProgress, delta.peakSpeedKmh);
        break;
    }
  }

  // Round floating point cleanly to avoid 0.30000000000004 drift
  const rounded =
    type === 'distance' || type === 'wheelie' || type === 'survival'
      ? Number(next.toFixed(3))
      : Math.floor(next);

  return Math.min(targetValue, Math.max(currentProgress, rounded));
}

/**
 * Resolves the single mission shown in the compact live gameplay HUD:
 * 1. The player's explicitly pinned mission (if still active or recently completed).
 * 2. Otherwise, the first uncompleted Easy -> Medium -> Hard mission so the HUD
 *    always gives a relevant, motivating objective without clutter.
 */
export function resolveTrackedHudMission(saveData: ProgressionSaveData): {
  mission: RacingMissionDefinition;
  currentValue: number;
  completed: boolean;
  claimed: boolean;
  progressRatio: number;
} | null {
  const completedSet = new Set(saveData.completedRacingMissionIds);
  const claimedSet = new Set(saveData.claimedRacingMissionIds);

  let chosen: RacingMissionDefinition | undefined;
  if (saveData.pinnedRacingMissionId) {
    const pinned = getRacingMissionById(saveData.pinnedRacingMissionId);
    if (pinned && !claimedSet.has(pinned.id)) {
      chosen = pinned;
    }
  }

  if (!chosen) {
    // Prefer an uncompleted mission, ordered Easy -> Medium -> Hard
    const priorityOrder: Record<string, number> = { easy: 0, medium: 1, hard: 2 };
    const sorted = [...RACING_MISSIONS].sort(
      (a, b) => priorityOrder[a.difficulty] - priorityOrder[b.difficulty],
    );
    chosen =
      sorted.find((m) => !completedSet.has(m.id)) ??
      sorted.find((m) => !claimedSet.has(m.id)) ??
      sorted[0];
  }

  if (!chosen) return null;

  const rawProgress = saveData.racingMissionProgress[chosen.id] ?? 0;
  const completed = completedSet.has(chosen.id) || rawProgress >= chosen.targetValue;
  const currentValue = completed
    ? chosen.targetValue
    : Math.min(chosen.targetValue, rawProgress);
  const progressRatio = Math.min(
    1,
    Math.max(0, currentValue / Math.max(0.01, chosen.targetValue)),
  );

  return {
    mission: chosen,
    currentValue,
    completed,
    claimed: claimedSet.has(chosen.id),
    progressRatio,
  };
}

export function countUnclaimedRewards(saveData: ProgressionSaveData): number {
  const claimedMissions = new Set(saveData.claimedRacingMissionIds);
  const unclaimedMissions = saveData.completedRacingMissionIds.filter(
    (id) => !claimedMissions.has(id),
  ).length;
  const unclaimedDailies = saveData.dailyChallenges.challenges.filter(
    (ch) => ch.completed && !ch.claimed,
  ).length;
  return unclaimedMissions + unclaimedDailies;
}
