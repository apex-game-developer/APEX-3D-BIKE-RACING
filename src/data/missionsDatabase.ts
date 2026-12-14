import type {
  CareerAchievement,
  DailyChallengeDefinition,
  DailyChallengeState,
  MissionDifficulty,
  RacingMissionDefinition,
  RacingMissionType,
} from '../types/game';

export const MISSION_TYPE_LABELS: Record<RacingMissionType, string> = {
  distance: 'Distance Challenge',
  speed: 'Speed Challenge',
  overtake: 'Overtaking Challenge',
  'near-miss': 'Near Miss Challenge',
  wheelie: 'Wheelie Challenge',
  survival: 'Survival Challenge',
  traffic: 'Traffic Challenge',
};

export const DIFFICULTY_LABELS: Record<MissionDifficulty, string> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

/**
 * Complete catalog of 21 Racing Missions across all 7 mission categories
 * and 3 difficulty tiers (Easy / Medium / Hard).
 *
 * - 'cumulative' missions retain incremental progress permanently across sessions.
 * - 'peak' missions retain the highest single-run value reached toward the target.
 * - 'streak' missions retain the longest uninterrupted streak achieved toward the target.
 */
export const RACING_MISSIONS: RacingMissionDefinition[] = [
  // 1. DISTANCE CHALLENGES
  {
    id: 'rm-dist-easy',
    title: 'Highway Shakedown',
    description: 'Travel 5 km across any expressway corridor to warm up your tires.',
    type: 'distance',
    difficulty: 'easy',
    trackingMode: 'cumulative',
    targetValue: 5,
    unit: 'km',
    rewardCredits: 3200,
    difficultyBonusCredits: 0,
    rewardXp: 320,
  },
  {
    id: 'rm-dist-medium',
    title: 'Continental Cruiser',
    description: 'Cover 18 km of total highway distance across your racing sessions.',
    type: 'distance',
    difficulty: 'medium',
    trackingMode: 'cumulative',
    targetValue: 18,
    unit: 'km',
    rewardCredits: 7500,
    difficultyBonusCredits: 1800,
    rewardXp: 780,
  },
  {
    id: 'rm-dist-hard',
    title: 'Endurance Cannonball',
    description: 'Log 45 km of high-velocity highway mileage to prove long-haul stamina.',
    type: 'distance',
    difficulty: 'hard',
    trackingMode: 'cumulative',
    targetValue: 45,
    unit: 'km',
    rewardCredits: 16500,
    difficultyBonusCredits: 5500,
    rewardXp: 1850,
  },

  // 2. SPEED CHALLENGES
  {
    id: 'rm-speed-easy',
    title: 'Redline Awakening',
    description: 'Accelerate past 240 km/h on any open expressway straightaway.',
    type: 'speed',
    difficulty: 'easy',
    trackingMode: 'peak',
    targetValue: 240,
    unit: 'km/h',
    rewardCredits: 3000,
    difficultyBonusCredits: 0,
    rewardXp: 300,
  },
  {
    id: 'rm-speed-medium',
    title: 'Mach Expressway',
    description: 'Break 295 km/h using full tuck aerodynamics and nitrous boost.',
    type: 'speed',
    difficulty: 'medium',
    trackingMode: 'peak',
    targetValue: 295,
    unit: 'km/h',
    rewardCredits: 8200,
    difficultyBonusCredits: 2200,
    rewardXp: 860,
  },
  {
    id: 'rm-speed-hard',
    title: 'Terminal Velocity',
    description: 'Shatter 345 km/h on a tuned superbike or hyperbike machine.',
    type: 'speed',
    difficulty: 'hard',
    trackingMode: 'peak',
    targetValue: 345,
    unit: 'km/h',
    rewardCredits: 18000,
    difficultyBonusCredits: 6500,
    rewardXp: 2100,
  },

  // 3. OVERTAKING CHALLENGES
  {
    id: 'rm-overtake-easy',
    title: 'Clean Lane Passes',
    description: 'Overtake 15 highway vehicles cleanly without colliding.',
    type: 'overtake',
    difficulty: 'easy',
    trackingMode: 'cumulative',
    targetValue: 15,
    unit: 'overtakes',
    rewardCredits: 3400,
    difficultyBonusCredits: 0,
    rewardXp: 340,
  },
  {
    id: 'rm-overtake-medium',
    title: 'Expressway Weaver',
    description: 'Execute 45 successful vehicle overtakes across expressway traffic.',
    type: 'overtake',
    difficulty: 'medium',
    trackingMode: 'cumulative',
    targetValue: 45,
    unit: 'overtakes',
    rewardCredits: 8400,
    difficultyBonusCredits: 2100,
    rewardXp: 890,
  },
  {
    id: 'rm-overtake-hard',
    title: 'Apex Slalom Ace',
    description: 'Complete 110 clean vehicle overtakes across multi-class traffic.',
    type: 'overtake',
    difficulty: 'hard',
    trackingMode: 'cumulative',
    targetValue: 110,
    unit: 'overtakes',
    rewardCredits: 17500,
    difficultyBonusCredits: 6000,
    rewardXp: 1950,
  },

  // 4. NEAR MISS CHALLENGES
  {
    id: 'rm-nearmiss-easy',
    title: 'Mirror Brush',
    description: 'Pass razor-close to 8 traffic vehicles without making contact.',
    type: 'near-miss',
    difficulty: 'easy',
    trackingMode: 'cumulative',
    targetValue: 8,
    unit: 'near misses',
    rewardCredits: 3600,
    difficultyBonusCredits: 0,
    rewardXp: 360,
  },
  {
    id: 'rm-nearmiss-medium',
    title: 'Razor Margin',
    description: 'Thread 25 high-speed near misses past highway traffic cleanly.',
    type: 'near-miss',
    difficulty: 'medium',
    trackingMode: 'cumulative',
    targetValue: 25,
    unit: 'near misses',
    rewardCredits: 9000,
    difficultyBonusCredits: 2500,
    rewardXp: 950,
  },
  {
    id: 'rm-nearmiss-hard',
    title: 'Ghost Slipstream',
    description: 'Score 60 precision near misses at high velocity without crashing.',
    type: 'near-miss',
    difficulty: 'hard',
    trackingMode: 'cumulative',
    targetValue: 60,
    unit: 'near misses',
    rewardCredits: 19000,
    difficultyBonusCredits: 7000,
    rewardXp: 2200,
  },

  // 5. WHEELIE CHALLENGES
  {
    id: 'rm-wheelie-easy',
    title: 'Front-End Lift',
    description: 'Hold a wheelie with Left Shift for 6 total seconds on the highway.',
    type: 'wheelie',
    difficulty: 'easy',
    trackingMode: 'cumulative',
    targetValue: 6,
    unit: 's',
    rewardCredits: 3500,
    difficultyBonusCredits: 0,
    rewardXp: 350,
  },
  {
    id: 'rm-wheelie-medium',
    title: 'Balance Point',
    description: 'Maintain wheelies for 18 total seconds at highway racing speed.',
    type: 'wheelie',
    difficulty: 'medium',
    trackingMode: 'cumulative',
    targetValue: 18,
    unit: 's',
    rewardCredits: 8600,
    difficultyBonusCredits: 2400,
    rewardXp: 920,
  },
  {
    id: 'rm-wheelie-hard',
    title: 'Skyward Sovereign',
    description: 'Hold wheelies for 40 total seconds to master rear-wheel control.',
    type: 'wheelie',
    difficulty: 'hard',
    trackingMode: 'cumulative',
    targetValue: 40,
    unit: 's',
    rewardCredits: 18500,
    difficultyBonusCredits: 6200,
    rewardXp: 2050,
  },

  // 6. SURVIVAL CHALLENGES
  {
    id: 'rm-survival-easy',
    title: 'Clean Stint',
    description: 'Ride for 35 continuous seconds without colliding with traffic.',
    type: 'survival',
    difficulty: 'easy',
    trackingMode: 'streak',
    targetValue: 35,
    unit: 's',
    rewardCredits: 3400,
    difficultyBonusCredits: 0,
    rewardXp: 340,
  },
  {
    id: 'rm-survival-medium',
    title: 'Unbroken Rhythm',
    description: 'Survive 75 continuous seconds at speed without a single crash.',
    type: 'survival',
    difficulty: 'medium',
    trackingMode: 'streak',
    targetValue: 75,
    unit: 's',
    rewardCredits: 8800,
    difficultyBonusCredits: 2400,
    rewardXp: 940,
  },
  {
    id: 'rm-survival-hard',
    title: 'Iron Nerve Endurance',
    description: 'Ride for 135 continuous seconds in live traffic with zero impacts.',
    type: 'survival',
    difficulty: 'hard',
    trackingMode: 'streak',
    targetValue: 135,
    unit: 's',
    rewardCredits: 19500,
    difficultyBonusCredits: 7200,
    rewardXp: 2250,
  },

  // 7. TRAFFIC CHALLENGES
  {
    id: 'rm-traffic-easy',
    title: 'Rush Hour Opener',
    description: 'Complete 12 successful overtakes through active highway traffic.',
    type: 'traffic',
    difficulty: 'easy',
    trackingMode: 'cumulative',
    targetValue: 12,
    unit: 'overtakes',
    rewardCredits: 3300,
    difficultyBonusCredits: 0,
    rewardXp: 330,
  },
  {
    id: 'rm-traffic-medium',
    title: 'Gridlock Surgeon',
    description: 'Complete 35 successful overtakes weaving through cars, buses, and trucks.',
    type: 'traffic',
    difficulty: 'medium',
    trackingMode: 'cumulative',
    targetValue: 35,
    unit: 'overtakes',
    rewardCredits: 8200,
    difficultyBonusCredits: 2200,
    rewardXp: 880,
  },
  {
    id: 'rm-traffic-hard',
    title: 'Peak Traffic Domination',
    description: 'Complete 85 successful traffic overtakes across congested corridors.',
    type: 'traffic',
    difficulty: 'hard',
    trackingMode: 'cumulative',
    targetValue: 85,
    unit: 'overtakes',
    rewardCredits: 17800,
    difficultyBonusCredits: 6400,
    rewardXp: 2000,
  },
];

export function getRacingMissionById(
  id: string,
): RacingMissionDefinition | undefined {
  return RACING_MISSIONS.find((m) => m.id === id);
}

/**
 * Pool of Daily Challenges rotated deterministically (3 per calendar day).
 */
export const DAILY_CHALLENGE_POOL: DailyChallengeDefinition[] = [
  {
    id: 'daily-dist-15',
    title: 'Expressway Marathon',
    description: 'Travel 15 km across any mode today.',
    type: 'distance',
    difficulty: 'medium',
    trackingMode: 'cumulative',
    targetValue: 15,
    unit: 'km',
    rewardCredits: 6500,
    rewardXp: 650,
  },
  {
    id: 'daily-overtake-20',
    title: 'Traffic Sweeper',
    description: 'Complete 20 clean vehicle overtakes today.',
    type: 'overtake',
    difficulty: 'easy',
    trackingMode: 'cumulative',
    targetValue: 20,
    unit: 'overtakes',
    rewardCredits: 5200,
    rewardXp: 520,
  },
  {
    id: 'daily-speed-280',
    title: 'High-Velocity Sprint',
    description: 'Reach 280 km/h on any expressway run today.',
    type: 'speed',
    difficulty: 'medium',
    trackingMode: 'peak',
    targetValue: 280,
    unit: 'km/h',
    rewardCredits: 6800,
    rewardXp: 680,
  },
  {
    id: 'daily-nearmiss-12',
    title: 'Close Quarters',
    description: 'Score 12 near-miss passes without collision today.',
    type: 'near-miss',
    difficulty: 'medium',
    trackingMode: 'cumulative',
    targetValue: 12,
    unit: 'near misses',
    rewardCredits: 6200,
    rewardXp: 620,
  },
  {
    id: 'daily-wheelie-10',
    title: 'Apex Stunt Rider',
    description: 'Hold a wheelie for 10 total seconds today.',
    type: 'wheelie',
    difficulty: 'easy',
    trackingMode: 'cumulative',
    targetValue: 10,
    unit: 's',
    rewardCredits: 5400,
    rewardXp: 540,
  },
  {
    id: 'daily-survival-60',
    title: 'Zero-Incident Run',
    description: 'Ride 60 continuous seconds without crashing today.',
    type: 'survival',
    difficulty: 'medium',
    trackingMode: 'streak',
    targetValue: 60,
    unit: 's',
    rewardCredits: 6400,
    rewardXp: 640,
  },
  {
    id: 'daily-traffic-30',
    title: 'Commuter Blitz',
    description: 'Complete 30 successful traffic overtakes today.',
    type: 'traffic',
    difficulty: 'hard',
    trackingMode: 'cumulative',
    targetValue: 30,
    unit: 'overtakes',
    rewardCredits: 8200,
    rewardXp: 820,
  },
  {
    id: 'daily-dist-8',
    title: 'Daily Warmup',
    description: 'Cover 8 km of highway distance today.',
    type: 'distance',
    difficulty: 'easy',
    trackingMode: 'cumulative',
    targetValue: 8,
    unit: 'km',
    rewardCredits: 4600,
    rewardXp: 460,
  },
  {
    id: 'daily-speed-310',
    title: 'Superbike Redline',
    description: 'Hit 310 km/h during any session today.',
    type: 'speed',
    difficulty: 'hard',
    trackingMode: 'peak',
    targetValue: 310,
    unit: 'km/h',
    rewardCredits: 8800,
    rewardXp: 880,
  },
];

export function getLocalDateKey(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Picks 3 distinct rotating daily challenges for a given local date key (YYYY-MM-DD),
 * ensuring diverse mission categories each day.
 */
export function buildDailyChallengesForDate(
  dateKey: string,
): DailyChallengeState[] {
  // Simple deterministic integer hash from dateKey
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const seed = Math.abs(hash);

  // Pick 3 challenges with unique mission types
  const chosen: DailyChallengeDefinition[] = [];
  const usedTypes = new Set<RacingMissionType>();

  for (let offset = 0; offset < DAILY_CHALLENGE_POOL.length && chosen.length < 3; offset += 1) {
    const idx = (seed + offset * 3) % DAILY_CHALLENGE_POOL.length;
    const candidate = DAILY_CHALLENGE_POOL[idx];
    if (!usedTypes.has(candidate.type)) {
      usedTypes.add(candidate.type);
      chosen.push(candidate);
    }
  }

  return chosen.map((def) => ({
    id: `${dateKey}:${def.id}`,
    definitionId: def.id,
    title: def.title,
    description: def.description,
    type: def.type,
    difficulty: def.difficulty,
    trackingMode: def.trackingMode,
    targetValue: def.targetValue,
    unit: def.unit,
    rewardCredits: def.rewardCredits,
    rewardXp: def.rewardXp,
    progress: 0,
    completed: false,
    claimed: false,
  }));
}

/**
 * Extended Milestone Achievements (merged with Career Achievements in ProgressionStore).
 */
export const EXTRA_RACING_ACHIEVEMENTS: CareerAchievement[] = [
  {
    id: 'ach-speed-demon',
    title: 'Speed Demon',
    description: 'Reach 280 km/h on any expressway run.',
    rewardCredits: 5500,
    rewardXp: 600,
  },
  {
    id: 'ach-overtaking-expert',
    title: 'Overtaking Expert',
    description: 'Complete 50 clean traffic overtakes across your career.',
    rewardCredits: 6500,
    rewardXp: 700,
  },
  {
    id: 'ach-wheelie-master',
    title: 'Wheelie Master',
    description: 'Accumulate 30 seconds of wheelie ride time.',
    rewardCredits: 7000,
    rewardXp: 750,
  },
  {
    id: 'ach-highway-survivor',
    title: 'Highway Survivor',
    description: 'Survive 90 continuous seconds in traffic without crashing.',
    rewardCredits: 8500,
    rewardXp: 900,
  },
  {
    id: 'ach-legendary-rider',
    title: 'Legendary Rider',
    description: 'Complete 10 Racing Missions or reach Rider Level 10.',
    rewardCredits: 25000,
    rewardXp: 2500,
  },
];

export function formatMissionValue(value: number, unit: string): string {
  if (unit === 'km') return value.toFixed(2);
  if (unit === 's') return value >= 10 ? String(Math.floor(value)) : value.toFixed(1);
  return String(Math.floor(value));
}
