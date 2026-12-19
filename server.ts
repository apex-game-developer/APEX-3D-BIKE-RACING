import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { defaultAIEEngine } from './server/aie/aieEngine.ts';
import {
  AIE_ENGINE_NAME,
  AIE_ENGINE_VERSION,
  getUtcDateKey,
} from './server/aie/gameCatalog.ts';
import {
  FIREBASE_PROJECT_ID,
  FIRESTORE_DATABASE_ID,
  FirestoreRestError,
  fsAtomicCommit,
  fsGetDoc,
  fsListSubcollection,
} from './server/aie/firestoreRest.ts';
import { UserRateLimiter } from './server/aie/rateLimiter.ts';
import {
  applyDeltaToDailyChallenge,
  sanitizeProgressDelta,
  validateChallengeClaim,
} from './server/aie/rewardValidator.ts';
import type { AIEDailyChallengeRecord } from './server/aie/types.ts';

// Initialize Firebase Admin ONLY for ID token verification (zero IAM role required).
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: FIREBASE_PROJECT_ID });
const adminAuth = getAuth(adminApp);

const rateLimiter = new UserRateLimiter();
const SAFE_ID_RE = /^[a-zA-Z0-9_\-]+$/;

interface AuthenticatedRequest extends Request {
  verifiedUid?: string;
  verifiedEmail?: string;
  verifiedEmailFlag?: boolean;
  idToken?: string;
}

function getRequestOrigin(req: Request): string | null {
  const origin = req.headers.origin;
  return typeof origin === 'string' ? origin : null;
}

function buildDailyDocPayload(record: AIEDailyChallengeRecord): Record<string, unknown> {
  return {
    ownerId: record.ownerId,
    challengeId: record.challengeId,
    dateKey: record.dateKey,
    title: record.title,
    description: record.description,
    category: record.category,
    trackingMode: record.trackingMode,
    difficulty: record.difficulty,
    targetValue: record.targetValue,
    progressValue: record.progressValue,
    unit: record.unit,
    rewardCredits: record.rewardCredits,
    rewardXp: record.rewardXp,
    status: record.status,
    recommendedMode: record.recommendedMode,
    bikeContextId: record.bikeContextId,
    engineVersion: record.engineVersion,
    expiresAt: record.expiresAt,
    completedAt: record.completedAtIso ? new Date(record.completedAtIso) : null,
    claimedAt: record.claimedAtIso ? new Date(record.claimedAtIso) : null,
  };
}

function hydrateChallengeRecord(raw: Record<string, unknown>): AIEDailyChallengeRecord | null {
  if (
    typeof raw.ownerId !== 'string' ||
    typeof raw.challengeId !== 'string' ||
    typeof raw.dateKey !== 'string' ||
    typeof raw.title !== 'string' ||
    typeof raw.description !== 'string' ||
    typeof raw.targetValue !== 'number'
  ) {
    return null;
  }
  const nowIso = new Date().toISOString();
  return {
    ownerId: raw.ownerId,
    challengeId: raw.challengeId,
    dateKey: raw.dateKey,
    title: raw.title,
    description: raw.description,
    category: (raw.category as AIEDailyChallengeRecord['category']) ?? 'distance',
    trackingMode: (raw.trackingMode as AIEDailyChallengeRecord['trackingMode']) ?? 'cumulative',
    difficulty: (raw.difficulty as AIEDailyChallengeRecord['difficulty']) ?? 'easy',
    targetValue: raw.targetValue,
    progressValue: typeof raw.progressValue === 'number' ? raw.progressValue : 0,
    unit: typeof raw.unit === 'string' ? raw.unit : 'km',
    rewardCredits: typeof raw.rewardCredits === 'number' ? raw.rewardCredits : 2500,
    rewardXp: typeof raw.rewardXp === 'number' ? raw.rewardXp : 250,
    status: (raw.status as AIEDailyChallengeRecord['status']) ?? 'active',
    recommendedMode: typeof raw.recommendedMode === 'string' ? raw.recommendedMode : 'Free Ride',
    bikeContextId: typeof raw.bikeContextId === 'string' ? raw.bikeContextId : 'vortex-r299',
    engineVersion: typeof raw.engineVersion === 'string' ? raw.engineVersion : AIE_ENGINE_VERSION,
    expiresAt: typeof raw.expiresAt === 'string' ? raw.expiresAt : nowIso,
    completedAtIso: typeof raw.completedAt === 'string' ? raw.completedAt : null,
    claimedAtIso: typeof raw.claimedAt === 'string' ? raw.claimedAt : null,
    createdAtIso: typeof raw.createdAt === 'string' ? raw.createdAt : nowIso,
    updatedAtIso: typeof raw.updatedAt === 'string' ? raw.updatedAt : nowIso,
  };
}

/**
 * Verifies Firebase Authentication Bearer token strictly on the server.
 * Never trusts any UID supplied inside request body or query params.
 */
async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Authentication required. Please sign in with Google to use Apex Intelligence Engine.',
      });
      return;
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token || token.length > 4096) {
      res.status(401).json({ error: 'Invalid authentication token format.' });
      return;
    }

    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.uid || !SAFE_ID_RE.test(decoded.uid)) {
      res.status(403).json({ error: 'Invalid authenticated user identifier.' });
      return;
    }
    if (decoded.email_verified !== true) {
      res.status(403).json({ error: 'Verified email required to access player data.' });
      return;
    }

    req.verifiedUid = decoded.uid;
    req.verifiedEmail = decoded.email;
    req.verifiedEmailFlag = Boolean(decoded.email_verified);
    req.idToken = token;
    next();
  } catch {
    res.status(401).json({
      error: 'Your session expired or could not be verified. Please sign in again.',
    });
  }
}

function mapFirestoreError(res: Response, error: unknown, fallbackMessage: string): void {
  if (error instanceof FirestoreRestError) {
    if (error.status === 403) {
      res.status(403).json({
        error: 'Firestore permission denied for this operation. Verify your sign-in and deployed security rules.',
      });
      return;
    }
    if (error.status === 409 || error.status === 400) {
      const msg = error.message.toLowerCase();
      if (msg.includes('already exists') || msg.includes('failed_precondition')) {
        res.status(409).json({
          error: 'Concurrent or duplicate update detected. Please refresh and try again.',
        });
        return;
      }
    }
    res.status(502).json({
      error: 'Database service temporarily unavailable. Please try again shortly.',
    });
    return;
  }
  console.error('[AIE Backend Error]', fallbackMessage);
  res.status(500).json({ error: fallbackMessage });
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

// Security headers & same-origin enforcement for API routes
app.use('/api', (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  const origin = getRequestOrigin(req);
  const host = req.headers['x-forwarded-host'] ?? req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === String(host)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
      }
    } catch {
      // Ignore malformed origin header
    }
  }
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.status(204).end();
    return;
  }
  next();
});

// Public metadata health check (zero secrets, zero player data)
app.get('/api/aie/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    engine: defaultAIEEngine.getInfo(),
    projectId: FIREBASE_PROJECT_ID,
    databaseId: FIRESTORE_DATABASE_ID,
    cloudFunctionsPackaged: true,
    usesGemini: false,
    timestamp: new Date().toISOString(),
  });
});

// 1. Overview: Retrieve /players/{uid}, ensure today's daily challenge, recommend next achievement
app.post('/api/aie/overview', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.verifiedUid!;
  const idToken = req.idToken!;

  const rl = rateLimiter.check(uid, 'overview', 20, 60_000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({
      error: `Too many requests. Wait ${rl.retryAfterSec}s before refreshing Garage HQ.`,
    });
    return;
  }

  try {
    const playerDoc = await fsGetDoc(idToken, ['players', uid]);
    const { profile, analysis } = defaultAIEEngine.parseAndAnalyze(
      uid,
      playerDoc?.data ?? null,
    );

    const todayKey = getUtcDateKey();
    const todayChallengeId = `aie-${todayKey}`;
    let activeChallenge: AIEDailyChallengeRecord | null = null;
    let persistenceNotice: string | null = null;

    if (playerDoc) {
      try {
        const existingDoc = await fsGetDoc(idToken, ['players', uid, 'dailyChallenges', todayChallengeId]);
        if (existingDoc) {
          activeChallenge = hydrateChallengeRecord(existingDoc.data);
        }

        if (!activeChallenge) {
          const historyDocs = await fsListSubcollection(idToken, ['players', uid, 'dailyChallenges'], 10);
          const recentHistory = historyDocs
            .map((d) => hydrateChallengeRecord(d.data))
            .filter((r): r is AIEDailyChallengeRecord => Boolean(r));

          const generated = defaultAIEEngine.createDailyChallenge({
            profile,
            analysis,
            recentHistory,
          });

          try {
            await fsAtomicCommit(idToken, [
              {
                segments: ['players', uid, 'dailyChallenges', generated.challengeId],
                data: buildDailyDocPayload(generated),
                serverTimestampFields: ['createdAt', 'updatedAt'],
                precondition: { exists: false },
              },
            ]);
            activeChallenge = generated;
          } catch (commitErr) {
            // If a concurrent refresh won the race, read the persisted challenge cleanly
            if (commitErr instanceof FirestoreRestError && (commitErr.status === 409 || commitErr.status === 400)) {
              const reread = await fsGetDoc(idToken, ['players', uid, 'dailyChallenges', todayChallengeId]);
              activeChallenge = reread ? hydrateChallengeRecord(reread.data) : generated;
            } else {
              throw commitErr;
            }
          }
        }
      } catch (subErr) {
        if (subErr instanceof FirestoreRestError && subErr.status === 403) {
          persistenceNotice =
            'Firestore rules for dailyChallenges subcollection are not deployed yet — showing computed task without saving.';
          activeChallenge = defaultAIEEngine.createDailyChallenge({
            profile,
            analysis,
            recentHistory: [],
          });
        } else {
          throw subErr;
        }
      }
    } else {
      persistenceNotice = 'Cloud player profile not initialized yet. Play a ride or re-save to sync.';
      activeChallenge = defaultAIEEngine.createDailyChallenge({
        profile,
        analysis,
        recentHistory: [],
      });
    }

    const achievementRec = defaultAIEEngine.getAchievementRecommendation(profile);

    res.json({
      engine: defaultAIEEngine.getInfo(),
      playerFound: Boolean(playerDoc),
      profile: analysis.profile,
      archetype: analysis.archetype,
      selectedBike: {
        id: analysis.selectedBike.id,
        model: analysis.selectedBike.model,
        bikeClass: analysis.selectedBike.bikeClass,
        horsepower: analysis.selectedBike.horsepower,
        topSpeedKmh: analysis.selectedBike.topSpeedKmh,
        isFlyingBike: analysis.selectedBike.isFlyingBike,
        upgradesFitted: analysis.totalUpgradeStagesOnSelected,
        maxUpgrades: analysis.maxUpgradeStagesPerBike,
      },
      legacyDailySummary: {
        dateKey: profile.legacyDailyDateKey,
        total: profile.legacyDailyChallenges.length,
        completed: profile.legacyDailyChallenges.filter((c) => c.completed).length,
      },
      dailyChallenge: activeChallenge,
      nextAchievement: achievementRec,
      persistenceNotice,
    });
  } catch (error) {
    mapFirestoreError(res, error, 'Unable to load Garage HQ intelligence overview.');
  }
});

// 2. AI Racing Coach: Strictly 2 personalized sentences grounded in real /players/{uid} state
app.post('/api/aie/coach', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.verifiedUid!;
  const idToken = req.idToken!;

  const rl = rateLimiter.check(uid, 'coach', 8, 60_000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({
      error: `Coach advice rate limit reached. Wait ${rl.retryAfterSec}s before requesting another tip.`,
      retryAfterSec: rl.retryAfterSec,
    });
    return;
  }

  if (!rateLimiter.acquireLock(uid, 'coach')) {
    res.status(409).json({ error: 'Coach analysis is already running for your account.' });
    return;
  }

  try {
    const playerDoc = await fsGetDoc(idToken, ['players', uid]);
    const { profile, analysis } = defaultAIEEngine.parseAndAnalyze(
      uid,
      playerDoc?.data ?? null,
    );

    let recentTemplateIds: string[] = [];
    if (playerDoc) {
      try {
        const historyDocs = await fsListSubcollection(idToken, ['players', uid, 'coachHistory'], 6);
        recentTemplateIds = historyDocs
          .map((d) => (typeof d.data.templateId === 'string' ? d.data.templateId : ''))
          .filter(Boolean);
      } catch {
        // Non-fatal if history collection rules aren't deployed yet
      }
    }

    const nonce =
      typeof req.body?.nonce === 'number' && Number.isFinite(req.body.nonce)
        ? Math.floor(req.body.nonce)
        : Date.now();

    const advice = await defaultAIEEngine.generateCoachAdvice({
      profile,
      analysis,
      recentTemplateIds,
      rateLimitRemaining: rl.remaining,
      nonce,
    });

    if (playerDoc) {
      // Persist coach history immutably (non-blocking failure if rules aren't deployed yet)
      try {
        await fsAtomicCommit(idToken, [
          {
            segments: ['players', uid, 'coachHistory', advice.entryId],
            data: {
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
            },
            serverTimestampFields: ['createdAt'],
            precondition: { exists: false },
          },
        ]);
      } catch {
        // Keep serving genuine advice even if optional history logging fails
      }
    }

    res.json(advice);
  } catch (error) {
    mapFirestoreError(res, error, 'Unable to generate AI Racing Coach advice.');
  } finally {
    rateLimiter.releaseLock(uid, 'coach');
  }
});

// 3. Daily Challenge Progress Sync: Connected directly to live gameplay events
app.post('/api/aie/daily-challenge/sync', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.verifiedUid!;
  const idToken = req.idToken!;

  const rl = rateLimiter.check(uid, 'sync', 30, 60_000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({ error: 'Sync rate limit exceeded.' });
    return;
  }

  try {
    const todayKey = getUtcDateKey();
    const challengeId = `aie-${todayKey}`;
    const existingDoc = await fsGetDoc(idToken, ['players', uid, 'dailyChallenges', challengeId]);
    if (!existingDoc) {
      res.json({ updated: false, dailyChallenge: null });
      return;
    }

    const current = hydrateChallengeRecord(existingDoc.data);
    if (!current) {
      res.status(422).json({ error: 'Stored daily challenge record is malformed.' });
      return;
    }

    const delta = sanitizeProgressDelta(req.body?.delta);
    const next = applyDeltaToDailyChallenge(current, delta);

    if (
      next.progressValue === current.progressValue &&
      next.status === current.status
    ) {
      res.json({ updated: false, dailyChallenge: current });
      return;
    }

    const justCompleted = current.status !== 'completed' && next.status === 'completed';
    const fieldsToMask = ['progressValue', 'status', 'completedAt', 'updatedAt'];
    await fsAtomicCommit(idToken, [
      {
        segments: ['players', uid, 'dailyChallenges', challengeId],
        data: justCompleted
          ? {
              progressValue: next.progressValue,
              status: next.status,
            }
          : {
              progressValue: next.progressValue,
              status: next.status,
              completedAt: null,
            },
        updateMaskFields: fieldsToMask,
        serverTimestampFields: justCompleted
          ? ['completedAt', 'updatedAt']
          : ['updatedAt'],
        precondition: existingDoc.updateTime ? { updateTime: existingDoc.updateTime } : undefined,
      },
    ]);

    res.json({
      updated: true,
      justCompleted: current.status !== 'completed' && next.status === 'completed',
      dailyChallenge: next,
    });
  } catch (error) {
    mapFirestoreError(res, error, 'Unable to sync daily challenge progress.');
  }
});

// 4. Secure Reward Claim: Atomic Firestore commit with duplicate-claim prevention
app.post('/api/aie/daily-challenge/claim', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.verifiedUid!;
  const idToken = req.idToken!;

  const challengeId =
    typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
  if (!challengeId || challengeId.length > 64 || !SAFE_ID_RE.test(challengeId)) {
    res.status(400).json({ error: 'Invalid challenge identifier.' });
    return;
  }

  const rl = rateLimiter.check(uid, 'claim', 10, 60_000);
  if (!rl.allowed) {
    res.setHeader('Retry-After', String(rl.retryAfterSec));
    res.status(429).json({ error: 'Too many claim attempts. Please wait a moment.' });
    return;
  }

  if (!rateLimiter.acquireLock(uid, `claim:${challengeId}`)) {
    res.status(409).json({ error: 'Reward claim already in progress.' });
    return;
  }

  try {
    const txId = `tx-${challengeId}`;
    const [playerDoc, challengeDoc, existingTxDoc] = await Promise.all([
      fsGetDoc(idToken, ['players', uid]),
      fsGetDoc(idToken, ['players', uid, 'dailyChallenges', challengeId]),
      fsGetDoc(idToken, ['players', uid, 'rewardTransactions', txId]),
    ]);

    if (!playerDoc) {
      res.status(404).json({ error: 'Player cloud save not found.' });
      return;
    }

    const { profile } = defaultAIEEngine.parseAndAnalyze(uid, playerDoc.data);
    const challenge = challengeDoc ? hydrateChallengeRecord(challengeDoc.data) : null;

    const validation = validateChallengeClaim(
      uid,
      profile,
      challenge,
      Boolean(existingTxDoc),
    );
    if (!validation.allowed || !challenge) {
      res.status(validation.httpStatus ?? 400).json({
        error: validation.reason ?? 'Reward claim rejected.',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    await fsAtomicCommit(idToken, [
      {
        segments: ['players', uid, 'dailyChallenges', challengeId],
        data: { status: 'claimed' },
        updateMaskFields: ['status', 'claimedAt', 'updatedAt'],
        serverTimestampFields: ['claimedAt', 'updatedAt'],
        precondition: challengeDoc?.updateTime ? { updateTime: challengeDoc.updateTime } : undefined,
      },
      {
        segments: ['players', uid, 'rewardTransactions', txId],
        data: {
          ownerId: uid,
          txId,
          challengeId,
          rewardCredits: validation.rewardCredits!,
          rewardXp: validation.rewardXp!,
          balanceBefore: validation.previousCredits!,
          balanceAfter: validation.newCredits!,
          engineVersion: AIE_ENGINE_VERSION,
        },
        serverTimestampFields: ['claimedAt'],
        precondition: { exists: false },
      },
      {
        segments: ['players', uid],
        data: {
          credits: validation.newCredits!,
          xp: validation.newXp!,
          level: validation.newLevel!,
        },
        updateMaskFields: ['credits', 'xp', 'level', 'updatedAt'],
        serverTimestampFields: ['updatedAt'],
        precondition: playerDoc.updateTime ? { updateTime: playerDoc.updateTime } : undefined,
      },
    ]);

    res.json({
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
      claimedAtIso: nowIso,
      engineName: AIE_ENGINE_NAME,
    });
  } catch (error) {
    mapFirestoreError(res, error, 'Unable to complete reward claim transaction.');
  } finally {
    rateLimiter.releaseLock(uid, `claim:${challengeId}`);
  }
});

// Mount Vite dev middleware in development or static dist/ in production
async function startServer() {
  const port = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`[${AIE_ENGINE_NAME}] Server listening on http://0.0.0.0:${port} (Gemini disabled)`);
  });
}

void startServer();
