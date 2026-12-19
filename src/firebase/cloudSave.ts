import {
  doc,
  getDoc,
  serverTimestamp,
  writeBatch,
  setDoc,
  type DocumentData,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { MOTORCYCLE_DATABASE } from '../data/motorcycleDatabase';
import { createDefaultSaveData } from '../progression/ProgressionStore';
import type {
  BikeCustomization,
  BikeUpgradeLevels,
  MedalTier,
  ProgressionSaveData,
} from '../types/game';
import { db, handleFirestoreError, OperationType } from './firebase';

const VALID_ID_RE = /^[a-zA-Z0-9_\-]+$/;

function clampStr(value: string, maxLen: number, fallback = ''): string {
  const cleaned = value.trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, maxLen);
}

function sanitizeId(id: string, fallback: string, maxLen = 64): string {
  const trimmed = id.trim().slice(0, maxLen);
  return VALID_ID_RE.test(trimmed) ? trimmed : fallback;
}

function sanitizeStringArray(arr: string[] | undefined, maxLen: number): string[] {
  if (!Array.isArray(arr)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < arr.length && out.length < maxLen; i += 1) {
    const v = arr[i];
    if (typeof v === 'string' && v.length > 0 && v.length <= 128 && !seen.has(v)) {
      seen.add(v);
      out.push(v);
    }
  }
  return out;
}

function buildPlayerSaveDocPayload(
  uid: string,
  save: ProgressionSaveData,
  isCreate: boolean,
  existingCreatedAt?: unknown,
): DocumentData {
  const starterId = MOTORCYCLE_DATABASE[0].id;
  const unlocked = sanitizeStringArray(save.unlockedBikeIds, 30);
  if (!unlocked.includes(starterId)) {
    unlocked.unshift(starterId);
  }
  const safeSelected = unlocked.includes(save.selectedBikeId)
    ? sanitizeId(save.selectedBikeId, starterId)
    : starterId;

  const base: DocumentData = {
    ownerId: uid,
    schemaVersion: 3,
    displayName: clampStr(save.riderName || 'Apex Rider', 48, 'Apex Rider'),
    credits: Math.min(999999999, Math.max(0, Math.round(save.credits || 0))),
    xp: Math.min(999999999, Math.max(0, Math.round(save.xp || 0))),
    level: Math.min(500, Math.max(1, Math.round(save.level || 1))),
    selectedBikeId: safeSelected,
    unlockedBikeIds: unlocked.slice(0, 30),
    completedMissionIds: sanitizeStringArray(save.completedMissionIds, 200),
    unlockedAchievementIds: sanitizeStringArray(save.unlockedAchievementIds, 200),
    completedRacingMissionIds: sanitizeStringArray(save.completedRacingMissionIds, 200),
    claimedRacingMissionIds: sanitizeStringArray(save.claimedRacingMissionIds, 200),
    completedPoliceChallengeIds: sanitizeStringArray(save.completedPoliceChallengeIds, 200),
    saveData: {
      selectedLiveries: save.selectedLiveries ?? {},
      customizations: save.customizations ?? {},
      upgrades: save.upgrades ?? {},
      missionMedals: save.missionMedals ?? {},
      racingMissionProgress: save.racingMissionProgress ?? {},
      dailyChallenges: save.dailyChallenges ?? { dateKey: '', challenges: [] },
      records: save.records ?? createDefaultSaveData().records,
      settings: save.settings ?? createDefaultSaveData().settings,
      pinnedRacingMissionId:
        typeof save.pinnedRacingMissionId === 'string'
          ? save.pinnedRacingMissionId.slice(0, 96)
          : null,
    },
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    base.createdAt = serverTimestamp();
  } else if (existingCreatedAt !== undefined) {
    base.createdAt = existingCreatedAt;
  }

  return base;
}

function hydrateSaveFromDoc(
  data: DocumentData,
): ProgressionSaveData {
  const fallback = createDefaultSaveData();
  const nested = (data.saveData && typeof data.saveData === 'object'
    ? data.saveData
    : {}) as Partial<ProgressionSaveData>;

  return {
    ...fallback,
    version: 3,
    riderName:
      typeof data.displayName === 'string' && data.displayName.trim()
        ? data.displayName.trim().slice(0, 24)
        : fallback.riderName,
    credits:
      typeof data.credits === 'number' && Number.isFinite(data.credits)
        ? Math.max(0, Math.round(data.credits))
        : fallback.credits,
    xp:
      typeof data.xp === 'number' && Number.isFinite(data.xp)
        ? Math.max(0, Math.round(data.xp))
        : fallback.xp,
    level:
      typeof data.level === 'number' && Number.isFinite(data.level)
        ? Math.max(1, Math.round(data.level))
        : fallback.level,
    selectedBikeId:
      typeof data.selectedBikeId === 'string'
        ? data.selectedBikeId
        : fallback.selectedBikeId,
    unlockedBikeIds: Array.isArray(data.unlockedBikeIds)
      ? data.unlockedBikeIds
      : fallback.unlockedBikeIds,
    completedMissionIds: Array.isArray(data.completedMissionIds)
      ? data.completedMissionIds
      : [],
    unlockedAchievementIds: Array.isArray(data.unlockedAchievementIds)
      ? data.unlockedAchievementIds
      : [],
    completedRacingMissionIds: Array.isArray(data.completedRacingMissionIds)
      ? data.completedRacingMissionIds
      : [],
    claimedRacingMissionIds: Array.isArray(data.claimedRacingMissionIds)
      ? data.claimedRacingMissionIds
      : [],
    completedPoliceChallengeIds: Array.isArray(data.completedPoliceChallengeIds)
      ? data.completedPoliceChallengeIds
      : [],
    selectedLiveries:
      nested.selectedLiveries && typeof nested.selectedLiveries === 'object'
        ? nested.selectedLiveries
        : fallback.selectedLiveries,
    customizations:
      nested.customizations && typeof nested.customizations === 'object'
        ? (nested.customizations as Record<string, BikeCustomization>)
        : fallback.customizations,
    upgrades:
      nested.upgrades && typeof nested.upgrades === 'object'
        ? (nested.upgrades as Record<string, BikeUpgradeLevels>)
        : fallback.upgrades,
    missionMedals:
      nested.missionMedals && typeof nested.missionMedals === 'object'
        ? (nested.missionMedals as Record<string, MedalTier>)
        : {},
    racingMissionProgress:
      nested.racingMissionProgress && typeof nested.racingMissionProgress === 'object'
        ? nested.racingMissionProgress
        : {},
    dailyChallenges:
      nested.dailyChallenges && typeof nested.dailyChallenges === 'object'
        ? nested.dailyChallenges
        : fallback.dailyChallenges,
    records:
      nested.records && typeof nested.records === 'object'
        ? { ...fallback.records, ...nested.records }
        : fallback.records,
    settings:
      nested.settings && typeof nested.settings === 'object'
        ? { ...fallback.settings, ...nested.settings }
        : fallback.settings,
    pinnedRacingMissionId:
      typeof nested.pinnedRacingMissionId === 'string'
        ? nested.pinnedRacingMissionId
        : fallback.pinnedRacingMissionId,
  };
}

export interface LoadedCloudState {
  exists: boolean;
  saveData: ProgressionSaveData | null;
  rawCreatedAt?: unknown;
}

const createdAtCache = new Map<string, unknown>();

/**
 * Loads the authenticated player's cloud save document strictly by UID.
 */
export async function loadPlayerCloudSave(uid: string): Promise<LoadedCloudState> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) {
      createdAtCache.delete(uid);
      return { exists: false, saveData: null };
    }
    const raw = snap.data();
    createdAtCache.set(uid, raw.createdAt);
    return {
      exists: true,
      saveData: hydrateSaveFromDoc(raw),
      rawCreatedAt: raw.createdAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Atomically initializes both /players/{uid} and PII-isolated /players/{uid}/private/account
 * in a single Firestore WriteBatch (satisfies the Master Gate existsAfter rule).
 */
export async function createPlayerCloudProfile(
  user: User,
  initialSave: ProgressionSaveData,
): Promise<void> {
  const uid = user.uid;
  const path = `players/${uid}`;
  try {
    const batch = writeBatch(db);
    const saveRef = doc(db, 'players', uid);
    const accountRef = doc(db, 'players', uid, 'private', 'account');

    batch.set(saveRef, buildPlayerSaveDocPayload(uid, initialSave, true));
    batch.set(accountRef, {
      ownerId: uid,
      email: clampStr(user.email ?? '', 160, ''),
      photoURL: clampStr(user.photoURL ?? '', 512, ''),
      provider: 'google.com',
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    });

    await batch.commit();

    // Refresh server timestamp createdAt once for future immutable update checks
    const fresh = await getDoc(saveRef);
    if (fresh.exists()) {
      createdAtCache.set(uid, fresh.data().createdAt);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Updates last login metadata in /players/{uid}/private/account without touching game data.
 */
export async function recordAccountLogin(user: User): Promise<void> {
  const uid = user.uid;
  const path = `players/${uid}/private/account`;
  try {
    const accountRef = doc(db, 'players', uid, 'private', 'account');
    const snap = await getDoc(accountRef);
    if (!snap.exists()) {
      await setDoc(accountRef, {
        ownerId: uid,
        email: clampStr(user.email ?? '', 160, ''),
        photoURL: clampStr(user.photoURL ?? '', 512, ''),
        provider: 'google.com',
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data();
      await setDoc(accountRef, {
        ownerId: uid,
        email: clampStr(user.email ?? '', 160, ''),
        photoURL: clampStr(user.photoURL ?? '', 512, ''),
        provider: 'google.com',
        createdAt: existing.createdAt,
        lastLoginAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Persists an authenticated player's save document back to /players/{uid}.
 */
export async function savePlayerCloudSave(
  uid: string,
  save: ProgressionSaveData,
): Promise<void> {
  const path = `players/${uid}`;
  try {
    let createdAt = createdAtCache.get(uid);
    if (createdAt === undefined) {
      const existingSnap = await getDoc(doc(db, 'players', uid));
      if (!existingSnap.exists()) {
        // Fallback create if doc wasn't initialized yet
        await setDoc(
          doc(db, 'players', uid),
          buildPlayerSaveDocPayload(uid, save, true),
        );
        const created = await getDoc(doc(db, 'players', uid));
        if (created.exists()) createdAtCache.set(uid, created.data().createdAt);
        return;
      }
      createdAt = existingSnap.data().createdAt;
      createdAtCache.set(uid, createdAt);
    }

    await setDoc(
      doc(db, 'players', uid),
      buildPlayerSaveDocPayload(uid, save, false, createdAt),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Lossless merge helper when linking Guest progress to a Google account that already has cloud progress.
 * Keeps higher currency/level/XP, union of ALL owned motorcycles (including the 3 premium flying bikes),
 * union of missions/achievements/police escapes, best medals, highest upgrades, and best records.
 */
export function mergeProgressionSaves(
  cloud: ProgressionSaveData,
  guest: ProgressionSaveData,
): ProgressionSaveData {
  const medalRank: Record<MedalTier, number> = { bronze: 1, silver: 2, gold: 3 };
  const mergedMedals: Record<string, MedalTier> = { ...cloud.missionMedals };
  for (const [k, v] of Object.entries(guest.missionMedals)) {
    if (!mergedMedals[k] || medalRank[v] > medalRank[mergedMedals[k]]) {
      mergedMedals[k] = v;
    }
  }

  const mergedUpgrades: Record<string, BikeUpgradeLevels> = { ...cloud.upgrades };
  for (const [bikeId, gUp] of Object.entries(guest.upgrades)) {
    const cUp = mergedUpgrades[bikeId];
    if (!cUp) {
      mergedUpgrades[bikeId] = { ...gUp };
    } else {
      mergedUpgrades[bikeId] = {
        engine: Math.max(cUp.engine, gUp.engine),
        acceleration: Math.max(cUp.acceleration, gUp.acceleration),
        brakes: Math.max(cUp.brakes, gUp.brakes),
        handling: Math.max(cUp.handling, gUp.handling),
        suspension: Math.max(cUp.suspension, gUp.suspension),
        tires: Math.max(cUp.tires, gUp.tires),
        exhaust: Math.max(cUp.exhaust, gUp.exhaust),
        gearbox: Math.max(cUp.gearbox, gUp.gearbox),
      };
    }
  }

  const mergedMissionProgress: Record<string, number> = {
    ...cloud.racingMissionProgress,
  };
  for (const [id, val] of Object.entries(guest.racingMissionProgress)) {
    mergedMissionProgress[id] = Math.max(mergedMissionProgress[id] ?? 0, val);
  }

  const preferGuestLevel =
    guest.level > cloud.level ||
    (guest.level === cloud.level && guest.xp > cloud.xp);

  const unlockedBikes = Array.from(
    new Set([...cloud.unlockedBikeIds, ...guest.unlockedBikeIds]),
  ).slice(0, 30);

  return {
    ...cloud,
    riderName: cloud.riderName !== 'Apex Rider' ? cloud.riderName : guest.riderName,
    credits: Math.max(cloud.credits, guest.credits),
    level: preferGuestLevel ? guest.level : cloud.level,
    xp: preferGuestLevel ? guest.xp : cloud.xp,
    selectedBikeId: unlockedBikes.includes(cloud.selectedBikeId)
      ? cloud.selectedBikeId
      : unlockedBikes[0],
    unlockedBikeIds: unlockedBikes,
    selectedLiveries: { ...guest.selectedLiveries, ...cloud.selectedLiveries },
    customizations: { ...guest.customizations, ...cloud.customizations },
    upgrades: mergedUpgrades,
    completedMissionIds: Array.from(
      new Set([...cloud.completedMissionIds, ...guest.completedMissionIds]),
    ),
    missionMedals: mergedMedals,
    unlockedAchievementIds: Array.from(
      new Set([...cloud.unlockedAchievementIds, ...guest.unlockedAchievementIds]),
    ),
    racingMissionProgress: mergedMissionProgress,
    completedRacingMissionIds: Array.from(
      new Set([
        ...cloud.completedRacingMissionIds,
        ...guest.completedRacingMissionIds,
      ]),
    ),
    claimedRacingMissionIds: Array.from(
      new Set([
        ...cloud.claimedRacingMissionIds,
        ...guest.claimedRacingMissionIds,
      ]),
    ),
    completedPoliceChallengeIds: Array.from(
      new Set([
        ...cloud.completedPoliceChallengeIds,
        ...guest.completedPoliceChallengeIds,
      ]),
    ),
    records: {
      bestScore: Math.max(cloud.records.bestScore, guest.records.bestScore),
      bestTopSpeedKmh: Math.max(
        cloud.records.bestTopSpeedKmh,
        guest.records.bestTopSpeedKmh,
      ),
      longestRunKm: Math.max(
        cloud.records.longestRunKm,
        guest.records.longestRunKm,
      ),
      totalDistanceKm: Math.max(
        cloud.records.totalDistanceKm,
        guest.records.totalDistanceKm,
      ),
      totalOvertakes: Math.max(
        cloud.records.totalOvertakes,
        guest.records.totalOvertakes,
      ),
      totalNearMisses: Math.max(
        cloud.records.totalNearMisses,
        guest.records.totalNearMisses,
      ),
      totalWheelieSec: Math.max(
        cloud.records.totalWheelieSec,
        guest.records.totalWheelieSec,
      ),
      bestWheelieSec: Math.max(
        cloud.records.bestWheelieSec,
        guest.records.bestWheelieSec,
      ),
      bestSurvivalSec: Math.max(
        cloud.records.bestSurvivalSec,
        guest.records.bestSurvivalSec,
      ),
      runsCompleted: Math.max(
        cloud.records.runsCompleted,
        guest.records.runsCompleted,
      ),
    },
  };
}
