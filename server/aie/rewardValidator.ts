import { getUtcDateKey, xpRequiredForLevel } from './gameCatalog.ts';
import type { AIEDailyChallengeRecord, AIEParsedPlayerProfile } from './types.ts';

export interface ProgressSyncDelta {
  deltaDistanceKm: number;
  deltaOvertakes: number;
  deltaNearMisses: number;
  deltaWheelieSec: number;
  peakSpeedKmh: number;
  bestSurvivalSec: number;
  policeEscapedCount: number;
  careerMissionCompletedCount: number;
}

export function sanitizeProgressDelta(raw: unknown): ProgressSyncDelta {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const clamp = (v: unknown, max: number): number =>
    typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.min(max, v) : 0;

  return {
    deltaDistanceKm: Number(clamp(obj.deltaDistanceKm, 250).toFixed(3)),
    deltaOvertakes: Math.floor(clamp(obj.deltaOvertakes, 500)),
    deltaNearMisses: Math.floor(clamp(obj.deltaNearMisses, 500)),
    deltaWheelieSec: Number(clamp(obj.deltaWheelieSec, 1800).toFixed(2)),
    peakSpeedKmh: Math.floor(clamp(obj.peakSpeedKmh, 1200)),
    bestSurvivalSec: Number(clamp(obj.bestSurvivalSec, 3600).toFixed(1)),
    policeEscapedCount: Math.floor(clamp(obj.policeEscapedCount, 10)),
    careerMissionCompletedCount: Math.floor(clamp(obj.careerMissionCompletedCount, 10)),
  };
}

/**
 * Applies validated gameplay progress against the active daily challenge.
 * Respects expiry dateKey and terminal claimed/completed statuses.
 */
export function applyDeltaToDailyChallenge(
  challenge: AIEDailyChallengeRecord,
  delta: ProgressSyncDelta,
  now: Date = new Date(),
): AIEDailyChallengeRecord {
  const todayKey = getUtcDateKey(now);
  if (challenge.status === 'claimed' || challenge.status === 'expired') {
    return challenge;
  }
  if (challenge.dateKey !== todayKey) {
    return {
      ...challenge,
      status: 'expired',
      updatedAtIso: now.toISOString(),
    };
  }
  if (challenge.status === 'completed') {
    return challenge;
  }

  let next = challenge.progressValue;
  switch (challenge.category) {
    case 'distance':
      next = challenge.progressValue + delta.deltaDistanceKm;
      break;
    case 'overtake':
    case 'traffic':
      next = challenge.progressValue + delta.deltaOvertakes;
      break;
    case 'near-miss':
      next = challenge.progressValue + delta.deltaNearMisses;
      break;
    case 'wheelie':
      next = challenge.progressValue + delta.deltaWheelieSec;
      break;
    case 'speed':
      next = Math.max(challenge.progressValue, delta.peakSpeedKmh);
      break;
    case 'survival':
      next = Math.max(challenge.progressValue, delta.bestSurvivalSec);
      break;
    case 'police-escape':
      next = challenge.progressValue + delta.policeEscapedCount;
      break;
    case 'career-mission':
      next = challenge.progressValue + delta.careerMissionCompletedCount;
      break;
  }

  const rounded =
    challenge.category === 'distance' || challenge.category === 'wheelie' || challenge.category === 'survival'
      ? Number(next.toFixed(3))
      : Math.floor(next);

  const clamped = Math.min(challenge.targetValue, Math.max(challenge.progressValue, rounded));
  const completedNow = clamped >= challenge.targetValue;
  const nowIso = now.toISOString();

  return {
    ...challenge,
    progressValue: completedNow ? challenge.targetValue : clamped,
    status: completedNow ? 'completed' : 'active',
    completedAtIso: completedNow ? nowIso : null,
    updatedAtIso: nowIso,
  };
}

export interface ClaimValidationResult {
  allowed: boolean;
  reason?: string;
  httpStatus?: number;
  txId?: string;
  rewardCredits?: number;
  rewardXp?: number;
  previousCredits?: number;
  newCredits?: number;
  previousLevel?: number;
  newLevel?: number;
  previousXp?: number;
  newXp?: number;
  nextLevelXp?: number;
}

/**
 * Strictly validates a reward claim on the server before any credit mutation occurs.
 */
export function validateChallengeClaim(
  uid: string,
  profile: AIEParsedPlayerProfile,
  challenge: AIEDailyChallengeRecord | null,
  existingTxExists: boolean,
  now: Date = new Date(),
): ClaimValidationResult {
  if (!challenge) {
    return { allowed: false, httpStatus: 404, reason: 'Daily challenge not found for your account.' };
  }
  if (challenge.ownerId !== uid) {
    return { allowed: false, httpStatus: 403, reason: 'Challenge ownership mismatch.' };
  }
  if (existingTxExists || challenge.status === 'claimed') {
    return { allowed: false, httpStatus: 409, reason: 'This daily challenge reward has already been claimed.' };
  }
  if (challenge.dateKey !== getUtcDateKey(now) || challenge.status === 'expired') {
    return { allowed: false, httpStatus: 410, reason: 'This daily challenge has expired. Refresh for today’s task.' };
  }
  if (challenge.progressValue < challenge.targetValue || challenge.status !== 'completed') {
    return {
      allowed: false,
      httpStatus: 400,
      reason: `Challenge incomplete (${challenge.progressValue}/${challenge.targetValue} ${challenge.unit}).`,
    };
  }

  // Defensive economy bounds check
  const rewardCredits = Math.min(18000, Math.max(500, Math.round(challenge.rewardCredits)));
  const rewardXp = Math.min(2200, Math.max(50, Math.round(challenge.rewardXp)));

  let newXp = profile.xp + rewardXp;
  let newLevel = profile.level;
  while (newXp >= xpRequiredForLevel(newLevel) && newLevel < 500) {
    newXp -= xpRequiredForLevel(newLevel);
    newLevel += 1;
  }

  const newCredits = Math.min(999999999, profile.credits + rewardCredits);

  return {
    allowed: true,
    txId: `tx-${challenge.challengeId}`,
    rewardCredits,
    rewardXp,
    previousCredits: profile.credits,
    newCredits,
    previousLevel: profile.level,
    newLevel,
    previousXp: profile.xp,
    newXp,
    nextLevelXp: xpRequiredForLevel(newLevel),
  };
}
