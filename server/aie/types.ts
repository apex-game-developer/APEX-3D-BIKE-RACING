export type AIECategory =
  | 'distance'
  | 'speed'
  | 'overtake'
  | 'near-miss'
  | 'wheelie'
  | 'survival'
  | 'traffic'
  | 'career-mission'
  | 'police-escape';

export type AIETrackingMode = 'cumulative' | 'peak' | 'streak' | 'event';

export type AIEDifficulty = 'easy' | 'medium' | 'hard';

export type AIEChallengeStatus = 'active' | 'completed' | 'claimed' | 'expired';

export interface AIEBikeCatalogEntry {
  id: string;
  manufacturer: string;
  model: string;
  bikeClass: 'Supersport' | 'Superbike' | 'Streetfighter' | 'Hyperbike' | 'Premium Flying';
  horsepower: number;
  topSpeedKmh: number;
  priceCredits: number;
  isFlyingBike: boolean;
  brakeDecelMs2: number;
}

export interface AIEUpgradeCategoryEntry {
  key:
    | 'engine'
    | 'acceleration'
    | 'brakes'
    | 'handling'
    | 'suspension'
    | 'tires'
    | 'exhaust'
    | 'gearbox';
  label: string;
  shortLabel: string;
  effect: string;
}

export interface AIEAchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCredits: number;
  rewardXp: number;
  metric:
    | 'runsCompleted'
    | 'bestTopSpeedKmh'
    | 'totalOvertakes'
    | 'totalNearMisses'
    | 'totalWheelieSec'
    | 'bestSurvivalSec'
    | 'totalDistanceKm'
    | 'unlockedBikeCount'
    | 'chapter1Missions'
    | 'allCareerMissions'
    | 'legendaryDual';
  targetValue: number;
  unit: string;
  trackableProgress: boolean;
}

export interface AIEPlayerRecords {
  bestScore: number;
  bestTopSpeedKmh: number;
  longestRunKm: number;
  totalDistanceKm: number;
  totalOvertakes: number;
  totalNearMisses: number;
  totalWheelieSec: number;
  bestWheelieSec: number;
  bestSurvivalSec: number;
  runsCompleted: number;
}

export interface AIEBikeUpgrades {
  engine: number;
  acceleration: number;
  brakes: number;
  handling: number;
  suspension: number;
  tires: number;
  exhaust: number;
  gearbox: number;
}

export interface AIEDailyChallengeLegacyItem {
  id: string;
  definitionId?: string;
  title: string;
  description?: string;
  type?: string;
  completed?: boolean;
  claimed?: boolean;
}

export interface AIEParsedPlayerProfile {
  uid: string;
  displayName: string;
  level: number;
  xp: number;
  credits: number;
  selectedBikeId: string;
  unlockedBikeIds: string[];
  completedMissionIds: string[];
  unlockedAchievementIds: string[];
  completedRacingMissionIds: string[];
  claimedRacingMissionIds: string[];
  completedPoliceChallengeIds: string[];
  upgrades: Record<string, AIEBikeUpgrades>;
  records: AIEPlayerRecords;
  legacyDailyDateKey: string;
  legacyDailyChallenges: AIEDailyChallengeLegacyItem[];
  sourceValid: boolean;
}

export interface AIEUpgradeOpportunity {
  bikeId: string;
  bikeModel: string;
  category: AIEUpgradeCategoryEntry['key'];
  label: string;
  shortLabel: string;
  currentStage: number;
  nextStage: number;
  costCredits: number;
  affordableNow: boolean;
  shortfallCredits: number;
  priorityScore: number;
  reasonTag: string;
}

export interface AIEBikeTargetOpportunity {
  bike: AIEBikeCatalogEntry;
  affordableNow: boolean;
  shortfallCredits: number;
  speedDeltaKmh: number;
  hpDelta: number;
}

export interface AIEPlayerAnalysis {
  profile: AIEPlayerProfileSummary;
  archetype:
    | 'Rookie Qualifier'
    | 'Progression Climber'
    | 'Streetfighter Specialist'
    | 'Superbike Contender'
    | 'Hyperbike Contender'
    | 'Premium Flight Pursuer'
    | 'Apex Legend';
  selectedBike: AIEBikeCatalogEntry;
  selectedBikeUpgrades: AIEBikeUpgrades;
  totalUpgradeStagesOnSelected: number;
  maxUpgradeStagesPerBike: number;
  bestUpgradeOpportunity: AIEUpgradeOpportunity | null;
  nextAffordableBike: AIEBikeTargetOpportunity | null;
  nextStretchBike: AIEBikeTargetOpportunity | null;
  premiumFlyingTarget: AIEBikeTargetOpportunity | null;
  unownedBikeCount: number;
  careerCompletionRatio: number;
  racingMissionCompletionRatio: number;
  achievementCompletionRatio: number;
  hasZeroCredits: boolean;
  isNewPlayer: boolean;
  hasCompletedAllBikes: boolean;
}

export interface AIEPlayerProfileSummary {
  uid: string;
  displayName: string;
  level: number;
  xp: number;
  credits: number;
  selectedBikeId: string;
  selectedBikeModel: string;
  unlockedBikeCount: number;
  totalBikeCount: number;
  completedMissionCount: number;
  totalCareerMissions: number;
  unlockedAchievementCount: number;
  totalAchievements: number;
}

export interface AIECoachResponse {
  entryId: string;
  advice: string;
  recommendationType:
    | 'upgrade'
    | 'buy-bike'
    | 'save-for-bike'
    | 'save-for-upgrade'
    | 'mission-push'
    | 'endgame-mastery';
  targetId: string;
  targetLabel: string;
  templateId: string;
  engineName: string;
  engineVersion: string;
  providerId: string;
  generatedAtIso: string;
  analysisSnapshot: {
    archetype: AIEPlayerAnalysis['archetype'];
    level: number;
    credits: number;
    selectedBikeModel: string;
    unlockedBikeCount: number;
    affordabilityNote: string;
  };
  rateLimitRemaining: number;
}

export interface AIEDailyChallengeRecord {
  ownerId: string;
  challengeId: string;
  dateKey: string;
  title: string;
  description: string;
  category: AIECategory;
  trackingMode: AIETrackingMode;
  difficulty: AIEDifficulty;
  targetValue: number;
  progressValue: number;
  unit: string;
  rewardCredits: number;
  rewardXp: number;
  status: AIEChallengeStatus;
  recommendedMode: string;
  bikeContextId: string;
  engineVersion: string;
  expiresAt: string;
  completedAtIso: string | null;
  claimedAtIso: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface AIEAchievementRecommendation {
  achievementId: string;
  title: string;
  description: string;
  requirementText: string;
  rewardCredits: number;
  rewardXp: number;
  progressTrackable: boolean;
  currentValue: number | null;
  targetValue: number | null;
  unit: string | null;
  progressPercent: number | null;
  rationale: string;
  allUnlocked: boolean;
}

export interface AIERewardClaimResult {
  txId: string;
  challengeId: string;
  rewardCredits: number;
  rewardXp: number;
  previousCredits: number;
  newCredits: number;
  previousLevel: number;
  newLevel: number;
  previousXp: number;
  newXp: number;
  nextLevelXp: number;
  claimedAtIso: string;
}

/**
 * Provider abstraction allowing a separately trained, independently hosted
 * language model to be attached later without modifying game endpoints or UI.
 */
export interface ApexLanguagePlan {
  kind: 'coach-advice' | 'daily-challenge';
  analysis: AIEPlayerAnalysis;
  recommendationType?: AIECoachResponse['recommendationType'];
  recentTemplateIds: string[];
  deterministicSeed: string;
  extraContext?: Record<string, string | number | boolean | null>;
}

export interface ApexLanguageProvider {
  readonly providerId: string;
  readonly isExternalModel: boolean;
  composeCoachAdvice(plan: ApexLanguagePlan): Promise<{
    sentenceOne: string;
    sentenceTwo: string;
    templateId: string;
  }>;
}
