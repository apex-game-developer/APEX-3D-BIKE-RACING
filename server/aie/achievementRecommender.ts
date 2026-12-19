import {
  AIE_ACHIEVEMENTS,
  AIE_CHAPTER_1_MISSION_IDS,
  AIE_TOTAL_CAREER_MISSIONS,
} from './gameCatalog.ts';
import type {
  AIEAchievementDef,
  AIEAchievementRecommendation,
  AIEParsedPlayerProfile,
} from './types.ts';

function computeMetricCurrentValue(
  def: AIEAchievementDef,
  profile: AIEParsedPlayerProfile,
): number | null {
  if (!def.trackableProgress) return null;
  const r = profile.records;
  switch (def.metric) {
    case 'runsCompleted':
      return r.runsCompleted;
    case 'bestTopSpeedKmh':
      return Math.round(r.bestTopSpeedKmh);
    case 'totalOvertakes':
      return r.totalOvertakes;
    case 'totalNearMisses':
      return r.totalNearMisses;
    case 'totalWheelieSec':
      return Number(r.totalWheelieSec.toFixed(1));
    case 'bestSurvivalSec':
      return Math.round(r.bestSurvivalSec);
    case 'totalDistanceKm':
      return Number(r.totalDistanceKm.toFixed(1));
    case 'unlockedBikeCount':
      return profile.unlockedBikeIds.length;
    case 'chapter1Missions':
      return AIE_CHAPTER_1_MISSION_IDS.filter((id) =>
        profile.completedMissionIds.includes(id),
      ).length;
    case 'allCareerMissions':
      return Math.min(AIE_TOTAL_CAREER_MISSIONS, profile.completedMissionIds.length);
    case 'legendaryDual':
      return Math.max(profile.level, profile.completedRacingMissionIds.length);
    default:
      return null;
  }
}

/**
 * Recommends the single nearest locked achievement using real tracked stats.
 * Never invents achievements or fabricates progress percentages for untracked criteria.
 */
export function recommendNextAchievement(
  profile: AIEParsedPlayerProfile,
): AIEAchievementRecommendation {
  const unlocked = new Set(profile.unlockedAchievementIds);
  const locked = AIE_ACHIEVEMENTS.filter((a) => !unlocked.has(a.id));

  if (locked.length === 0) {
    return {
      achievementId: 'all-unlocked',
      title: 'All Achievements Unlocked',
      description: 'Every career and racing achievement in Apex Velocity 3D is permanently unlocked on your profile.',
      requirementText: `${AIE_ACHIEVEMENTS.length}/${AIE_ACHIEVEMENTS.length} unlocked`,
      rewardCredits: 0,
      rewardXp: 0,
      progressTrackable: true,
      currentValue: AIE_ACHIEVEMENTS.length,
      targetValue: AIE_ACHIEVEMENTS.length,
      unit: 'achievements',
      progressPercent: 100,
      rationale: 'You have cleared every tracked milestone in the game — keep chasing personal best speeds and scores.',
      allUnlocked: true,
    };
  }

  const scored = locked.map((def) => {
    const currentVal = computeMetricCurrentValue(def, profile);
    const hasProgress = currentVal !== null && def.targetValue > 0;
    const ratio = hasProgress
      ? Math.max(0, Math.min(1, currentVal / def.targetValue))
      : 0;
    // Slight preference for lower target requirements when both are at 0% (e.g., First Ride for new players)
    const tieBreak = 1 / (1 + def.targetValue * 0.01);
    const score = hasProgress ? ratio * 100 + tieBreak * 8 : tieBreak;
    return {
      def,
      currentVal,
      ratio,
      score,
    };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  const currentVal = best.currentVal;
  const percent =
    currentVal !== null && best.def.targetValue > 0
      ? Math.min(100, Math.round((currentVal / best.def.targetValue) * 100))
      : null;

  const remaining =
    currentVal !== null
      ? Math.max(0, Number((best.def.targetValue - currentVal).toFixed(1)))
      : null;

  let rationale: string;
  if (remaining === 0 && currentVal !== null) {
    rationale = 'Your current stats meet this threshold — finish one more run so the game awards and records it.';
  } else if (remaining !== null && percent !== null && percent >= 50) {
    rationale = `You are already ${percent}% of the way there — just ${remaining} ${best.def.unit} remaining.`;
  } else if (best.def.id === 'ach-first-ride') {
    rationale = 'Ideal opening milestone: complete a single ride in any mode to unlock your first achievement bonus.';
  } else if (remaining !== null) {
    rationale = `Closest tracked milestone in your career: ${remaining} ${best.def.unit} left to earn ${best.def.rewardCredits.toLocaleString('en-US')} CR.`;
  } else {
    rationale = 'Next eligible locked achievement based on your current career progression.';
  }

  return {
    achievementId: best.def.id,
    title: best.def.title,
    description: best.def.description,
    requirementText: `${best.def.targetValue} ${best.def.unit}`,
    rewardCredits: best.def.rewardCredits,
    rewardXp: best.def.rewardXp,
    progressTrackable: currentVal !== null,
    currentValue: currentVal,
    targetValue: currentVal !== null ? best.def.targetValue : null,
    unit: currentVal !== null ? best.def.unit : null,
    progressPercent: percent,
    rationale,
    allUnlocked: false,
  };
}
