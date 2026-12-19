import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';
import { defaultAIEEngine } from '../../server/aie/aieEngine.js';
import {
  AIE_ENGINE_NAME,
  AIE_ENGINE_VERSION,
  getUtcDateKey,
} from '../../server/aie/gameCatalog.js';
import {
  applyDeltaToDailyChallenge,
  sanitizeProgressDelta,
  validateChallengeClaim,
} from '../../server/aie/rewardValidator.js';
import type { AIEDailyChallengeRecord } from '../../server/aie/types.js';

/**
 * Deployable Firebase Cloud Functions v2 for project `proverbial-nebula-k6t0w`.
 *
 * Uses Firebase Admin SDK strictly on the server with atomic Firestore transactions,
 * verified Firebase Auth UIDs, optional App Check enforcement, and per-user
 * persisted rate limiting. Contains ZERO Gemini or external generative AI code.
 */
const PROJECT_ID = 'proverbial-nebula-k6t0w';
const DATABASE_ID = 'ai-studio-apexvelocity3dsu-520b8917-afce-4f8d-926e-c7ba13f18443';
const ENFORCE_APP_CHECK = process.env.ENFORCE_APP_CHECK === 'true';
const SAFE_ID_RE = /^[a-zA-Z0-9_\-]+$/;

const app = getApps().length ? getApp() : initializeApp({ projectId: PROJECT_ID });
const db = getFirestore(app, DATABASE_ID);

function assertVerifiedCaller(request: CallableRequest<unknown>): string {
  const uid = request.auth?.uid;
  if (!uid || !SAFE_ID_RE.test(uid)) {
    throw new HttpsError('unauthenticated', 'Google Sign-In is required.');
  }
  if (request.auth?.token?.email_verified !== true) {
    throw new HttpsError('permission-denied', 'Verified email required.');
  }
  return uid;
}

async function enforcePersistedRateLimit(
  uid: string,
  scope: string,
  maxPerMinute: number,
): Promise<number> {
  const metaRef = db.doc(`players/${uid}/aiMeta/rateLimits`);
  const minuteBucket = new Date().toISOString().slice(0, 16);

  return db.runTransaction(async (tx) => {
    const snap = await tx.get(metaRef);
    const data = snap.data() ?? {};
    const key = `${scope}_${minuteBucket}`;
    const currentCount = typeof data[key] === 'number' ? data[key] : 0;

    if (currentCount >= maxPerMinute) {
      throw new HttpsError('resource-exhausted', `Rate limit exceeded for ${scope}. Wait one minute.`);
    }

    tx.set(
      metaRef,
      {
        ownerId: uid,
        [key]: currentCount + 1,
        engineVersion: AIE_ENGINE_VERSION,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

    return Math.max(0, maxPerMinute - (currentCount + 1));
  });
}

export const aieGetOverview = onCall(
  { region: 'us-central1', enforceAppCheck: ENFORCE_APP_CHECK, maxInstances: 10 },
  async (request) => {
    const uid = assertVerifiedCaller(request);
    await enforcePersistedRateLimit(uid, 'overview', 20);

    const playerRef = db.doc(`players/${uid}`);
    const playerSnap = await playerRef.get();
    const { profile, analysis } = defaultAIEEngine.parseAndAnalyze(
      uid,
      playerSnap.exists ? playerSnap.data() : null,
    );

    const todayKey = getUtcDateKey();
    const challengeId = `aie-${todayKey}`;
    const challengeRef = db.doc(`players/${uid}/dailyChallenges/${challengeId}`);

    const activeChallenge = await db.runTransaction(async (tx) => {
      const existing = await tx.get(challengeRef);
      if (existing.exists) {
        return existing.data() as AIEDailyChallengeRecord;
      }

      const historySnap = await db
        .collection(`players/${uid}/dailyChallenges`)
        .orderBy('createdAt', 'desc')
        .limit(8)
        .get();
      const recentHistory = historySnap.docs.map(
        (d) => d.data() as Pick<AIEDailyChallengeRecord, 'category' | 'title' | 'dateKey'>,
      );

      const generated = defaultAIEEngine.createDailyChallenge({
        profile,
        analysis,
        recentHistory,
      });

      tx.create(challengeRef, {
        ownerId: uid,
        challengeId: generated.challengeId,
        dateKey: generated.dateKey,
        title: generated.title,
        description: generated.description,
        category: generated.category,
        trackingMode: generated.trackingMode,
        difficulty: generated.difficulty,
        targetValue: generated.targetValue,
        progressValue: generated.progressValue,
        unit: generated.unit,
        rewardCredits: generated.rewardCredits,
        rewardXp: generated.rewardXp,
        status: generated.status,
        recommendedMode: generated.recommendedMode,
        bikeContextId: generated.bikeContextId,
        engineVersion: generated.engineVersion,
        expiresAt: generated.expiresAt,
        completedAt: null,
        claimedAt: null,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      return generated;
    });

    return {
      engine: defaultAIEEngine.getInfo(),
      playerFound: playerSnap.exists,
      profile: analysis.profile,
      archetype: analysis.archetype,
      dailyChallenge: activeChallenge,
      nextAchievement: defaultAIEEngine.getAchievementRecommendation(profile),
    };
  },
);

export const aieGetCoachAdvice = onCall(
  { region: 'us-central1', enforceAppCheck: ENFORCE_APP_CHECK, maxInstances: 10 },
  async (request) => {
    const uid = assertVerifiedCaller(request);
    const remaining = await enforcePersistedRateLimit(uid, 'coach', 8);

    const playerSnap = await db.doc(`players/${uid}`).get();
    const { profile, analysis } = defaultAIEEngine.parseAndAnalyze(
      uid,
      playerSnap.exists ? playerSnap.data() : null,
    );

    const historySnap = await db
      .collection(`players/${uid}/coachHistory`)
      .orderBy('createdAt', 'desc')
      .limit(5)
      .get();
    const recentTemplateIds = historySnap.docs
      .map((d) => String(d.data().templateId ?? ''))
      .filter(Boolean);

    const advice = await defaultAIEEngine.generateCoachAdvice({
      profile,
      analysis,
      recentTemplateIds,
      rateLimitRemaining: remaining,
    });

    await db.doc(`players/${uid}/coachHistory/${advice.entryId}`).create({
      ownerId: uid,
      entryId: advice.entryId,
      advice: advice.advice,
      templateId: advice.templateId,
      recommendationType: advice.recommendationType,
      targetId: advice.targetId,
      playerLevel: analysis.profile.level,
      playerCredits: analysis.profile.credits,
      selectedBikeId: analysis.selectedBike.id,
      engineVersion: AIE_ENGINE_VERSION,
      createdAt: FieldValue.serverTimestamp(),
    });

    return advice;
  },
);

export const aieSyncDailyProgress = onCall(
  { region: 'us-central1', enforceAppCheck: ENFORCE_APP_CHECK, maxInstances: 10 },
  async (request) => {
    const uid = assertVerifiedCaller(request);
    await enforcePersistedRateLimit(uid, 'sync', 30);

    const challengeId = `aie-${getUtcDateKey()}`;
    const challengeRef = db.doc(`players/${uid}/dailyChallenges/${challengeId}`);
    const payload = request.data as { delta?: unknown } | undefined;
    const delta = sanitizeProgressDelta(payload?.delta);

    return db.runTransaction(async (tx) => {
      const snap = await tx.get(challengeRef);
      if (!snap.exists) {
        return { updated: false, dailyChallenge: null };
      }
      const current = snap.data() as AIEDailyChallengeRecord;
      const next = applyDeltaToDailyChallenge(current, delta);
      if (next.progressValue === current.progressValue && next.status === current.status) {
        return { updated: false, dailyChallenge: current };
      }

      tx.update(challengeRef, {
        progressValue: next.progressValue,
        status: next.status,
        completedAt: next.completedAtIso ? FieldValue.serverTimestamp() : null,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        updated: true,
        justCompleted: current.status !== 'completed' && next.status === 'completed',
        dailyChallenge: next,
      };
    });
  },
);

export const aieClaimDailyReward = onCall(
  { region: 'us-central1', enforceAppCheck: ENFORCE_APP_CHECK, maxInstances: 10 },
  async (request) => {
    const uid = assertVerifiedCaller(request);
    await enforcePersistedRateLimit(uid, 'claim', 10);

    const challengeId =
      typeof (request.data as { challengeId?: unknown })?.challengeId === 'string'
        ? String((request.data as { challengeId: string }).challengeId).trim()
        : '';
    if (!challengeId || !SAFE_ID_RE.test(challengeId)) {
      throw new HttpsError('invalid-argument', 'Invalid challengeId.');
    }

    const txId = `tx-${challengeId}`;
    const playerRef = db.doc(`players/${uid}`);
    const challengeRef = db.doc(`players/${uid}/dailyChallenges/${challengeId}`);
    const txRef = db.doc(`players/${uid}/rewardTransactions/${txId}`);

    return db.runTransaction(async (tx) => {
      const [playerSnap, challengeSnap, txSnap] = await Promise.all([
        tx.get(playerRef),
        tx.get(challengeRef),
        tx.get(txRef),
      ]);

      if (!playerSnap.exists) {
        throw new HttpsError('not-found', 'Player save not found.');
      }

      const { profile } = defaultAIEEngine.parseAndAnalyze(uid, playerSnap.data());
      const challenge = challengeSnap.exists
        ? (challengeSnap.data() as AIEDailyChallengeRecord)
        : null;

      const validation = validateChallengeClaim(uid, profile, challenge, txSnap.exists);
      if (!validation.allowed || !challenge) {
        throw new HttpsError('failed-precondition', validation.reason ?? 'Reward claim denied.');
      }

      tx.update(challengeRef, {
        status: 'claimed',
        claimedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.create(txRef, {
        ownerId: uid,
        txId,
        challengeId,
        rewardCredits: validation.rewardCredits!,
        rewardXp: validation.rewardXp!,
        balanceBefore: validation.previousCredits!,
        balanceAfter: validation.newCredits!,
        engineVersion: AIE_ENGINE_VERSION,
        claimedAt: FieldValue.serverTimestamp(),
      });

      tx.update(playerRef, {
        credits: validation.newCredits!,
        xp: validation.newXp!,
        level: validation.newLevel!,
        updatedAt: FieldValue.serverTimestamp(),
      });

      return {
        txId,
        challengeId,
        rewardCredits: validation.rewardCredits!,
        rewardXp: validation.rewardXp!,
        previousCredits: validation.previousCredits!,
        newCredits: validation.newCredits!,
        previousLevel: validation.previousLevel!,
        newLevel: validation.newLevel!,
        previousXp: validation.previousXp!,
        newXp: validation.newXp!,
        nextLevelXp: validation.nextLevelXp!,
        engineName: AIE_ENGINE_NAME,
      };
    });
  },
);
