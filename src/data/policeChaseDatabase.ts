import type {
  EnvironmentId,
  PoliceChaseChallenge,
  PoliceDifficulty,
  PoliceDifficultyConfig,
  TimeOfDay,
  WeatherMode,
} from '../types/game';

export const POLICE_DIFFICULTY_CONFIGS: Record<
  PoliceDifficulty,
  PoliceDifficultyConfig
> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    subtitle: 'Measured patrol response with generous escape spacing.',
    speedScale: 0.88,
    persistence: 0.72,
    maxWantedLevel: 3,
    escalationRate: 0.75,
    distanceScale: 0.85,
    timeScale: 1.15,
    rewardMultiplier: 1.0,
    maxCollisionsBonus: 2,
  },
  normal: {
    id: 'normal',
    label: 'Normal',
    subtitle: 'Coordinated SUV and Sports units adapting to highway speed.',
    speedScale: 1.0,
    persistence: 1.0,
    maxWantedLevel: 4,
    escalationRate: 1.0,
    distanceScale: 1.0,
    timeScale: 1.0,
    rewardMultiplier: 1.45,
    maxCollisionsBonus: 1,
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    subtitle: 'High-speed interceptors with relentless flanking recovery.',
    speedScale: 1.12,
    persistence: 1.24,
    maxWantedLevel: 5,
    escalationRate: 1.28,
    distanceScale: 1.2,
    timeScale: 0.94,
    rewardMultiplier: 2.0,
    maxCollisionsBonus: 0,
  },
  extreme: {
    id: 'extreme',
    label: 'Extreme',
    subtitle: 'Full Level 5 Interceptor Task Force — zero margin for error.',
    speedScale: 1.22,
    persistence: 1.45,
    maxWantedLevel: 5,
    escalationRate: 1.55,
    distanceScale: 1.38,
    timeScale: 0.88,
    rewardMultiplier: 2.8,
    maxCollisionsBonus: 0,
  },
};

export const POLICE_DIFFICULTY_ORDER: PoliceDifficulty[] = [
  'easy',
  'normal',
  'hard',
  'extreme',
];

export interface PoliceChallengeBlueprint {
  id: string;
  title: string;
  description: string;
  objectiveType: 'escape-distance' | 'speed-escape' | 'survival-escape' | 'clean-escape' | 'full-breakout';
  baseDistanceKm: number;
  baseDurationSec: number;
  baseTargetSpeedKmh?: number;
  baseMaxCollisions?: number;
  baseTimeLimitSec: number;
  baseRewardCredits: number;
  baseRewardXp: number;
  environmentId: EnvironmentId;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
}

export const POLICE_CHALLENGE_BLUEPRINTS: PoliceChallengeBlueprint[] = [
  {
    id: 'pc-metro-breakout',
    title: 'Metro Highway Breakout',
    description:
      'Outrun pursuing police cruisers across the Metropolitan Expressway and cross the escape perimeter.',
    objectiveType: 'escape-distance',
    baseDistanceKm: 3.6,
    baseDurationSec: 0,
    baseTimeLimitSec: 95,
    baseRewardCredits: 6200,
    baseRewardXp: 650,
    environmentId: 'metropolitan',
    timeOfDay: 'night',
    weather: 'clear',
  },
  {
    id: 'pc-velocity-evasion',
    title: 'Redline Speed Breakout',
    description:
      'Shatter the radar speed threshold and open an insurmountable gap past highway patrol units.',
    objectiveType: 'speed-escape',
    baseDistanceKm: 3.2,
    baseDurationSec: 0,
    baseTargetSpeedKmh: 245,
    baseTimeLimitSec: 90,
    baseRewardCredits: 7000,
    baseRewardXp: 740,
    environmentId: 'neon-night',
    timeOfDay: 'night',
    weather: 'clear',
  },
  {
    id: 'pc-endurance-evasion',
    title: 'Pursuit Survival Run',
    description:
      'Stay ahead of escalating police reinforcements for the full target duration while covering escape mileage.',
    objectiveType: 'survival-escape',
    baseDistanceKm: 3.0,
    baseDurationSec: 55,
    baseTimeLimitSec: 115,
    baseRewardCredits: 7400,
    baseRewardXp: 780,
    environmentId: 'coastal',
    timeOfDay: 'sunset',
    weather: 'clear',
  },
  {
    id: 'pc-zero-contact',
    title: 'Ghost Protocol Escape',
    description:
      'Escape the storm corridor dragnet with minimal collisions to keep your bike unscathed.',
    objectiveType: 'clean-escape',
    baseDistanceKm: 3.8,
    baseDurationSec: 0,
    baseMaxCollisions: 2,
    baseTimeLimitSec: 105,
    baseRewardCredits: 8200,
    baseRewardXp: 860,
    environmentId: 'rainy-urban',
    timeOfDay: 'night',
    weather: 'rain',
  },
  {
    id: 'pc-apex-dragnet',
    title: 'Interceptor Dragnet',
    description:
      'Combine high-speed bursts, sustained survival, and full escape distance against elite interceptors.',
    objectiveType: 'full-breakout',
    baseDistanceKm: 4.8,
    baseDurationSec: 50,
    baseTargetSpeedKmh: 265,
    baseMaxCollisions: 3,
    baseTimeLimitSec: 125,
    baseRewardCredits: 9800,
    baseRewardXp: 1050,
    environmentId: 'futuristic',
    timeOfDay: 'night',
    weather: 'clear',
  },
];

/**
 * Resolves concrete scaled targets & rewards for a given Police Chase Challenge + Difficulty.
 */
export function buildPoliceChaseChallenge(
  blueprintId: string,
  difficulty: PoliceDifficulty,
): PoliceChaseChallenge {
  const bp =
    POLICE_CHALLENGE_BLUEPRINTS.find((b) => b.id === blueprintId) ??
    POLICE_CHALLENGE_BLUEPRINTS[0];
  const cfg = POLICE_DIFFICULTY_CONFIGS[difficulty];

  const targetDistanceKm = Number(
    (bp.baseDistanceKm * cfg.distanceScale).toFixed(1),
  );
  const targetDurationSec =
    bp.baseDurationSec > 0
      ? Math.round(bp.baseDurationSec * (0.85 + (cfg.distanceScale - 0.85) * 0.65))
      : 0;

  const speedBonus =
    difficulty === 'extreme'
      ? 35
      : difficulty === 'hard'
        ? 20
        : difficulty === 'normal'
          ? 8
          : -10;
  const targetSpeedKmh = bp.baseTargetSpeedKmh
    ? Math.max(210, Math.min(340, bp.baseTargetSpeedKmh + speedBonus))
    : undefined;

  const maxCollisions =
    typeof bp.baseMaxCollisions === 'number'
      ? Math.max(1, bp.baseMaxCollisions + cfg.maxCollisionsBonus - (difficulty === 'extreme' ? 1 : 0))
      : undefined;

  const timeLimitSec = Math.round(bp.baseTimeLimitSec * cfg.timeScale);
  const rewardCredits = Math.round(bp.baseRewardCredits * cfg.rewardMultiplier);
  const rewardXp = Math.round(bp.baseRewardXp * cfg.rewardMultiplier);

  const parts: string[] = [`Escape ${targetDistanceKm} km`];
  if (targetSpeedKmh) parts.push(`Hit ${targetSpeedKmh} km/h`);
  if (targetDurationSec > 0) parts.push(`Survive ${targetDurationSec}s`);
  if (typeof maxCollisions === 'number') {
    parts.push(`Max ${maxCollisions} hits`);
  }

  return {
    id: `${bp.id}:${difficulty}`,
    blueprintId: bp.id,
    difficulty,
    title: bp.title,
    description: bp.description,
    objectiveType: bp.objectiveType,
    objectiveSummary: parts.join(' · '),
    targetDistanceKm,
    targetDurationSec,
    targetSpeedKmh,
    maxCollisions,
    timeLimitSec,
    rewardCredits,
    rewardXp,
    environmentId: bp.environmentId,
    timeOfDay: bp.timeOfDay,
    weather: bp.weather,
  };
}

export function getAllPoliceChallengeBlueprints(): PoliceChallengeBlueprint[] {
  return POLICE_CHALLENGE_BLUEPRINTS;
}
