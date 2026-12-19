import {
  AIE_ACHIEVEMENTS,
  AIE_MAX_UPGRADE_STAGE,
  AIE_MOTORCYCLE_CATALOG,
  AIE_TOTAL_CAREER_MISSIONS,
  AIE_TOTAL_RACING_MISSIONS,
  AIE_UPGRADE_CATEGORIES,
  AIE_UPGRADE_COSTS,
  findBikeInCatalog,
} from './gameCatalog.ts';
import type {
  AIEBikeTargetOpportunity,
  AIEBikeUpgrades,
  AIEDailyChallengeLegacyItem,
  AIEParsedPlayerProfile,
  AIEPlayerAnalysis,
  AIEPlayerRecords,
  AIEUpgradeOpportunity,
} from './types.ts';

function toSafeInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function toSafeNum(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function toSafeStringArray(value: unknown, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < value.length && out.length < maxLen; i += 1) {
    const item = value[i];
    if (typeof item === 'string' && item.trim().length > 0 && item.length <= 128) {
      const clean = item.trim();
      if (!seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
      }
    }
  }
  return out;
}

function emptyUpgrades(): AIEBikeUpgrades {
  return {
    engine: 0,
    acceleration: 0,
    brakes: 0,
    handling: 0,
    suspension: 0,
    tires: 0,
    exhaust: 0,
    gearbox: 0,
  };
}

function parseBikeUpgrades(raw: unknown): AIEBikeUpgrades {
  if (!raw || typeof raw !== 'object') return emptyUpgrades();
  const obj = raw as Record<string, unknown>;
  return {
    engine: toSafeInt(obj.engine, 0, 0, AIE_MAX_UPGRADE_STAGE),
    acceleration: toSafeInt(obj.acceleration, 0, 0, AIE_MAX_UPGRADE_STAGE),
    brakes: toSafeInt(obj.brakes, 0, 0, AIE_MAX_UPGRADE_STAGE),
    handling: toSafeInt(obj.handling, 0, 0, AIE_MAX_UPGRADE_STAGE),
    suspension: toSafeInt(obj.suspension, 0, 0, AIE_MAX_UPGRADE_STAGE),
    tires: toSafeInt(obj.tires, 0, 0, AIE_MAX_UPGRADE_STAGE),
    exhaust: toSafeInt(obj.exhaust, 0, 0, AIE_MAX_UPGRADE_STAGE),
    gearbox: toSafeInt(obj.gearbox, 0, 0, AIE_MAX_UPGRADE_STAGE),
  };
}

function parseRecords(raw: unknown): AIEPlayerRecords {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    bestScore: toSafeInt(obj.bestScore, 0, 0, 999999999),
    bestTopSpeedKmh: toSafeInt(obj.bestTopSpeedKmh, 0, 0, 1500),
    longestRunKm: toSafeNum(obj.longestRunKm, 0, 0, 100000),
    totalDistanceKm: toSafeNum(obj.totalDistanceKm, 0, 0, 1000000),
    totalOvertakes: toSafeInt(obj.totalOvertakes, 0, 0, 10000000),
    totalNearMisses: toSafeInt(obj.totalNearMisses, 0, 0, 10000000),
    totalWheelieSec: toSafeNum(obj.totalWheelieSec, 0, 0, 10000000),
    bestWheelieSec: toSafeNum(obj.bestWheelieSec, 0, 0, 100000),
    bestSurvivalSec: toSafeNum(obj.bestSurvivalSec, 0, 0, 100000),
    runsCompleted: toSafeInt(obj.runsCompleted, 0, 0, 1000000),
  };
}

/**
 * Safely parses a raw /players/{uid} Firestore document into a validated profile.
 * Never crashes on missing optional fields, malformed arrays, or brand-new accounts.
 */
export function parsePlayerDocument(
  uid: string,
  rawDoc: Record<string, unknown> | null | undefined,
): AIEParsedPlayerProfile {
  const starterId = AIE_MOTORCYCLE_CATALOG[0].id;
  const validBikeIds = new Set(AIE_MOTORCYCLE_CATALOG.map((b) => b.id));
  const data = rawDoc && typeof rawDoc === 'object' ? rawDoc : {};
  const saveData =
    data.saveData && typeof data.saveData === 'object'
      ? (data.saveData as Record<string, unknown>)
      : {};

  const parsedUnlocked = toSafeStringArray(data.unlockedBikeIds, 30).filter((id) =>
    validBikeIds.has(id),
  );
  if (!parsedUnlocked.includes(starterId)) {
    parsedUnlocked.unshift(starterId);
  }

  const rawSelected = typeof data.selectedBikeId === 'string' ? data.selectedBikeId.trim() : '';
  const selectedBikeId = parsedUnlocked.includes(rawSelected) ? rawSelected : starterId;

  const upgradesMap: Record<string, AIEBikeUpgrades> = {};
  if (saveData.upgrades && typeof saveData.upgrades === 'object') {
    for (const [bikeId, val] of Object.entries(saveData.upgrades as Record<string, unknown>)) {
      if (validBikeIds.has(bikeId)) {
        upgradesMap[bikeId] = parseBikeUpgrades(val);
      }
    }
  }
  if (!upgradesMap[selectedBikeId]) {
    upgradesMap[selectedBikeId] = emptyUpgrades();
  }

  const rawDaily =
    saveData.dailyChallenges && typeof saveData.dailyChallenges === 'object'
      ? (saveData.dailyChallenges as Record<string, unknown>)
      : {};
  const legacyDailyDateKey = typeof rawDaily.dateKey === 'string' ? rawDaily.dateKey.slice(0, 16) : '';
  const legacyDailyChallenges: AIEDailyChallengeLegacyItem[] = [];
  if (Array.isArray(rawDaily.challenges)) {
    for (const entry of rawDaily.challenges.slice(0, 10)) {
      if (entry && typeof entry === 'object') {
        const ch = entry as Record<string, unknown>;
        if (typeof ch.id === 'string' && typeof ch.title === 'string') {
          legacyDailyChallenges.push({
            id: ch.id.slice(0, 96),
            definitionId: typeof ch.definitionId === 'string' ? ch.definitionId.slice(0, 64) : undefined,
            title: ch.title.slice(0, 80),
            description: typeof ch.description === 'string' ? ch.description.slice(0, 220) : undefined,
            type: typeof ch.type === 'string' ? ch.type.slice(0, 32) : undefined,
            completed: Boolean(ch.completed),
            claimed: Boolean(ch.claimed),
          });
        }
      }
    }
  }

  const rawName = typeof data.displayName === 'string' ? data.displayName.trim() : '';

  return {
    uid,
    displayName: rawName ? rawName.slice(0, 48) : 'Apex Rider',
    level: toSafeInt(data.level, 1, 1, 500),
    xp: toSafeInt(data.xp, 0, 0, 999999999),
    credits: toSafeInt(data.credits, 0, 0, 999999999),
    selectedBikeId,
    unlockedBikeIds: parsedUnlocked,
    completedMissionIds: toSafeStringArray(data.completedMissionIds, 200),
    unlockedAchievementIds: toSafeStringArray(data.unlockedAchievementIds, 200),
    completedRacingMissionIds: toSafeStringArray(data.completedRacingMissionIds, 200),
    claimedRacingMissionIds: toSafeStringArray(data.claimedRacingMissionIds, 200),
    completedPoliceChallengeIds: toSafeStringArray(data.completedPoliceChallengeIds, 200),
    upgrades: upgradesMap,
    records: parseRecords(saveData.records),
    legacyDailyDateKey,
    legacyDailyChallenges,
    sourceValid: Boolean(rawDoc && typeof rawDoc === 'object'),
  };
}

/**
 * Evaluates a player's progression, garage state, upgrade ROI, and bike unlock options
 * strictly from real game catalog prices and authenticated player state.
 */
export function analyzePlayerState(profile: AIEParsedPlayerProfile): AIEPlayerAnalysis {
  const selectedBike = findBikeInCatalog(profile.selectedBikeId);
  const selectedBikeUpgrades = profile.upgrades[selectedBike.id] ?? emptyUpgrades();
  const ownedSet = new Set(profile.unlockedBikeIds);

  // Evaluate upgrade opportunities on the player's currently equipped motorcycle
  const upgradeOpportunities: AIEUpgradeOpportunity[] = [];
  for (const cat of AIE_UPGRADE_CATEGORIES) {
    const currentStage = selectedBikeUpgrades[cat.key] ?? 0;
    if (currentStage >= AIE_MAX_UPGRADE_STAGE) continue;
    const cost = AIE_UPGRADE_COSTS[currentStage];
    const affordableNow = profile.credits >= cost;

    // Context-aware priority scoring based on bike characteristics & player stats
    let priorityScore = 50 - currentStage * 12;
    let reasonTag = 'balanced gain';

    if (cat.key === 'engine') {
      priorityScore += 20;
      reasonTag = 'raises top speed and horsepower';
    } else if (cat.key === 'acceleration') {
      priorityScore += 18;
      reasonTag = 'sharpens launch torque and 0–100';
    } else if (cat.key === 'tires') {
      priorityScore += profile.records.totalNearMisses >= 10 || selectedBike.topSpeedKmh >= 300 ? 19 : 14;
      reasonTag = 'improves grip, wet traction, and lean control';
    } else if (cat.key === 'brakes') {
      priorityScore += selectedBike.brakeDecelMs2 < 16.2 ? 17 : 11;
      reasonTag = 'shortens stopping distance in dense traffic';
    } else if (cat.key === 'gearbox') {
      priorityScore += 13;
      reasonTag = 'speeds up automatic and manual gear shifts';
    } else if (cat.key === 'exhaust') {
      priorityScore += 12;
      reasonTag = 'reduces drag and boosts top-end output';
    } else if (cat.key === 'handling') {
      priorityScore += profile.records.totalOvertakes >= 15 ? 14 : 10;
      reasonTag = 'sharpens rapid lane changes';
    } else if (cat.key === 'suspension') {
      priorityScore += 9;
      reasonTag = 'steadies high-speed stability';
    }

    if (affordableNow) {
      priorityScore += 15;
    }

    upgradeOpportunities.push({
      bikeId: selectedBike.id,
      bikeModel: selectedBike.model,
      category: cat.key,
      label: cat.label,
      shortLabel: cat.shortLabel,
      currentStage,
      nextStage: currentStage + 1,
      costCredits: cost,
      affordableNow,
      shortfallCredits: Math.max(0, cost - profile.credits),
      priorityScore,
      reasonTag,
    });
  }

  upgradeOpportunities.sort((a, b) => b.priorityScore - a.priorityScore || a.costCredits - b.costCredits);
  const bestUpgradeOpportunity = upgradeOpportunities[0] ?? null;

  // Evaluate unowned bikes strictly from catalog — never recommend an already-owned bike
  const unownedBikes = AIE_MOTORCYCLE_CATALOG.filter((b) => !ownedSet.has(b.id)).sort(
    (a, b) => a.priceCredits - b.priceCredits,
  );

  // Prefer unowned bikes that are strictly better in speed/HP OR the next price-tier step
  const upgradesInPrice = unownedBikes.filter(
    (b) => b.topSpeedKmh >= selectedBike.topSpeedKmh || b.horsepower >= selectedBike.horsepower || b.isFlyingBike,
  );
  const targetPool = upgradesInPrice.length > 0 ? upgradesInPrice : unownedBikes;

  const affordableCandidates = targetPool.filter((b) => b.priceCredits <= profile.credits);
  const nextAffordableBikeRaw =
    affordableCandidates.length > 0
      ? affordableCandidates[affordableCandidates.length - 1]
      : null;

  const stretchCandidates = targetPool.filter((b) => b.priceCredits > profile.credits);
  const nextStretchBikeRaw = stretchCandidates[0] ?? null;

  const premiumFlyingRaw =
    unownedBikes.find((b) => b.isFlyingBike) ?? null;

  const mapBikeTarget = (b: typeof selectedBike | null): AIEBikeTargetOpportunity | null => {
    if (!b) return null;
    return {
      bike: b,
      affordableNow: profile.credits >= b.priceCredits,
      shortfallCredits: Math.max(0, b.priceCredits - profile.credits),
      speedDeltaKmh: b.topSpeedKmh - selectedBike.topSpeedKmh,
      hpDelta: b.horsepower - selectedBike.horsepower,
    };
  };

  const totalUpgradeStagesOnSelected = Object.values(selectedBikeUpgrades).reduce(
    (sum, s) => sum + s,
    0,
  );
  const maxUpgradeStagesPerBike = AIE_UPGRADE_CATEGORIES.length * AIE_MAX_UPGRADE_STAGE;

  const careerCompletionRatio = Math.min(1, profile.completedMissionIds.length / AIE_TOTAL_CAREER_MISSIONS);
  const racingMissionCompletionRatio = Math.min(
    1,
    profile.completedRacingMissionIds.length / AIE_TOTAL_RACING_MISSIONS,
  );
  const achievementCompletionRatio = Math.min(
    1,
    profile.unlockedAchievementIds.length / AIE_ACHIEVEMENTS.length,
  );

  let archetype: AIEPlayerAnalysis['archetype'] = 'Rookie Qualifier';
  if (unownedBikes.length === 0 && achievementCompletionRatio >= 0.75) {
    archetype = 'Apex Legend';
  } else if (profile.unlockedBikeIds.some((id) => findBikeInCatalog(id).isFlyingBike)) {
    archetype = 'Apex Legend';
  } else if (ownedSet.size >= 14 || profile.credits >= 200000) {
    archetype = 'Premium Flight Pursuer';
  } else if (selectedBike.bikeClass === 'Hyperbike' || profile.level >= 12) {
    archetype = 'Hyperbike Contender';
  } else if (ownedSet.size >= 5 || profile.level >= 6) {
    archetype = 'Superbike Contender';
  } else if (selectedBike.bikeClass === 'Streetfighter') {
    archetype = 'Streetfighter Specialist';
  } else if (profile.level >= 2 || profile.records.runsCompleted >= 2) {
    archetype = 'Progression Climber';
  }

  return {
    profile: {
      uid: profile.uid,
      displayName: profile.displayName,
      level: profile.level,
      xp: profile.xp,
      credits: profile.credits,
      selectedBikeId: selectedBike.id,
      selectedBikeModel: selectedBike.model,
      unlockedBikeCount: profile.unlockedBikeIds.length,
      totalBikeCount: AIE_MOTORCYCLE_CATALOG.length,
      completedMissionCount: profile.completedMissionIds.length,
      totalCareerMissions: AIE_TOTAL_CAREER_MISSIONS,
      unlockedAchievementCount: profile.unlockedAchievementIds.length,
      totalAchievements: AIE_ACHIEVEMENTS.length,
    },
    archetype,
    selectedBike,
    selectedBikeUpgrades,
    totalUpgradeStagesOnSelected,
    maxUpgradeStagesPerBike,
    bestUpgradeOpportunity,
    nextAffordableBike: mapBikeTarget(nextAffordableBikeRaw),
    nextStretchBike: mapBikeTarget(nextStretchBikeRaw),
    premiumFlyingTarget: mapBikeTarget(premiumFlyingRaw),
    unownedBikeCount: unownedBikes.length,
    careerCompletionRatio,
    racingMissionCompletionRatio,
    achievementCompletionRatio,
    hasZeroCredits: profile.credits === 0,
    isNewPlayer: profile.records.runsCompleted === 0 && profile.completedMissionIds.length === 0 && profile.level === 1,
    hasCompletedAllBikes: unownedBikes.length === 0,
  };
}
