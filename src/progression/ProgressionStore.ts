import {
  ALL_CAREER_MISSIONS,
  CAREER_CHAPTERS,
  DEFAULT_BIKE_CUSTOMIZATION,
  ENVIRONMENT_DATABASE,
  computeMissionMedal,
  getCareerMissionById,
  pickHigherMedal,
} from '../data/careerDatabase';
import {
  RACING_MISSIONS,
  buildDailyChallengesForDate,
  getLocalDateKey,
  getRacingMissionById,
} from '../data/missionsDatabase';
import {
  DEFAULT_UPGRADES,
  MOTORCYCLE_DATABASE,
  UPGRADE_COSTS,
  getMotorcycleById,
} from '../data/motorcycleDatabase';
import {
  ALL_ACHIEVEMENTS,
  computeUpdatedObjectiveProgress,
  type LiveSessionDelta,
} from '../missions/MissionProgressEngine';
import { POLICE_DIFFICULTY_CONFIGS } from '../data/policeChaseDatabase';
import type {
  BikeCustomization,
  BikeUpgradeLevels,
  CameraMode,
  CareerAchievement,
  DailyChallengeState,
  DailyChallengesSave,
  EnvironmentId,
  GameMode,
  GameSettings,
  GraphicsQuality,
  MedalTier,
  PoliceChaseChallenge,
  ProgressionSaveData,
  RacingMissionDefinition,
  RewardCelebrationPayload,
  RunSummary,
  TimeOfDay,
  WeatherMode,
} from '../types/game';

export const LEGACY_MAIN_STORAGE_KEY = 'apex_velocity_3d_save_v3';
export const GUEST_STORAGE_KEY = 'apex_velocity_3d_guest_v3';
export const LEGACY_STORAGE_KEYS = [
  'apex_velocity_3d_save_v3',
  'apex_velocity_3d_save_v2',
  'apex_velocity_3d_save_v1',
];

export function getStorageKeyForUid(uid: string): string {
  return `apex_velocity_3d_uid_${uid}`;
}

let activeStorageKey: string = GUEST_STORAGE_KEY;

const VALID_ENVIRONMENTS = new Set<EnvironmentId>(
  ENVIRONMENT_DATABASE.map((e) => e.id),
);
const VALID_CAMERAS = new Set<CameraMode>([
  'chase',
  'low-chase',
  'front',
  'side',
  'first-person',
]);

function migrateTimeOfDay(raw: unknown): TimeOfDay {
  if (
    raw === 'morning' ||
    raw === 'afternoon' ||
    raw === 'sunset' ||
    raw === 'night'
  ) {
    return raw;
  }
  if (raw === 'day') return 'afternoon';
  if (raw === 'dawn') return 'morning';
  if (raw === 'twilight') return 'sunset';
  if (raw === 'midnight') return 'night';
  return 'sunset';
}

function migrateWeather(raw: unknown): WeatherMode {
  if (raw === 'clear' || raw === 'rain' || raw === 'fog' || raw === 'wet') {
    return raw;
  }
  return 'clear';
}

function migrateGraphicsQuality(raw: unknown): GraphicsQuality {
  if (
    raw === 'auto' ||
    raw === 'low' ||
    raw === 'medium' ||
    raw === 'high' ||
    raw === 'ultra'
  ) {
    return raw;
  }
  return 'auto';
}

function migrateBikeUpgrades(raw: unknown): BikeUpgradeLevels {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_UPGRADES };
  }
  const obj = raw as Record<string, unknown>;
  const clampStage = (v: unknown): number =>
    typeof v === 'number' && Number.isFinite(v)
      ? Math.max(0, Math.min(UPGRADE_COSTS.length, Math.round(v)))
      : 0;
  const legacyAero = clampStage(obj.aero);
  const handling = Math.max(clampStage(obj.handling), legacyAero);

  return {
    engine: clampStage(obj.engine),
    acceleration: clampStage(obj.acceleration),
    brakes: clampStage(obj.brakes),
    handling,
    suspension: clampStage(obj.suspension),
    tires: clampStage(obj.tires),
    exhaust: clampStage(obj.exhaust),
    gearbox: clampStage(obj.gearbox),
  };
}

function migrateEnvironment(raw: unknown): EnvironmentId {
  if (typeof raw === 'string' && VALID_ENVIRONMENTS.has(raw as EnvironmentId)) {
    return raw as EnvironmentId;
  }
  return 'metropolitan';
}

function migrateCamera(raw: unknown): CameraMode {
  if (typeof raw === 'string' && VALID_CAMERAS.has(raw as CameraMode)) {
    return raw as CameraMode;
  }
  return 'chase';
}

function createFreshDailyChallenges(dateKey = getLocalDateKey()): DailyChallengesSave {
  return {
    dateKey,
    challenges: buildDailyChallengesForDate(dateKey),
  };
}

export function createDefaultSaveData(): ProgressionSaveData {
  const defaultBike = MOTORCYCLE_DATABASE[0];
  return {
    version: 3,
    riderName: 'Apex Rider',
    credits: 18500,
    xp: 0,
    level: 1,
    selectedBikeId: defaultBike.id,
    unlockedBikeIds: [defaultBike.id],
    selectedLiveries: {
      [defaultBike.id]: defaultBike.liveries[0].id,
    },
    customizations: {
      [defaultBike.id]: { ...DEFAULT_BIKE_CUSTOMIZATION },
    },
    upgrades: {
      [defaultBike.id]: { ...DEFAULT_UPGRADES },
    },
    completedMissionIds: [],
    missionMedals: {},
    unlockedAchievementIds: [],
    pinnedRacingMissionId: RACING_MISSIONS[0].id,
    racingMissionProgress: {},
    completedRacingMissionIds: [],
    claimedRacingMissionIds: [],
    completedPoliceChallengeIds: [],
    dailyChallenges: createFreshDailyChallenges(),
    records: {
      bestScore: 0,
      bestTopSpeedKmh: 0,
      longestRunKm: 0,
      totalDistanceKm: 0,
      totalOvertakes: 0,
      totalNearMisses: 0,
      totalWheelieSec: 0,
      bestWheelieSec: 0,
      bestSurvivalSec: 0,
      runsCompleted: 0,
    },
    settings: {
      masterVolume: 0.72,
      engineVolume: 0.76,
      hornVolume: 0.94,
      sfxVolume: 0.8,
      environmentVolume: 0.78,
      musicVolume: 0.45,
      muted: false,
      units: 'kmh',
      environmentId: 'metropolitan',
      timeOfDay: 'sunset',
      weather: 'clear',
      cameraMode: 'chase',
      graphicsQuality: 'auto',
      controlSensitivity: 1.0,
      hudVisible: true,
      vibrationEnabled: true,
      showTouchControls: false,
      autoTransmission: true,
      showPerformanceMonitor: false,
    },
  };
}

export function xpForNextLevel(level: number): number {
  return Math.round(1000 * Math.pow(1.26, Math.max(0, level - 1)));
}

export interface LiveDeltaSyncResult {
  newlyCompletedMissions: RacingMissionDefinition[];
  newlyCompletedDailies: DailyChallengeState[];
  newlyUnlockedAchievements: CareerAchievement[];
}

export class ProgressionStore {
  private state: ProgressionSaveData;
  private listeners = new Set<(state: ProgressionSaveData) => void>();

  constructor() {
    this.state = this.loadFromStorage();
    this.ensureDailyChallengesFresh(false);
  }

  private readRawStorage(key = activeStorageKey, allowLegacyFallback = key === GUEST_STORAGE_KEY): string | null {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const current = window.localStorage.getItem(key);
    if (current) return current;
    if (allowLegacyFallback) {
      for (const legacyKey of LEGACY_STORAGE_KEYS) {
        const legacy = window.localStorage.getItem(legacyKey);
        if (legacy) return legacy;
      }
    }
    return null;
  }

  private loadFromStorage(key = activeStorageKey, allowLegacyFallback = key === GUEST_STORAGE_KEY): ProgressionSaveData {
    const fallback = createDefaultSaveData();
    const validBikeIds = new Set(MOTORCYCLE_DATABASE.map((b) => b.id));
    const validCareerMissionIds = new Set(ALL_CAREER_MISSIONS.map((m) => m.id));
    const validRacingMissionIds = new Set(RACING_MISSIONS.map((m) => m.id));
    const validAchIds = new Set(ALL_ACHIEVEMENTS.map((a) => a.id));
    const starterId = MOTORCYCLE_DATABASE[0].id;

    try {
      const raw = this.readRawStorage(key, allowLegacyFallback);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw) as Partial<ProgressionSaveData>;

      const validUnlocked = Array.isArray(parsed.unlockedBikeIds)
        ? Array.from(
            new Set(parsed.unlockedBikeIds.filter((id) => validBikeIds.has(id))),
          )
        : [];
      if (!validUnlocked.includes(starterId)) {
        validUnlocked.unshift(starterId);
      }

      const selectedBikeId =
        parsed.selectedBikeId && validUnlocked.includes(parsed.selectedBikeId)
          ? parsed.selectedBikeId
          : starterId;

      const parsedSettings = (parsed.settings ?? {}) as Partial<GameSettings> & {
        timeOfDay?: unknown;
        cameraMode?: unknown;
        environmentId?: unknown;
        weather?: unknown;
      };

      const completedMissionIds = Array.isArray(parsed.completedMissionIds)
        ? Array.from(
            new Set(
              parsed.completedMissionIds.filter((id) =>
                validCareerMissionIds.has(id),
              ),
            ),
          )
        : [];

      const unlockedAchievementIds = Array.isArray(parsed.unlockedAchievementIds)
        ? Array.from(
            new Set(
              parsed.unlockedAchievementIds.filter((id) => validAchIds.has(id)),
            ),
          )
        : [];

      const completedRacingMissionIds = Array.isArray(
        parsed.completedRacingMissionIds,
      )
        ? Array.from(
            new Set(
              parsed.completedRacingMissionIds.filter((id) =>
                validRacingMissionIds.has(id),
              ),
            ),
          )
        : [];

      const claimedRacingMissionIds = Array.isArray(
        parsed.claimedRacingMissionIds,
      )
        ? Array.from(
            new Set(
              parsed.claimedRacingMissionIds.filter(
                (id) =>
                  validRacingMissionIds.has(id) &&
                  completedRacingMissionIds.includes(id),
              ),
            ),
          )
        : [];

      const completedPoliceChallengeIds = Array.isArray(
        parsed.completedPoliceChallengeIds,
      )
        ? Array.from(
            new Set(
              parsed.completedPoliceChallengeIds.filter(
                (id) => typeof id === 'string' && id.length > 0,
              ),
            ),
          )
        : [];

      const racingMissionProgress: Record<string, number> = {};
      if (
        parsed.racingMissionProgress &&
        typeof parsed.racingMissionProgress === 'object'
      ) {
        for (const [mId, val] of Object.entries(parsed.racingMissionProgress)) {
          if (
            validRacingMissionIds.has(mId) &&
            typeof val === 'number' &&
            Number.isFinite(val) &&
            val >= 0
          ) {
            racingMissionProgress[mId] = val;
          }
        }
      }

      const todayKey = getLocalDateKey();
      let dailyChallenges = createFreshDailyChallenges(todayKey);
      if (
        parsed.dailyChallenges &&
        parsed.dailyChallenges.dateKey === todayKey &&
        Array.isArray(parsed.dailyChallenges.challenges) &&
        parsed.dailyChallenges.challenges.length === 3
      ) {
        dailyChallenges = {
          dateKey: todayKey,
          challenges: parsed.dailyChallenges.challenges.map((ch) => ({
            ...ch,
            progress:
              typeof ch.progress === 'number' && Number.isFinite(ch.progress)
                ? Math.max(0, Math.min(ch.targetValue, ch.progress))
                : 0,
            completed: Boolean(ch.completed),
            claimed: Boolean(ch.claimed && ch.completed),
          })),
        };
      }

      const pinnedRacingMissionId =
        parsed.pinnedRacingMissionId &&
        validRacingMissionIds.has(parsed.pinnedRacingMissionId)
          ? parsed.pinnedRacingMissionId
          : fallback.pinnedRacingMissionId;

      const customizations: Record<string, BikeCustomization> = {
        ...fallback.customizations,
      };
      if (parsed.customizations && typeof parsed.customizations === 'object') {
        for (const [bikeId, custom] of Object.entries(parsed.customizations)) {
          if (validBikeIds.has(bikeId) && custom && typeof custom === 'object') {
            customizations[bikeId] = {
              ...DEFAULT_BIKE_CUSTOMIZATION,
              ...custom,
            };
          }
        }
      }

      const missionMedals: Record<string, MedalTier> = {};
      if (parsed.missionMedals && typeof parsed.missionMedals === 'object') {
        for (const [mId, medal] of Object.entries(parsed.missionMedals)) {
          if (
            validCareerMissionIds.has(mId) &&
            (medal === 'bronze' || medal === 'silver' || medal === 'gold')
          ) {
            missionMedals[mId] = medal;
          }
        }
      }
      // Guarantee any previously completed career mission has at least a Bronze medal
      for (const mId of completedMissionIds) {
        if (!missionMedals[mId]) {
          missionMedals[mId] = 'bronze';
        }
      }

      const upgrades: Record<string, BikeUpgradeLevels> = {
        ...fallback.upgrades,
      };
      if (parsed.upgrades && typeof parsed.upgrades === 'object') {
        for (const [bikeId, rawUp] of Object.entries(parsed.upgrades)) {
          if (validBikeIds.has(bikeId)) {
            upgrades[bikeId] = migrateBikeUpgrades(rawUp);
          }
        }
      }

      return {
        ...fallback,
        ...parsed,
        version: 3,
        selectedBikeId,
        completedMissionIds,
        missionMedals,
        unlockedAchievementIds,
        pinnedRacingMissionId,
        racingMissionProgress,
        completedRacingMissionIds,
        claimedRacingMissionIds,
        completedPoliceChallengeIds,
        dailyChallenges,
        customizations,
        records: {
          ...fallback.records,
          ...(parsed.records ?? {}),
        },
        settings: {
          ...fallback.settings,
          ...parsedSettings,
          timeOfDay: migrateTimeOfDay(parsedSettings.timeOfDay),
          weather: migrateWeather(parsedSettings.weather),
          environmentId: migrateEnvironment(parsedSettings.environmentId),
          cameraMode: migrateCamera(parsedSettings.cameraMode),
          graphicsQuality: migrateGraphicsQuality(parsedSettings.graphicsQuality),
          showPerformanceMonitor:
            typeof parsedSettings.showPerformanceMonitor === 'boolean'
              ? parsedSettings.showPerformanceMonitor
              : false,
          hornVolume:
            typeof parsedSettings.hornVolume === 'number'
              ? Math.max(0, Math.min(1, parsedSettings.hornVolume))
              : fallback.settings.hornVolume,
          environmentVolume:
            typeof parsedSettings.environmentVolume === 'number'
              ? Math.max(0, Math.min(1, parsedSettings.environmentVolume))
              : fallback.settings.environmentVolume,
          musicVolume:
            typeof parsedSettings.musicVolume === 'number'
              ? parsedSettings.musicVolume
              : fallback.settings.musicVolume,
          controlSensitivity:
            typeof parsedSettings.controlSensitivity === 'number' &&
            Number.isFinite(parsedSettings.controlSensitivity)
              ? Math.max(0.6, Math.min(1.6, parsedSettings.controlSensitivity))
              : fallback.settings.controlSensitivity,
          hudVisible:
            typeof parsedSettings.hudVisible === 'boolean'
              ? parsedSettings.hudVisible
              : true,
          vibrationEnabled:
            typeof parsedSettings.vibrationEnabled === 'boolean'
              ? parsedSettings.vibrationEnabled
              : true,
        },
        selectedLiveries: {
          ...fallback.selectedLiveries,
          ...(parsed.selectedLiveries ?? {}),
        },
        upgrades,
        unlockedBikeIds: validUnlocked,
      };
    } catch {
      return fallback;
    }
  }

  private dirty = false;

  private persist(notify = true): void {
    this.dirty = false;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(activeStorageKey, JSON.stringify(this.state));
      }
    } catch {
      // Storage quota or private browsing restriction
    }
    if (notify) {
      this.listeners.forEach((listener) => listener(this.getSnapshot()));
    }
  }

  public getActiveStorageKey(): string {
    return activeStorageKey;
  }

  public readGuestSaveIfAny(): ProgressionSaveData | null {
    const raw = this.readRawStorage(GUEST_STORAGE_KEY, true);
    if (!raw) return null;
    return this.sanitizeParsedSave(raw);
  }

  public hasMeaningfulProgress(data: ProgressionSaveData): boolean {
    const starterId = MOTORCYCLE_DATABASE[0].id;
    return (
      data.records.runsCompleted > 0 ||
      data.records.totalDistanceKm > 0.05 ||
      data.xp > 0 ||
      data.level > 1 ||
      data.credits !== 18500 ||
      data.unlockedBikeIds.some((id) => id !== starterId) ||
      data.completedMissionIds.length > 0 ||
      data.completedRacingMissionIds.length > 0 ||
      data.completedPoliceChallengeIds.length > 0 ||
      data.unlockedAchievementIds.length > 0
    );
  }

  public switchToGuestStorage(clearLocal = false): ProgressionSaveData {
    activeStorageKey = GUEST_STORAGE_KEY;
    if (clearLocal && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem(GUEST_STORAGE_KEY);
      } catch {
        // Ignore storage errors
      }
    }
    this.state = clearLocal ? createDefaultSaveData() : this.loadFromStorage(GUEST_STORAGE_KEY, true);
    this.ensureDailyChallengesFresh(false);
    this.dirty = false;
    this.listeners.forEach((listener) => listener(this.getSnapshot()));
    return this.getSnapshot();
  }

  public switchToUidStorage(uid: string, cloudSave?: ProgressionSaveData | null): ProgressionSaveData {
    activeStorageKey = getStorageKeyForUid(uid);
    if (cloudSave) {
      this.state = this.sanitizeSaveObject(cloudSave);
    } else {
      this.state = this.loadFromStorage(activeStorageKey, false);
    }
    this.ensureDailyChallengesFresh(false);
    this.persist(true);
    return this.getSnapshot();
  }

  public replaceStateAndPersist(next: ProgressionSaveData): void {
    this.state = this.sanitizeSaveObject(next);
    this.ensureDailyChallengesFresh(false);
    this.persist(true);
  }

  public sanitizeSaveObject(raw: Partial<ProgressionSaveData>): ProgressionSaveData {
    return this.sanitizeParsedSave(JSON.stringify(raw)) ?? createDefaultSaveData();
  }

  private sanitizeParsedSave(raw: string): ProgressionSaveData | null {
    const prevKey = activeStorageKey;
    try {
      const parsed = JSON.parse(raw) as Partial<ProgressionSaveData>;
      if (!parsed || typeof parsed !== 'object') return null;
      const tempKey = '__apex_temp_parse__';
      void tempKey;
      const fallback = createDefaultSaveData();
      const validBikeIds = new Set(MOTORCYCLE_DATABASE.map((b) => b.id));
      const starterId = MOTORCYCLE_DATABASE[0].id;
      const validUnlocked = Array.isArray(parsed.unlockedBikeIds)
        ? Array.from(new Set(parsed.unlockedBikeIds.filter((id) => validBikeIds.has(id))))
        : [];
      if (!validUnlocked.includes(starterId)) {
        validUnlocked.unshift(starterId);
      }
      const selectedBikeId =
        typeof parsed.selectedBikeId === 'string' && validUnlocked.includes(parsed.selectedBikeId)
          ? parsed.selectedBikeId
          : starterId;
      const upgrades: Record<string, BikeUpgradeLevels> = { ...fallback.upgrades };
      if (parsed.upgrades && typeof parsed.upgrades === 'object') {
        for (const [k, v] of Object.entries(parsed.upgrades)) {
          if (validBikeIds.has(k)) upgrades[k] = migrateBikeUpgrades(v);
        }
      }
      const customizations: Record<string, BikeCustomization> = { ...fallback.customizations };
      if (parsed.customizations && typeof parsed.customizations === 'object') {
        for (const [k, v] of Object.entries(parsed.customizations)) {
          if (validBikeIds.has(k) && v && typeof v === 'object') {
            customizations[k] = { ...DEFAULT_BIKE_CUSTOMIZATION, ...v };
          }
        }
      }
      const validCareerIds = new Set(ALL_CAREER_MISSIONS.map((m) => m.id));
      const validRacingIds = new Set(RACING_MISSIONS.map((m) => m.id));
      const validAchIds = new Set(ALL_ACHIEVEMENTS.map((a) => a.id));
      return {
        ...fallback,
        ...parsed,
        version: 3,
        riderName:
          typeof parsed.riderName === 'string' && parsed.riderName.trim()
            ? parsed.riderName.trim().slice(0, 24)
            : fallback.riderName,
        credits:
          typeof parsed.credits === 'number' && Number.isFinite(parsed.credits) && parsed.credits >= 0
            ? Math.min(999999999, Math.round(parsed.credits))
            : fallback.credits,
        xp:
          typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) && parsed.xp >= 0
            ? Math.min(999999999, Math.round(parsed.xp))
            : fallback.xp,
        level:
          typeof parsed.level === 'number' && Number.isFinite(parsed.level) && parsed.level >= 1
            ? Math.min(500, Math.round(parsed.level))
            : fallback.level,
        selectedBikeId,
        unlockedBikeIds: validUnlocked,
        selectedLiveries: {
          ...fallback.selectedLiveries,
          ...(parsed.selectedLiveries && typeof parsed.selectedLiveries === 'object'
            ? parsed.selectedLiveries
            : {}),
        },
        customizations,
        upgrades,
        completedMissionIds: Array.isArray(parsed.completedMissionIds)
          ? Array.from(new Set(parsed.completedMissionIds.filter((id) => validCareerIds.has(id))))
          : [],
        unlockedAchievementIds: Array.isArray(parsed.unlockedAchievementIds)
          ? Array.from(new Set(parsed.unlockedAchievementIds.filter((id) => validAchIds.has(id))))
          : [],
        completedRacingMissionIds: Array.isArray(parsed.completedRacingMissionIds)
          ? Array.from(new Set(parsed.completedRacingMissionIds.filter((id) => validRacingIds.has(id))))
          : [],
        claimedRacingMissionIds: Array.isArray(parsed.claimedRacingMissionIds)
          ? Array.from(new Set(parsed.claimedRacingMissionIds.filter((id) => validRacingIds.has(id))))
          : [],
        completedPoliceChallengeIds: Array.isArray(parsed.completedPoliceChallengeIds)
          ? Array.from(new Set(parsed.completedPoliceChallengeIds.filter((id) => typeof id === 'string')))
          : [],
        records: {
          ...fallback.records,
          ...(parsed.records && typeof parsed.records === 'object' ? parsed.records : {}),
        },
        settings: {
          ...fallback.settings,
          ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
          environmentId: migrateEnvironment(parsed.settings?.environmentId),
          timeOfDay: migrateTimeOfDay(parsed.settings?.timeOfDay),
          weather: migrateWeather(parsed.settings?.weather),
          cameraMode: migrateCamera(parsed.settings?.cameraMode),
          graphicsQuality: migrateGraphicsQuality(parsed.settings?.graphicsQuality),
        },
      };
    } catch {
      void prevKey;
      return null;
    }
  }

  /**
   * Ensures today's 3 rotating daily challenges match the current local calendar date.
   */
  public ensureDailyChallengesFresh(shouldPersist = true): boolean {
    const todayKey = getLocalDateKey();
    if (this.state.dailyChallenges.dateKey === todayKey) return false;
    this.state = {
      ...this.state,
      dailyChallenges: createFreshDailyChallenges(todayKey),
    };
    if (shouldPersist) {
      this.persist();
    }
    return true;
  }

  public getSnapshot(): ProgressionSaveData {
    return {
      ...this.state,
      records: { ...this.state.records },
      settings: { ...this.state.settings },
      unlockedBikeIds: [...this.state.unlockedBikeIds],
      completedMissionIds: [...this.state.completedMissionIds],
      missionMedals: { ...this.state.missionMedals },
      unlockedAchievementIds: [...this.state.unlockedAchievementIds],
      racingMissionProgress: { ...this.state.racingMissionProgress },
      completedRacingMissionIds: [...this.state.completedRacingMissionIds],
      claimedRacingMissionIds: [...this.state.claimedRacingMissionIds],
      completedPoliceChallengeIds: [...this.state.completedPoliceChallengeIds],
      dailyChallenges: {
        dateKey: this.state.dailyChallenges.dateKey,
        challenges: this.state.dailyChallenges.challenges.map((c) => ({ ...c })),
      },
      selectedLiveries: { ...this.state.selectedLiveries },
      customizations: Object.fromEntries(
        Object.entries(this.state.customizations).map(([k, v]) => [k, { ...v }]),
      ),
      upgrades: Object.fromEntries(
        Object.entries(this.state.upgrades).map(([k, v]) => [k, { ...v }]),
      ),
    };
  }

  public subscribe(listener: (state: ProgressionSaveData) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setRiderName(name: string): void {
    const cleaned = name.trim().slice(0, 24) || 'Apex Rider';
    this.state = {
      ...this.state,
      riderName: cleaned,
    };
    this.persist();
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.state = {
      ...this.state,
      settings: {
        ...this.state.settings,
        ...partial,
      },
    };
    this.persist();
  }

  public setPinnedRacingMission(missionId: string | null): void {
    if (missionId !== null && !getRacingMissionById(missionId)) return;
    this.state = {
      ...this.state,
      pinnedRacingMissionId: missionId,
    };
    this.persist();
  }

  public selectBike(bikeId: string): boolean {
    if (!this.state.unlockedBikeIds.includes(bikeId)) return false;
    this.state = {
      ...this.state,
      selectedBikeId: bikeId,
    };
    this.persist();
    return true;
  }

  public purchaseBike(bikeId: string): { ok: boolean; reason?: string } {
    const spec = getMotorcycleById(bikeId);
    if (this.state.unlockedBikeIds.includes(spec.id)) {
      this.selectBike(spec.id);
      return { ok: true };
    }
    if (this.state.credits < spec.priceCredits) {
      const needed = spec.priceCredits - this.state.credits;
      return {
        ok: false,
        reason: `Insufficient credits — Need ${needed.toLocaleString()} more CR (Balance: ${this.state.credits.toLocaleString()} CR)`,
      };
    }
    this.state = {
      ...this.state,
      credits: this.state.credits - spec.priceCredits,
      unlockedBikeIds: [...this.state.unlockedBikeIds, spec.id],
      selectedBikeId: spec.id,
      selectedLiveries: {
        ...this.state.selectedLiveries,
        [spec.id]: spec.liveries[0].id,
      },
      customizations: {
        ...this.state.customizations,
        [spec.id]: this.getCustomizationForBike(spec.id),
      },
      upgrades: {
        ...this.state.upgrades,
        [spec.id]: { ...DEFAULT_UPGRADES },
      },
    };
    this.evaluateAchievements();
    this.persist();
    return { ok: true };
  }

  public setLivery(bikeId: string, liveryId: string): void {
    const currentCustom = this.getCustomizationForBike(bikeId);
    this.state = {
      ...this.state,
      selectedLiveries: {
        ...this.state.selectedLiveries,
        [bikeId]: liveryId,
      },
      // Switching to a factory livery resets custom body paint override so the livery shows immediately
      customizations: {
        ...this.state.customizations,
        [bikeId]: {
          ...currentCustom,
          bodyColorHex: null,
        },
      },
    };
    this.persist();
  }

  public getCustomizationForBike(bikeId: string): BikeCustomization {
    const saved = this.state.customizations[bikeId];
    return saved
      ? { ...DEFAULT_BIKE_CUSTOMIZATION, ...saved }
      : { ...DEFAULT_BIKE_CUSTOMIZATION };
  }

  public updateCustomization(
    bikeId: string,
    partial: Partial<BikeCustomization>,
  ): void {
    const current = this.getCustomizationForBike(bikeId);
    this.state = {
      ...this.state,
      customizations: {
        ...this.state.customizations,
        [bikeId]: {
          ...current,
          ...partial,
        },
      },
    };
    this.persist();
  }

  public getUpgradesForBike(bikeId: string): BikeUpgradeLevels {
    return this.state.upgrades[bikeId]
      ? { ...this.state.upgrades[bikeId] }
      : { ...DEFAULT_UPGRADES };
  }

  public purchaseUpgrade(
    bikeId: string,
    category: keyof BikeUpgradeLevels,
  ): { ok: boolean; reason?: string } {
    if (!this.state.unlockedBikeIds.includes(bikeId)) {
      return { ok: false, reason: 'Unlock this motorcycle first' };
    }
    const current = this.getUpgradesForBike(bikeId);
    const level = current[category];
    if (level >= UPGRADE_COSTS.length) {
      return { ok: false, reason: 'Maximum upgrade stage reached' };
    }
    const cost = UPGRADE_COSTS[level];
    if (this.state.credits < cost) {
      return { ok: false, reason: 'Insufficient credits' };
    }
    const nextUpgrades: BikeUpgradeLevels = {
      ...current,
      [category]: level + 1,
    };
    this.state = {
      ...this.state,
      credits: this.state.credits - cost,
      upgrades: {
        ...this.state.upgrades,
        [bikeId]: nextUpgrades,
      },
    };
    this.persist();
    return { ok: true };
  }

  private addXpAndCredits(creditsDelta: number, xpDelta: number): void {
    let nextXp = this.state.xp + xpDelta;
    let nextLevel = this.state.level;
    while (nextXp >= xpForNextLevel(nextLevel)) {
      nextXp -= xpForNextLevel(nextLevel);
      nextLevel += 1;
    }
    this.state = {
      ...this.state,
      credits: this.state.credits + creditsDelta,
      xp: nextXp,
      level: nextLevel,
    };
  }

  private unlockBikeReward(bikeId: string): boolean {
    if (this.state.unlockedBikeIds.includes(bikeId)) return false;
    const spec = getMotorcycleById(bikeId);
    this.state = {
      ...this.state,
      unlockedBikeIds: [...this.state.unlockedBikeIds, spec.id],
      selectedLiveries: {
        ...this.state.selectedLiveries,
        [spec.id]: spec.liveries[0].id,
      },
      customizations: {
        ...this.state.customizations,
        [spec.id]: { ...DEFAULT_BIKE_CUSTOMIZATION },
      },
      upgrades: {
        ...this.state.upgrades,
        [spec.id]: { ...DEFAULT_UPGRADES },
      },
    };
    return true;
  }

  private evaluateAchievements(): CareerAchievement[] {
    const unlockedNow: CareerAchievement[] = [];
    const have = new Set(this.state.unlockedAchievementIds);
    const rec = this.state.records;
    const completedCareerSet = new Set(this.state.completedMissionIds);
    const ch1Complete = CAREER_CHAPTERS[0].missions.every((m) =>
      completedCareerSet.has(m.id),
    );
    const allCareerMissionsComplete = ALL_CAREER_MISSIONS.every((m) =>
      completedCareerSet.has(m.id),
    );

    const checks: Record<string, boolean> = {
      'ach-first-ride': rec.runsCompleted >= 1,
      'ach-speed-250': rec.bestTopSpeedKmh >= 250,
      'ach-speed-demon': rec.bestTopSpeedKmh >= 280,
      'ach-speed-300': rec.bestTopSpeedKmh >= 300,
      'ach-speed-360': rec.bestTopSpeedKmh >= 360,
      'ach-overtaking-expert': rec.totalOvertakes >= 50,
      'ach-nearmiss-10': rec.totalNearMisses >= 10,
      'ach-nearmiss-50': rec.totalNearMisses >= 50,
      'ach-wheelie-master': rec.totalWheelieSec >= 30,
      'ach-highway-survivor': rec.bestSurvivalSec >= 90,
      'ach-dist-25': rec.totalDistanceKm >= 25,
      'ach-dist-100': rec.totalDistanceKm >= 100,
      'ach-collector-3': this.state.unlockedBikeIds.length >= 3,
      'ach-collector-8': this.state.unlockedBikeIds.length >= 8,
      'ach-chapter-1': ch1Complete,
      'ach-career-master': allCareerMissionsComplete,
      'ach-legendary-rider':
        this.state.level >= 10 || this.state.completedRacingMissionIds.length >= 10,
    };

    let bonusCredits = 0;
    let bonusXp = 0;
    for (const ach of ALL_ACHIEVEMENTS) {
      if (!have.has(ach.id) && checks[ach.id]) {
        have.add(ach.id);
        unlockedNow.push(ach);
        bonusCredits += ach.rewardCredits;
        bonusXp += ach.rewardXp;
      }
    }

    if (unlockedNow.length > 0) {
      this.state = {
        ...this.state,
        unlockedAchievementIds: Array.from(have),
      };
      this.addXpAndCredits(bonusCredits, bonusXp);
    }

    return unlockedNow;
  }

  /**
   * Live gameplay delta processor — called at throttled intervals (~2 Hz) and on run finish.
   * Updates all 21 Racing Missions, today's 3 Daily Challenges, cumulative career records,
   * and evaluates permanent Achievements with zero double-counting.
   */
  public applyLiveGameplayDelta(
    delta: LiveSessionDelta,
    persistNow = false,
  ): LiveDeltaSyncResult {
    this.ensureDailyChallengesFresh(false);

    const hasMeaningfulChange =
      delta.deltaDistanceKm > 0 ||
      delta.deltaOvertakes > 0 ||
      delta.deltaNearMisses > 0 ||
      delta.deltaWheelieSec > 0 ||
      delta.peakSpeedKmh > 0 ||
      delta.bestSurvivalSec > 0 ||
      delta.bestWheelieStreakSec > 0;

    if (!hasMeaningfulChange) {
      return {
        newlyCompletedMissions: [],
        newlyCompletedDailies: [],
        newlyUnlockedAchievements: [],
      };
    }

    // 1. Update cumulative & peak lifetime records incrementally
    const prevRec = this.state.records;
    const nextRecords = {
      ...prevRec,
      bestTopSpeedKmh: Math.max(
        prevRec.bestTopSpeedKmh,
        Math.round(delta.peakSpeedKmh),
      ),
      totalDistanceKm: Number(
        (prevRec.totalDistanceKm + Math.max(0, delta.deltaDistanceKm)).toFixed(3),
      ),
      totalOvertakes: prevRec.totalOvertakes + Math.max(0, delta.deltaOvertakes),
      totalNearMisses:
        prevRec.totalNearMisses + Math.max(0, delta.deltaNearMisses),
      totalWheelieSec: Number(
        (prevRec.totalWheelieSec + Math.max(0, delta.deltaWheelieSec)).toFixed(2),
      ),
      bestWheelieSec: Math.max(
        prevRec.bestWheelieSec,
        Number(delta.bestWheelieStreakSec.toFixed(2)),
      ),
      bestSurvivalSec: Math.max(
        prevRec.bestSurvivalSec,
        Number(delta.bestSurvivalSec.toFixed(1)),
      ),
    };

    // 2. Update Racing Missions
    const nextMissionProgress = { ...this.state.racingMissionProgress };
    const completedSet = new Set(this.state.completedRacingMissionIds);
    const newlyCompletedMissions: RacingMissionDefinition[] = [];

    for (const mission of RACING_MISSIONS) {
      if (completedSet.has(mission.id)) continue;
      const currentVal = nextMissionProgress[mission.id] ?? 0;
      const updatedVal = computeUpdatedObjectiveProgress(
        currentVal,
        mission.targetValue,
        mission.type,
        mission.trackingMode,
        delta,
      );
      if (updatedVal !== currentVal) {
        nextMissionProgress[mission.id] = updatedVal;
      }
      if (updatedVal >= mission.targetValue) {
        completedSet.add(mission.id);
        nextMissionProgress[mission.id] = mission.targetValue;
        newlyCompletedMissions.push(mission);
      }
    }

    // 3. Update Today's 3 Rotating Daily Challenges
    const newlyCompletedDailies: DailyChallengeState[] = [];
    const nextDailyList = this.state.dailyChallenges.challenges.map((ch) => {
      if (ch.completed) return ch;
      const updatedVal = computeUpdatedObjectiveProgress(
        ch.progress,
        ch.targetValue,
        ch.type,
        ch.trackingMode,
        delta,
      );
      const completedNow = updatedVal >= ch.targetValue;
      const updatedChallenge: DailyChallengeState = {
        ...ch,
        progress: completedNow ? ch.targetValue : updatedVal,
        completed: completedNow,
      };
      if (completedNow) {
        newlyCompletedDailies.push(updatedChallenge);
      }
      return updatedChallenge;
    });

    this.state = {
      ...this.state,
      records: nextRecords,
      racingMissionProgress: nextMissionProgress,
      completedRacingMissionIds: Array.from(completedSet),
      dailyChallenges: {
        ...this.state.dailyChallenges,
        challenges: nextDailyList,
      },
    };

    // 4. Evaluate permanent Achievements immediately
    const newlyUnlockedAchievements = this.evaluateAchievements();

    const shouldFlushStorage =
      persistNow ||
      newlyCompletedMissions.length > 0 ||
      newlyCompletedDailies.length > 0 ||
      newlyUnlockedAchievements.length > 0;

    if (shouldFlushStorage) {
      this.persist();
    } else {
      this.dirty = true;
      // Notify subscribed UI without hammering localStorage on every tick
      this.listeners.forEach((listener) => listener(this.getSnapshot()));
    }

    return {
      newlyCompletedMissions,
      newlyCompletedDailies,
      newlyUnlockedAchievements,
    };
  }

  /**
   * Forces a safe persistence write ONLY when live in-memory mission progress
   * has unsaved changes (e.g. when pausing or exiting a ride back to menu).
   */
  public flushProgressToStorage(): void {
    if (!this.dirty) return;
    this.persist();
  }

  /**
   * Exploit-proof one-time reward collection for a completed Racing Mission.
   * Returns null if mission is incomplete or already collected.
   */
  public claimRacingMissionReward(
    missionId: string,
  ): RewardCelebrationPayload | null {
    const mission = getRacingMissionById(missionId);
    if (!mission) return null;

    if (!this.state.completedRacingMissionIds.includes(mission.id)) {
      return null;
    }
    if (this.state.claimedRacingMissionIds.includes(mission.id)) {
      return null;
    }

    const previousLevel = this.state.level;
    const previousXp = this.state.xp;

    // Atomically record claim BEFORE granting currency to prevent any re-entrancy exploit
    this.state = {
      ...this.state,
      claimedRacingMissionIds: [
        ...this.state.claimedRacingMissionIds,
        mission.id,
      ],
    };

    const totalCredits = mission.rewardCredits + mission.difficultyBonusCredits;
    this.addXpAndCredits(totalCredits, mission.rewardXp);

    // If the pinned mission was just claimed, auto-advance pin to next uncompleted mission
    if (this.state.pinnedRacingMissionId === mission.id) {
      const nextUnfinished = RACING_MISSIONS.find(
        (m) => !this.state.completedRacingMissionIds.includes(m.id),
      );
      this.state = {
        ...this.state,
        pinnedRacingMissionId: nextUnfinished?.id ?? null,
      };
    }

    const newlyUnlocked = this.evaluateAchievements();
    this.persist();

    return {
      source: 'racing-mission',
      title: mission.title,
      subtitle: mission.description,
      difficulty: mission.difficulty,
      creditsEarned: mission.rewardCredits,
      difficultyBonusCredits: mission.difficultyBonusCredits,
      xpEarned: mission.rewardXp,
      previousLevel,
      newLevel: this.state.level,
      previousXp,
      newXp: this.state.xp,
      nextLevelXp: xpForNextLevel(this.state.level),
      unlockedAchievementTitles: newlyUnlocked.map((a) => a.title),
    };
  }

  /**
   * Exploit-proof one-time reward collection for a completed Daily Challenge.
   * Returns null if challenge is incomplete, expired, or already collected.
   */
  public claimDailyChallengeReward(
    challengeId: string,
  ): RewardCelebrationPayload | null {
    this.ensureDailyChallengesFresh(true);

    const target = this.state.dailyChallenges.challenges.find(
      (c) => c.id === challengeId,
    );
    if (!target || !target.completed || target.claimed) {
      return null;
    }

    const previousLevel = this.state.level;
    const previousXp = this.state.xp;

    // Atomically mark claimed BEFORE crediting
    this.state = {
      ...this.state,
      dailyChallenges: {
        ...this.state.dailyChallenges,
        challenges: this.state.dailyChallenges.challenges.map((c) =>
          c.id === challengeId ? { ...c, claimed: true } : c,
        ),
      },
    };

    this.addXpAndCredits(target.rewardCredits, target.rewardXp);
    const newlyUnlocked = this.evaluateAchievements();
    this.persist();

    return {
      source: 'daily-challenge',
      title: target.title,
      subtitle: target.description,
      difficulty: target.difficulty,
      creditsEarned: target.rewardCredits,
      difficultyBonusCredits: 0,
      xpEarned: target.rewardXp,
      previousLevel,
      newLevel: this.state.level,
      previousXp,
      newXp: this.state.xp,
      nextLevelXp: xpForNextLevel(this.state.level),
      unlockedAchievementTitles: newlyUnlocked.map((a) => a.title),
    };
  }

  public recordRun(params: {
    mode: GameMode;
    distanceKm: number;
    topSpeedKmh: number;
    overtakes?: number;
    nearMisses: number;
    wheelieTimeSec?: number;
    bestWheelieStreakSec?: number;
    bestSurvivalSec?: number;
    collisions?: number;
    timeRemainingSec?: number;
    score: number;
    missionId?: string;
    missionSucceeded?: boolean;
    modeChallengeSucceeded?: boolean;
    modeChallengeSummary?: string;
    policeChallenge?: PoliceChaseChallenge;
    policeEscaped?: boolean;
    policeMaxWantedLevel?: number;
    policeDurationSec?: number;
    unsyncedDelta?: LiveSessionDelta;
    sessionCompletedMissionIds?: string[];
    sessionCompletedDailyIds?: string[];
    sessionUnlockedAchievementIds?: string[];
  }): RunSummary {
    // 1. Flush any remaining unsynced live delta first (zero double-counting)
    const remainingDelta: LiveSessionDelta = params.unsyncedDelta ?? {
      deltaDistanceKm: params.distanceKm,
      deltaOvertakes: params.overtakes ?? 0,
      deltaNearMisses: params.nearMisses,
      deltaWheelieSec: params.wheelieTimeSec ?? 0,
      peakSpeedKmh: params.topSpeedKmh,
      bestWheelieStreakSec: params.bestWheelieStreakSec ?? 0,
      bestSurvivalSec: params.bestSurvivalSec ?? 0,
    };

    const finalDeltaResult = this.applyLiveGameplayDelta(remainingDelta, false);

    const policeDifficultyMult = params.policeChallenge
      ? POLICE_DIFFICULTY_CONFIGS[params.policeChallenge.difficulty].rewardMultiplier
      : 1.3;

    const modeMultiplier =
      params.mode === 'police-chase'
        ? policeDifficultyMult
        : params.mode === 'championship'
          ? 1.52
          : params.mode === 'traffic-challenge'
            ? 1.38
            : params.mode === 'highway-rush'
              ? 1.35
              : params.mode === 'wheelie-challenge'
                ? 1.32
                : params.mode === 'quick-race' || params.mode === 'career'
                  ? 1.25
                  : params.mode === 'time-trial'
                    ? 1.2
                    : params.mode === 'endless-highway'
                      ? 1.15
                      : 1.0;

    let creditsEarned = Math.max(
      250,
      Math.round(
        (params.distanceKm * 680 +
          params.nearMisses * 240 +
          (params.overtakes ?? 0) * 65 +
          params.score * 0.14) *
          modeMultiplier,
      ),
    );

    let xpEarned = Math.max(
      120,
      Math.round(
        (params.distanceKm * 210 +
          params.nearMisses * 95 +
          (params.overtakes ?? 0) * 24 +
          params.topSpeedKmh * 1.4) *
          modeMultiplier,
      ),
    );

    // Mode challenge completion bonus for Quick Race, Championship, Traffic Challenge & Wheelie Challenge
    if (params.modeChallengeSucceeded) {
      if (params.mode === 'quick-race') {
        creditsEarned += 3500;
        xpEarned += 450;
      } else if (params.mode === 'championship') {
        creditsEarned += 6500;
        xpEarned += 820;
      } else if (params.mode === 'traffic-challenge') {
        creditsEarned += 4500;
        xpEarned += 550;
      } else if (params.mode === 'wheelie-challenge') {
        creditsEarned += 4200;
        xpEarned += 520;
      }
    }

    const unlockedBikeIds: string[] = [];
    const mission = params.missionId
      ? getCareerMissionById(params.missionId)
      : undefined;

    const completedSet = new Set(this.state.completedMissionIds);
    const nextMedals: Record<string, MedalTier> = { ...this.state.missionMedals };
    let medalEarned: MedalTier | undefined;

    if (mission && params.missionSucceeded) {
      const firstClear = !completedSet.has(mission.id);
      completedSet.add(mission.id);
      medalEarned = computeMissionMedal(mission, {
        succeeded: true,
        timeRemainingSec: params.timeRemainingSec ?? 0,
        collisions: params.collisions ?? 0,
      });
      const bestMedal = pickHigherMedal(nextMedals[mission.id], medalEarned);
      if (bestMedal) {
        nextMedals[mission.id] = bestMedal;
      }

      const medalBonusCr =
        medalEarned === 'gold' ? 2500 : medalEarned === 'silver' ? 1000 : 0;

      creditsEarned +=
        (firstClear
          ? mission.rewardCredits
          : Math.round(mission.rewardCredits * 0.35)) + medalBonusCr;
      xpEarned += firstClear
        ? mission.rewardXp
        : Math.round(mission.rewardXp * 0.35);

      if (mission.unlockBikeId && this.unlockBikeReward(mission.unlockBikeId)) {
        unlockedBikeIds.push(mission.unlockBikeId);
      }

      // Also check if finishing this mission completed a chapter's reward bike
      const chapter = CAREER_CHAPTERS.find((c) => c.id === mission.chapterId);
      if (
        chapter &&
        chapter.missions.every((m) => completedSet.has(m.id)) &&
        this.unlockBikeReward(chapter.rewardBikeId)
      ) {
        unlockedBikeIds.push(chapter.rewardBikeId);
      }
    }

    // Police Chase Mode payouts & permanent challenge completion tracking
    const completedPoliceSet = new Set(this.state.completedPoliceChallengeIds);
    if (params.mode === 'police-chase') {
      const durationSec = Math.max(0, params.policeDurationSec ?? 0);
      const maxWanted = Math.max(1, params.policeMaxWantedLevel ?? 1);
      creditsEarned += Math.round(
        (durationSec * 42 + maxWanted * 380) * policeDifficultyMult,
      );
      xpEarned += Math.round(
        (durationSec * 9 + maxWanted * 75) * policeDifficultyMult,
      );

      if (params.policeChallenge && params.policeEscaped) {
        const firstPoliceClear = !completedPoliceSet.has(params.policeChallenge.id);
        completedPoliceSet.add(params.policeChallenge.id);
        creditsEarned += firstPoliceClear
          ? params.policeChallenge.rewardCredits
          : Math.round(params.policeChallenge.rewardCredits * 0.4);
        xpEarned += firstPoliceClear
          ? params.policeChallenge.rewardXp
          : Math.round(params.policeChallenge.rewardXp * 0.4);
      }
    }

    const isNewBestScore = params.score > this.state.records.bestScore;
    const isNewTopSpeed =
      params.topSpeedKmh >= this.state.records.bestTopSpeedKmh &&
      params.topSpeedKmh > 0;

    this.state = {
      ...this.state,
      completedMissionIds: Array.from(completedSet),
      missionMedals: nextMedals,
      completedPoliceChallengeIds: Array.from(completedPoliceSet),
      records: {
        ...this.state.records,
        bestScore: Math.max(
          this.state.records.bestScore,
          Math.round(params.score),
        ),
        bestTopSpeedKmh: Math.max(
          this.state.records.bestTopSpeedKmh,
          Math.round(params.topSpeedKmh),
        ),
        longestRunKm: Math.max(
          this.state.records.longestRunKm,
          Number(params.distanceKm.toFixed(2)),
        ),
        runsCompleted: this.state.records.runsCompleted + 1,
      },
    };

    this.addXpAndCredits(creditsEarned, xpEarned);
    const endUnlockedAchievements = this.evaluateAchievements();
    this.persist();

    const mergedUnlockedAchIds = Array.from(
      new Set([
        ...(params.sessionUnlockedAchievementIds ?? []),
        ...finalDeltaResult.newlyUnlockedAchievements.map((a) => a.id),
        ...endUnlockedAchievements.map((a) => a.id),
      ]),
    );

    const mergedCompletedMissions = Array.from(
      new Set([
        ...(params.sessionCompletedMissionIds ?? []),
        ...finalDeltaResult.newlyCompletedMissions.map((m) => m.id),
      ]),
    );

    const mergedCompletedDailies = Array.from(
      new Set([
        ...(params.sessionCompletedDailyIds ?? []),
        ...finalDeltaResult.newlyCompletedDailies.map((d) => d.id),
      ]),
    );

    return {
      mode: params.mode,
      distanceKm: Number(params.distanceKm.toFixed(2)),
      topSpeedKmh: Math.round(params.topSpeedKmh),
      overtakes: params.overtakes ?? 0,
      nearMisses: params.nearMisses,
      wheelieTimeSec: Number((params.wheelieTimeSec ?? 0).toFixed(1)),
      bestSurvivalSec: Number((params.bestSurvivalSec ?? 0).toFixed(1)),
      score: Math.round(params.score),
      creditsEarned,
      xpEarned,
      isNewBestScore,
      isNewTopSpeed,
      missionId: mission?.id,
      missionTitle: mission?.title,
      missionSucceeded: params.missionSucceeded,
      medalEarned,
      modeChallengeSucceeded: params.modeChallengeSucceeded,
      modeChallengeSummary: params.modeChallengeSummary,
      policeChallengeId: params.policeChallenge?.id,
      policeChallengeTitle: params.policeChallenge?.title,
      policeDifficulty: params.policeChallenge?.difficulty,
      policeEscaped: params.policeEscaped,
      policeMaxWantedLevel: params.policeMaxWantedLevel,
      policeDurationSec:
        typeof params.policeDurationSec === 'number'
          ? Number(params.policeDurationSec.toFixed(1))
          : undefined,
      unlockedBikeIds,
      unlockedAchievementIds: mergedUnlockedAchIds,
      completedRacingMissionIds: mergedCompletedMissions,
      completedDailyChallengeIds: mergedCompletedDailies,
    };
  }

  /**
   * Synchronizes credits, XP, and level strictly from an authoritative backend
   * transaction response (e.g., AIE daily reward claim) without double-awarding.
   */
  public applyVerifiedServerBalance(
    credits: number,
    xp: number,
    level: number,
  ): void {
    if (
      !Number.isFinite(credits) ||
      !Number.isFinite(xp) ||
      !Number.isFinite(level)
    ) {
      return;
    }
    this.state = {
      ...this.state,
      credits: Math.max(0, Math.min(999999999, Math.round(credits))),
      xp: Math.max(0, Math.min(999999999, Math.round(xp))),
      level: Math.max(1, Math.min(500, Math.round(level))),
    };
    this.evaluateAchievements();
    this.persist();
  }

  public resetProgress(): void {
    const preservedSettings = { ...this.state.settings };
    this.state = {
      ...createDefaultSaveData(),
      settings: preservedSettings,
    };
    this.persist();
  }
}
