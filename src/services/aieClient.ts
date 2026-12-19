import { auth } from '../firebase/firebase';

export interface AIEEngineInfo {
  name: string;
  version: string;
  providerId: string;
  isExternalModel: boolean;
  usesGemini: boolean;
}

export interface AIEPlayerSummary {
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

export interface AIEDailyChallengeDTO {
  ownerId: string;
  challengeId: string;
  dateKey: string;
  title: string;
  description: string;
  category:
    | 'distance'
    | 'speed'
    | 'overtake'
    | 'near-miss'
    | 'wheelie'
    | 'survival'
    | 'traffic'
    | 'career-mission'
    | 'police-escape';
  trackingMode: 'cumulative' | 'peak' | 'streak' | 'event';
  difficulty: 'easy' | 'medium' | 'hard';
  targetValue: number;
  progressValue: number;
  unit: string;
  rewardCredits: number;
  rewardXp: number;
  status: 'active' | 'completed' | 'claimed' | 'expired';
  recommendedMode: string;
  bikeContextId: string;
  engineVersion: string;
  expiresAt: string;
  completedAtIso: string | null;
  claimedAtIso: string | null;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface AIEAchievementRecDTO {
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

export interface AIEOverviewResponse {
  engine: AIEEngineInfo;
  playerFound: boolean;
  profile: AIEPlayerSummary;
  archetype: string;
  selectedBike: {
    id: string;
    model: string;
    bikeClass: string;
    horsepower: number;
    topSpeedKmh: number;
    isFlyingBike: boolean;
    upgradesFitted: number;
    maxUpgrades: number;
  };
  legacyDailySummary: {
    dateKey: string;
    total: number;
    completed: number;
  };
  dailyChallenge: AIEDailyChallengeDTO | null;
  nextAchievement: AIEAchievementRecDTO;
  persistenceNotice: string | null;
}

export interface AIECoachResponseDTO {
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
    archetype: string;
    level: number;
    credits: number;
    selectedBikeModel: string;
    unlockedBikeCount: number;
    affordabilityNote: string;
  };
  rateLimitRemaining: number;
}

export interface AIEClaimResponseDTO {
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
  engineName: string;
}

export interface AIEGameplaySyncDelta {
  deltaDistanceKm: number;
  deltaOvertakes: number;
  deltaNearMisses: number;
  deltaWheelieSec: number;
  peakSpeedKmh: number;
  bestSurvivalSec: number;
  policeEscapedCount: number;
  careerMissionCompletedCount: number;
}

export interface AIESyncResponseDTO {
  updated: boolean;
  justCompleted?: boolean;
  dailyChallenge: AIEDailyChallengeDTO | null;
}

export class AIEClientError extends Error {
  public readonly status: number;
  public readonly retryAfterSec?: number;

  constructor(status: number, message: string, retryAfterSec?: number) {
    super(message);
    this.status = status;
    this.retryAfterSec = retryAfterSec;
  }
}

async function getBearerToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new AIEClientError(401, 'Sign in with Google to connect to the Apex Intelligence Engine backend.');
  }
  return user.getIdToken();
}

async function postAIE<T>(endpoint: string, body: Record<string, unknown> = {}): Promise<T> {
  const token = await getBearerToken();

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AIEClientError(
      0,
      'Apex Intelligence Engine backend is currently unreachable. Check your connection and retry.',
    );
  }

  let json: Record<string, unknown> = {};
  try {
    json = (await res.json()) as Record<string, unknown>;
  } catch {
    // Non-JSON response body
  }

  if (!res.ok) {
    const message =
      typeof json.error === 'string' && json.error
        ? json.error
        : `Backend request failed (${res.status}).`;
    const retryAfterSec =
      typeof json.retryAfterSec === 'number'
        ? json.retryAfterSec
        : Number(res.headers.get('Retry-After')) || undefined;
    throw new AIEClientError(res.status, message, retryAfterSec);
  }

  return json as unknown as T;
}

export async function fetchAIEOverview(): Promise<AIEOverviewResponse> {
  return postAIE<AIEOverviewResponse>('/api/aie/overview');
}

export async function requestAIECoachAdvice(nonce?: number): Promise<AIECoachResponseDTO> {
  return postAIE<AIECoachResponseDTO>('/api/aie/coach', { nonce: nonce ?? Date.now() });
}

export async function syncAIEDailyProgress(
  delta: AIEGameplaySyncDelta,
): Promise<AIESyncResponseDTO> {
  return postAIE<AIESyncResponseDTO>('/api/aie/daily-challenge/sync', { delta });
}

export async function claimAIEDailyReward(
  challengeId: string,
): Promise<AIEClaimResponseDTO> {
  return postAIE<AIEClaimResponseDTO>('/api/aie/daily-challenge/claim', { challengeId });
}
