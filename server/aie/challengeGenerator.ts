import {
  AIE_ENGINE_VERSION,
  getUtcDateKey,
  getUtcMidnightExpiryIso,
} from './gameCatalog.ts';
import type {
  AIECategory,
  AIEDailyChallengeRecord,
  AIEDifficulty,
  AIEParsedPlayerProfile,
  AIEPlayerAnalysis,
  AIETrackingMode,
} from './types.ts';

interface ChallengeTemplate {
  id: string;
  category: AIECategory;
  trackingMode: AIETrackingMode;
  recommendedMode: string;
  titlePool: string[];
  descriptionFor: (ctx: {
    target: number;
    bikeModel: string;
    tunedPart: string | null;
    isFlying: boolean;
  }) => string;
  unit: string;
  baseTarget: (level: number, bikeTopSpeed: number) => number;
  baseCredits: number;
  baseXp: number;
  requiresPoliceMode?: boolean;
  requiresCareerRemaining?: boolean;
}

const CHALLENGE_TEMPLATES: readonly ChallengeTemplate[] = [
  {
    id: 'tpl-dist',
    category: 'distance',
    trackingMode: 'cumulative',
    recommendedMode: 'Highway Rush / Free Ride',
    titlePool: ['Precision Highway Run', 'Expressway Endurance Loop', 'Asphalt Mileage Push'],
    descriptionFor: ({ target, bikeModel, tunedPart }) =>
      tunedPart
        ? `Cover ${target} km across highway modes on your ${bikeModel}, putting your upgraded ${tunedPart.toLowerCase()} to work.`
        : `Cover ${target} km across any highway mode on your ${bikeModel} to lock in daily distance credits.`,
    unit: 'km',
    baseTarget: (level) => Math.min(35, Math.max(4, Math.round(5 + level * 1.4))),
    baseCredits: 2800,
    baseXp: 300,
  },
  {
    id: 'tpl-overtake',
    category: 'overtake',
    trackingMode: 'cumulative',
    recommendedMode: 'Traffic Challenge',
    titlePool: ['Clean Corridor Passes', 'Traffic Flow Specialist', 'Slipstream Pass Run'],
    descriptionFor: ({ target, bikeModel, tunedPart }) =>
      tunedPart
        ? `Execute ${target} clean vehicle overtakes with your ${bikeModel} and upgraded ${tunedPart.toLowerCase()}.`
        : `Execute ${target} clean traffic overtakes in active expressway lanes without collisions.`,
    unit: 'overtakes',
    baseTarget: (level) => Math.min(60, Math.max(8, Math.round(10 + level * 2.1))),
    baseCredits: 3200,
    baseXp: 340,
  },
  {
    id: 'tpl-nearmiss',
    category: 'near-miss',
    trackingMode: 'cumulative',
    recommendedMode: 'Endless Highway',
    titlePool: ['Razor Lane Thread', 'Close Quarters Run', 'Zero-Contact Precision'],
    descriptionFor: ({ target, bikeModel }) =>
      `Thread ${target} near-miss passes past traffic vehicles at speed without making contact on your ${bikeModel}.`,
    unit: 'near misses',
    baseTarget: (level) => Math.min(36, Math.max(5, Math.round(6 + level * 1.3))),
    baseCredits: 3600,
    baseXp: 380,
  },
  {
    id: 'tpl-speed',
    category: 'speed',
    trackingMode: 'peak',
    recommendedMode: 'Time Trial / Free Ride',
    titlePool: ['Telemetry Speed Gate', 'Redline Straight Sprint', 'Terminal Aero Check'],
    descriptionFor: ({ target, bikeModel, isFlying }) =>
      isFlying
        ? `Push your flying ${bikeModel} cleanly past ${target} km/h on an open expressway stretch.`
        : `Reach ${target} km/h during any live highway run on your ${bikeModel} using throttle and boost.`,
    unit: 'km/h',
    baseTarget: (level, bikeTopSpeed) => {
      const cap = Math.max(220, Math.round(bikeTopSpeed * 0.92));
      const scaled = Math.round(215 + Math.min(10, level) * 8);
      return Math.min(cap, Math.max(210, scaled));
    },
    baseCredits: 3400,
    baseXp: 360,
  },
  {
    id: 'tpl-survival',
    category: 'survival',
    trackingMode: 'streak',
    recommendedMode: 'Free Ride / Endless Highway',
    titlePool: ['Clean Stint Protocol', 'Unbroken Rhythm Run', 'Zero-Incident Stint'],
    descriptionFor: ({ target, tunedPart }) =>
      tunedPart
        ? `Ride ${target} continuous seconds in live traffic with zero impacts using your upgraded ${tunedPart.toLowerCase()}.`
        : `Ride ${target} continuous seconds in live expressway traffic without colliding.`,
    unit: 's',
    baseTarget: (level) => Math.min(110, Math.max(25, Math.round(30 + level * 3.5))),
    baseCredits: 3300,
    baseXp: 350,
  },
  {
    id: 'tpl-wheelie',
    category: 'wheelie',
    trackingMode: 'cumulative',
    recommendedMode: 'Wheelie Challenge',
    titlePool: ['Balance Point Session', 'Front-End Lift Trial', 'Rear-Wheel Control Run'],
    descriptionFor: ({ target }) =>
      `Hold a wheelie for ${target} total seconds across any highway run today.`,
    unit: 's',
    baseTarget: (level) => Math.min(26, Math.max(4, Math.round(5 + level * 0.9))),
    baseCredits: 3000,
    baseXp: 320,
  },
  {
    id: 'tpl-traffic',
    category: 'traffic',
    trackingMode: 'cumulative',
    recommendedMode: 'Traffic Challenge',
    titlePool: ['Commuter Corridor Sweep', 'Peak Hour Navigation', 'Multi-Lane Mastery'],
    descriptionFor: ({ target }) =>
      `Clear ${target} highway traffic overtakes through sedans, SUVs, vans, buses, and trucks today.`,
    unit: 'overtakes',
    baseTarget: (level) => Math.min(55, Math.max(10, Math.round(12 + level * 1.9))),
    baseCredits: 3100,
    baseXp: 330,
  },
  {
    id: 'tpl-police',
    category: 'police-escape',
    trackingMode: 'event',
    recommendedMode: 'Police Chase',
    titlePool: ['Patrol Breakout Run', 'Highway Pursuit Evasion', 'Blue-Light Escape'],
    descriptionFor: ({ tunedPart }) =>
      tunedPart
        ? `Escape a Police Chase pursuit today using your upgraded ${tunedPart.toLowerCase()} to hold clean lines past patrol units.`
        : `Complete and successfully evade 1 Police Chase pursuit in any difficulty tier today.`,
    unit: 'escape',
    baseTarget: () => 1,
    baseCredits: 4200,
    baseXp: 460,
    requiresPoliceMode: true,
  },
  {
    id: 'tpl-career',
    category: 'career-mission',
    trackingMode: 'event',
    recommendedMode: 'Career Mode',
    titlePool: ['Career Advancement Run', 'Championship Step-Up', 'Grid Qualifier Clear'],
    descriptionFor: () =>
      'Complete 1 Career mission event today to advance your championship chapter progress.',
    unit: 'mission',
    baseTarget: () => 1,
    baseCredits: 4000,
    baseXp: 440,
    requiresCareerRemaining: true,
  },
];

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function findHighestUpgradedPartLabel(analysis: AIEPlayerAnalysis): string | null {
  const ups = analysis.selectedBikeUpgrades;
  const entries: { label: string; stage: number }[] = [
    { label: 'Track Slick Tyres', stage: ups.tires },
    { label: 'Carbon-Ceramic Brakes', stage: ups.brakes },
    { label: 'Engine Performance', stage: ups.engine },
    { label: 'ECU & Acceleration', stage: ups.acceleration },
    { label: 'Titanium Exhaust', stage: ups.exhaust },
    { label: 'Close-Ratio Gearbox', stage: ups.gearbox },
    { label: 'Chassis & Handling', stage: ups.handling },
    { label: 'Race Suspension', stage: ups.suspension },
  ];
  entries.sort((a, b) => b.stage - a.stage);
  return entries[0].stage > 0 ? entries[0].label : null;
}

/**
 * Generates exactly one trackable, non-repetitive daily challenge per player per UTC day.
 * Inspects completedMissionIds, saveData.dailyChallenges, and recent challenge history
 * to prevent repeating active or recently cleared tasks.
 */
export function generateDailyChallenge(params: {
  profile: AIEParsedPlayerProfile;
  analysis: AIEPlayerAnalysis;
  recentHistory: Pick<AIEDailyChallengeRecord, 'category' | 'title' | 'dateKey'>[];
  now?: Date;
  variantNonce?: number;
}): AIEDailyChallengeRecord {
  const now = params.now ?? new Date();
  const dateKey = getUtcDateKey(now);
  const expiresAt = getUtcMidnightExpiryIso(dateKey);

  // Collect recently used categories and titles from both legacy dailyChallenges and AIE history
  const usedTitles = new Set<string>();
  const recentCategories = new Set<string>();

  for (const ch of params.profile.legacyDailyChallenges) {
    usedTitles.add(ch.title.toLowerCase());
    if (ch.type) recentCategories.add(ch.type);
  }
  for (const h of params.recentHistory.slice(-5)) {
    usedTitles.add(h.title.toLowerCase());
    recentCategories.add(h.category);
  }

  // Filter strictly to achievable, trackable templates
  const careerRemaining = params.profile.completedMissionIds.length < 18;
  const eligible = CHALLENGE_TEMPLATES.filter((tpl) => {
    if (tpl.requiresCareerRemaining && !careerRemaining) return false;
    return true;
  });

  // Prefer categories not recently assigned
  const freshCategory = eligible.filter((tpl) => !recentCategories.has(tpl.category));
  const pool = freshCategory.length > 0 ? freshCategory : eligible;

  const seed = hashString(
    `${params.profile.uid}:${dateKey}:${params.profile.completedMissionIds.length}:${params.variantNonce ?? 0}`,
  );
  const chosenTemplate = pool[seed % pool.length];

  // Pick a unique title avoiding active/recent titles
  const unusedTitles = chosenTemplate.titlePool.filter(
    (t) => !usedTitles.has(t.toLowerCase()),
  );
  const title =
    unusedTitles.length > 0
      ? unusedTitles[seed % unusedTitles.length]
      : `${chosenTemplate.titlePool[seed % chosenTemplate.titlePool.length]} (${dateKey.slice(5)})`;

  // Scale difficulty fairly by player level
  const difficulty: AIEDifficulty =
    params.profile.level >= 10 ? 'hard' : params.profile.level >= 4 ? 'medium' : 'easy';
  const difficultyScale =
    difficulty === 'hard' ? 1.55 : difficulty === 'medium' ? 1.25 : 1.0;

  const rawTarget = chosenTemplate.baseTarget(
    params.profile.level,
    params.analysis.selectedBike.topSpeedKmh,
  );
  const targetValue = Math.max(1, rawTarget);

  // Balanced economy reward aligned with existing game mission/daily payouts (2,500–14,000 CR)
  const levelBonus = 1 + Math.min(20, params.profile.level - 1) * 0.08;
  const rewardCredits = Math.min(
    18000,
    Math.max(2500, Math.round((chosenTemplate.baseCredits * difficultyScale * levelBonus) / 100) * 100),
  );
  const rewardXp = Math.min(
    2200,
    Math.max(250, Math.round((chosenTemplate.baseXp * difficultyScale * levelBonus) / 10) * 10),
  );

  const tunedPart = findHighestUpgradedPartLabel(params.analysis);
  const description = chosenTemplate.descriptionFor({
    target: targetValue,
    bikeModel: params.analysis.selectedBike.model,
    tunedPart,
    isFlying: params.analysis.selectedBike.isFlyingBike,
  });

  const challengeId = `aie-${dateKey}`;
  const nowIso = now.toISOString();

  return {
    ownerId: params.profile.uid,
    challengeId,
    dateKey,
    title: title.slice(0, 80),
    description: description.slice(0, 280),
    category: chosenTemplate.category,
    trackingMode: chosenTemplate.trackingMode,
    difficulty,
    targetValue,
    progressValue: 0,
    unit: chosenTemplate.unit,
    rewardCredits,
    rewardXp,
    status: 'active',
    recommendedMode: chosenTemplate.recommendedMode,
    bikeContextId: params.analysis.selectedBike.id,
    engineVersion: AIE_ENGINE_VERSION,
    expiresAt,
    completedAtIso: null,
    claimedAtIso: null,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };
}
