import type {
  BikeCustomization,
  CareerAchievement,
  CareerChapter,
  CareerMission,
  EnvironmentId,
  ExhaustFinish,
  MedalTier,
  TimeOfDay,
  VisualFxType,
  WeatherMode,
  WheelSpokeStyle,
} from '../types/game';

export interface EnvironmentInfo {
  id: EnvironmentId;
  name: string;
  subtitle: string;
  defaultTime: TimeOfDay;
  defaultWeather: WeatherMode;
  accentHex: string;
}

export const ENVIRONMENT_DATABASE: EnvironmentInfo[] = [
  {
    id: 'metropolitan',
    name: 'Metropolitan Expressway',
    subtitle: 'Elevated skyline highway with downtown towers & steel gantries',
    defaultTime: 'sunset',
    defaultWeather: 'clear',
    accentHex: '#F59E0B',
  },
  {
    id: 'neon-night',
    name: 'Neon Night District',
    subtitle: 'Midnight megacity bathed in magenta & electric cyan architecture',
    defaultTime: 'night',
    defaultWeather: 'clear',
    accentHex: '#06B6D4',
  },
  {
    id: 'mountain',
    name: 'Alpine Ridge Pass',
    subtitle: 'High-altitude mountain highway flanked by snow-dusted peaks & pines',
    defaultTime: 'morning',
    defaultWeather: 'clear',
    accentHex: '#10B981',
  },
  {
    id: 'desert',
    name: 'Red Canyon Highway',
    subtitle: 'Sun-scorched desert straightaway through sandstone mesas & arches',
    defaultTime: 'sunset',
    defaultWeather: 'clear',
    accentHex: '#EA580C',
  },
  {
    id: 'coastal',
    name: 'Pacific Coast Viaduct',
    subtitle: 'Oceanfront expressway with turquoise bay, cliffs & suspension bridge',
    defaultTime: 'morning',
    defaultWeather: 'clear',
    accentHex: '#38BDF8',
  },
  {
    id: 'rainy-urban',
    name: 'Stormwater Metro',
    subtitle: 'Rain-drenched urban corridor with reflective wet tarmac & downpour',
    defaultTime: 'night',
    defaultWeather: 'rain',
    accentHex: '#6366F1',
  },
  {
    id: 'futuristic',
    name: 'Hyperion Neo-Corridor',
    subtitle: 'Illuminated futuristic racing viaduct with glowing energy portals',
    defaultTime: 'night',
    defaultWeather: 'clear',
    accentHex: '#E11D48',
  },
];

export function getEnvironmentInfo(id: EnvironmentId): EnvironmentInfo {
  return ENVIRONMENT_DATABASE.find((e) => e.id === id) ?? ENVIRONMENT_DATABASE[0];
}

export const DEFAULT_BIKE_CUSTOMIZATION: BikeCustomization = {
  bodyColorHex: null,
  wheelColorHex: '#171C25',
  rimStyle: null,
  headlightColorHex: '#E8F4FF',
  exhaustFinish: 'titanium',
  riderSuitColorHex: null,
  visualFx: 'nitro-flame',
};

export const CUSTOM_BODY_COLORS: { label: string; hex: string | null }[] = [
  { label: 'Livery Default', hex: null },
  { label: 'Corsa Red', hex: '#DC2626' },
  { label: 'Apex Crimson', hex: '#E11D48' },
  { label: 'Cobalt GP', hex: '#2563EB' },
  { label: 'Emerald Works', hex: '#10B981' },
  { label: 'Solar Amber', hex: '#F59E0B' },
  { label: 'Alpen Orange', hex: '#EA580C' },
  { label: 'Electric Cyan', hex: '#06B6D4' },
  { label: 'Obsidian Stealth', hex: '#181C24' },
  { label: 'Pearl Glacier', hex: '#E2E8F0' },
  { label: 'Acid Lime', hex: '#84CC16' },
  { label: 'Royal Violet', hex: '#7C3AED' },
];

export const CUSTOM_WHEEL_COLORS: { label: string; hex: string }[] = [
  { label: 'Forged Satin Black', hex: '#171C25' },
  { label: 'Race Gold', hex: '#D4A037' },
  { label: 'Machined Silver', hex: '#CBD5E1' },
  { label: 'Bronze Mag', hex: '#92623A' },
  { label: 'Corsa Red', hex: '#DC2626' },
  { label: 'Electric Cyan', hex: '#06B6D4' },
  { label: 'Fluoro Lime', hex: '#84CC16' },
  { label: 'Pearl White', hex: '#F1F5F9' },
];

export const CUSTOM_RIM_STYLES: { label: string; value: WheelSpokeStyle | null }[] = [
  { label: 'Factory OEM', value: null },
  { label: 'Split 5-Y Forged', value: 'split-5y' },
  { label: '10-Spoke Race', value: 'forged-10' },
  { label: 'Tri-Blade Carbon', value: 'tri-blade' },
  { label: 'Turbine 6-Vane', value: 'turbine-6' },
  { label: 'Mesh 7-Spoke', value: 'mesh-7' },
];

export const CUSTOM_HEADLIGHT_COLORS: { label: string; hex: string }[] = [
  { label: 'Xenon White', hex: '#E8F4FF' },
  { label: 'Ice Blue', hex: '#38BDF8' },
  { label: 'GT Endurance Amber', hex: '#FBBF24' },
  { label: 'Cyber Violet', hex: '#A855F7' },
  { label: 'Emerald Laser', hex: '#34D399' },
  { label: 'Crimson Track', hex: '#FB7185' },
];

export const CUSTOM_EXHAUST_FINISHES: { label: string; value: ExhaustFinish }[] = [
  { label: 'Brushed Titanium', value: 'titanium' },
  { label: 'Dry Carbon Fiber', value: 'carbon' },
  { label: 'Mirror Chrome', value: 'chrome' },
  { label: 'Heat-Treated Blue', value: 'burnt-blue' },
];

export const CUSTOM_SUIT_COLORS: { label: string; hex: string | null }[] = [
  { label: 'Match Bike', hex: null },
  { label: 'Factory Red', hex: '#E11D48' },
  { label: 'Midnight Carbon', hex: '#334155' },
  { label: 'GP Cobalt', hex: '#2563EB' },
  { label: 'Hi-Vis Amber', hex: '#F59E0B' },
  { label: 'Circuit Lime', hex: '#84CC16' },
  { label: 'Ice White', hex: '#F1F5F9' },
  { label: 'Neon Cyan', hex: '#06B6D4' },
];

export const CUSTOM_VISUAL_FX: { label: string; value: VisualFxType; detail: string }[] = [
  { label: 'Nitrous Exhaust Flame', value: 'nitro-flame', detail: 'Blue-amber afterburner jet under boost' },
  { label: 'Chassis Underglow', value: 'underglow', detail: 'Subtle ground neon accent beneath fairing' },
  { label: 'High-Speed Sparks', value: 'sparks', detail: 'Titanium speed sparks above 200 km/h' },
  { label: 'Clean Stock', value: 'none', detail: 'Pure factory racing silhouette' },
];

export const CAREER_CHAPTERS: CareerChapter[] = [
  {
    id: 'ch-1-rookie',
    number: 1,
    title: 'Chapter 1: Urban Qualifier',
    subtitle: 'Master high-speed expressway control across city and coastal sectors.',
    requiredCompletedMissions: 0,
    rewardBikeId: 'apex-636-sprint',
    missions: [
      {
        id: 'm-1-1',
        chapterId: 'ch-1-rookie',
        indexInChapter: 1,
        title: 'Sunset Warmup',
        subtitle: 'Cover 2.6 km on the Metropolitan Expressway before the clock runs down.',
        objectiveType: 'distance',
        objectiveLabel: 'Cover 2.6 km',
        targetValue: 2.6,
        timeLimitSec: 55,
        trafficDensity: 0.85,
        environmentId: 'metropolitan',
        timeOfDay: 'sunset',
        weather: 'clear',
        rewardCredits: 4500,
        rewardXp: 450,
      },
      {
        id: 'm-1-2',
        chapterId: 'ch-1-rookie',
        indexInChapter: 2,
        title: 'Pacific Slipstream',
        subtitle: 'Thread 6 high-speed near-miss overtakes along the Pacific Coast Viaduct.',
        objectiveType: 'overtake',
        objectiveLabel: '6 Near-Miss Overtakes',
        targetValue: 6,
        timeLimitSec: 65,
        trafficDensity: 1.0,
        environmentId: 'coastal',
        timeOfDay: 'morning',
        weather: 'clear',
        rewardCredits: 5500,
        rewardXp: 550,
      },
      {
        id: 'm-1-3',
        chapterId: 'ch-1-rookie',
        indexInChapter: 3,
        title: 'First Redline',
        subtitle: 'Push your superbike to 255 km/h on the open expressway.',
        objectiveType: 'top-speed',
        objectiveLabel: 'Reach 255 km/h',
        targetValue: 255,
        timeLimitSec: 50,
        trafficDensity: 0.9,
        environmentId: 'metropolitan',
        timeOfDay: 'afternoon',
        weather: 'clear',
        rewardCredits: 7000,
        rewardXp: 700,
        unlockBikeId: 'apex-636-sprint',
      },
    ],
  },
  {
    id: 'ch-2-canyon',
    number: 2,
    title: 'Chapter 2: Canyon & Alpine',
    subtitle: 'Conquer open desert straightaways and crisp mountain elevation.',
    requiredCompletedMissions: 2,
    rewardBikeId: 'fury-1000-fighter',
    missions: [
      {
        id: 'm-2-1',
        chapterId: 'ch-2-canyon',
        indexInChapter: 1,
        title: 'Alpine Express',
        subtitle: 'Ride 3.4 km cleanly across the Alpine Ridge Pass with max 1 impact.',
        objectiveType: 'clean-run',
        objectiveLabel: 'Ride 3.4 km (Max 1 Hit)',
        targetValue: 3.4,
        timeLimitSec: 65,
        trafficDensity: 1.0,
        environmentId: 'mountain',
        timeOfDay: 'morning',
        weather: 'clear',
        rewardCredits: 8000,
        rewardXp: 820,
        maxCollisions: 1,
      },
      {
        id: 'm-2-2',
        chapterId: 'ch-2-canyon',
        indexInChapter: 2,
        title: 'Desert Mirage',
        subtitle: 'Hit 280 km/h across the golden Red Canyon Highway.',
        objectiveType: 'top-speed',
        objectiveLabel: 'Reach 280 km/h',
        targetValue: 280,
        timeLimitSec: 55,
        trafficDensity: 0.95,
        environmentId: 'desert',
        timeOfDay: 'sunset',
        weather: 'clear',
        rewardCredits: 9200,
        rewardXp: 900,
      },
      {
        id: 'm-2-3',
        chapterId: 'ch-2-canyon',
        indexInChapter: 3,
        title: 'Convoy Slalom',
        subtitle: 'Weave past 10 heavy traffic vehicles in Alpine twilight rush hour.',
        objectiveType: 'traffic-sprint',
        objectiveLabel: '10 Traffic Overtakes',
        targetValue: 10,
        timeLimitSec: 75,
        trafficDensity: 1.25,
        environmentId: 'mountain',
        timeOfDay: 'sunset',
        weather: 'clear',
        rewardCredits: 11500,
        rewardXp: 1100,
        unlockBikeId: 'fury-1000-fighter',
      },
    ],
  },
  {
    id: 'ch-3-midnight',
    number: 3,
    title: 'Chapter 3: Midnight Runners',
    subtitle: 'Navigate rain-slick asphalt and neon corridors after dark.',
    requiredCompletedMissions: 5,
    rewardBikeId: 'corsa-v4-stradale',
    missions: [
      {
        id: 'm-3-1',
        chapterId: 'ch-3-midnight',
        indexInChapter: 1,
        title: 'Neon Velocity',
        subtitle: 'Cover 4.0 km through the Neon Night District at racing pace.',
        objectiveType: 'distance',
        objectiveLabel: 'Cover 4.0 km',
        targetValue: 4.0,
        timeLimitSec: 70,
        trafficDensity: 1.2,
        environmentId: 'neon-night',
        timeOfDay: 'night',
        weather: 'clear',
        rewardCredits: 12500,
        rewardXp: 1250,
      },
      {
        id: 'm-3-2',
        chapterId: 'ch-3-midnight',
        indexInChapter: 2,
        title: 'Monsoon Grip',
        subtitle: 'Complete 3.6 km in Stormwater Metro downpour without crashing.',
        objectiveType: 'clean-run',
        objectiveLabel: 'Ride 3.6 km (0 Hits)',
        targetValue: 3.6,
        timeLimitSec: 72,
        trafficDensity: 1.15,
        environmentId: 'rainy-urban',
        timeOfDay: 'night',
        weather: 'rain',
        rewardCredits: 14500,
        rewardXp: 1400,
        maxCollisions: 0,
      },
      {
        id: 'm-3-3',
        chapterId: 'ch-3-midnight',
        indexInChapter: 3,
        title: 'After-Hours Apex',
        subtitle: 'Score 12 razor-close overtakes in dense Neon Night traffic.',
        objectiveType: 'overtake',
        objectiveLabel: '12 Near-Miss Overtakes',
        targetValue: 12,
        timeLimitSec: 80,
        trafficDensity: 1.38,
        environmentId: 'neon-night',
        timeOfDay: 'night',
        weather: 'rain',
        rewardCredits: 17000,
        rewardXp: 1650,
        unlockBikeId: 'corsa-v4-stradale',
      },
    ],
  },
  {
    id: 'ch-4-pro-gt',
    number: 4,
    title: 'Chapter 4: Superbike Pro Series',
    subtitle: '300+ km/h championship trials in severe traffic and storm conditions.',
    requiredCompletedMissions: 8,
    rewardBikeId: 'falcon-1340-gtr',
    missions: [
      {
        id: 'm-4-1',
        chapterId: 'ch-4-pro-gt',
        indexInChapter: 1,
        title: 'Triple-Ton Barrier',
        subtitle: 'Break the 310 km/h mark on the Red Canyon Highway.',
        objectiveType: 'top-speed',
        objectiveLabel: 'Reach 310 km/h',
        targetValue: 310,
        timeLimitSec: 55,
        trafficDensity: 1.15,
        environmentId: 'desert',
        timeOfDay: 'afternoon',
        weather: 'clear',
        rewardCredits: 19500,
        rewardXp: 1900,
      },
      {
        id: 'm-4-2',
        chapterId: 'ch-4-pro-gt',
        indexInChapter: 2,
        title: 'Coastal Tempest',
        subtitle: 'Thread 15 near-misses along a rain-swept Pacific Coast Viaduct.',
        objectiveType: 'traffic-sprint',
        objectiveLabel: '15 Traffic Overtakes',
        targetValue: 15,
        timeLimitSec: 85,
        trafficDensity: 1.45,
        environmentId: 'coastal',
        timeOfDay: 'sunset',
        weather: 'rain',
        rewardCredits: 22000,
        rewardXp: 2150,
      },
      {
        id: 'm-4-3',
        chapterId: 'ch-4-pro-gt',
        indexInChapter: 3,
        title: 'Metropolitan Blitz',
        subtitle: 'Sprint 5.0 km through peak metropolitan traffic before time expires.',
        objectiveType: 'distance',
        objectiveLabel: 'Cover 5.0 km',
        targetValue: 5.0,
        timeLimitSec: 78,
        trafficDensity: 1.45,
        environmentId: 'metropolitan',
        timeOfDay: 'night',
        weather: 'clear',
        rewardCredits: 26000,
        rewardXp: 2500,
        unlockBikeId: 'falcon-1340-gtr',
      },
    ],
  },
  {
    id: 'ch-5-legends',
    number: 5,
    title: 'Chapter 5: Superbike Legends',
    subtitle: 'Enter the Hyperion Neo-Corridor and claim ultimate superbike mastery.',
    requiredCompletedMissions: 11,
    rewardBikeId: 'hyperion-x-one',
    missions: [
      {
        id: 'm-5-1',
        chapterId: 'ch-5-legends',
        indexInChapter: 1,
        title: 'Neo-Corridor Overdrive',
        subtitle: 'Shatter 345 km/h through the illuminated futuristic racing corridor.',
        objectiveType: 'top-speed',
        objectiveLabel: 'Reach 345 km/h',
        targetValue: 345,
        timeLimitSec: 60,
        trafficDensity: 1.35,
        environmentId: 'futuristic',
        timeOfDay: 'night',
        weather: 'clear',
        rewardCredits: 32000,
        rewardXp: 3000,
      },
      {
        id: 'm-5-2',
        chapterId: 'ch-5-legends',
        indexInChapter: 2,
        title: 'Zero Margin',
        subtitle: 'Weave 18 near-misses through heavy futuristic traffic at high velocity.',
        objectiveType: 'overtake',
        objectiveLabel: '18 Near-Miss Overtakes',
        targetValue: 18,
        timeLimitSec: 90,
        trafficDensity: 1.6,
        environmentId: 'futuristic',
        timeOfDay: 'night',
        weather: 'rain',
        rewardCredits: 38000,
        rewardXp: 3500,
      },
      {
        id: 'm-5-3',
        chapterId: 'ch-5-legends',
        indexInChapter: 3,
        title: 'Apex Legend Finale',
        subtitle: 'Complete a flawless 6.0 km run through the Hyperion Neo-Corridor (0 hits).',
        objectiveType: 'clean-run',
        objectiveLabel: 'Ride 6.0 km (0 Hits)',
        targetValue: 6.0,
        timeLimitSec: 88,
        trafficDensity: 1.55,
        environmentId: 'futuristic',
        timeOfDay: 'night',
        weather: 'clear',
        rewardCredits: 55000,
        rewardXp: 5000,
        unlockBikeId: 'hyperion-x-one',
        maxCollisions: 0,
      },
    ],
  },
  {
    id: 'ch-6-world-finals',
    number: 6,
    title: 'Chapter 6: Apex World Finals',
    subtitle: 'Ultimate international superbike championship testing stunt mastery, wet survival, and raw speed.',
    requiredCompletedMissions: 14,
    rewardBikeId: 'kestrel-h2r-apex',
    missions: [
      {
        id: 'm-6-1',
        chapterId: 'ch-6-world-finals',
        indexInChapter: 1,
        title: 'Coastal Wheelie Grand Prix',
        subtitle: 'Hold 14 seconds of cumulative wheelie time along the morning Pacific Coast Viaduct.',
        objectiveType: 'wheelie',
        objectiveLabel: 'Hold 14s Wheelie',
        targetValue: 14,
        timeLimitSec: 72,
        trafficDensity: 1.15,
        environmentId: 'coastal',
        timeOfDay: 'morning',
        weather: 'clear',
        rewardCredits: 42000,
        rewardXp: 4000,
      },
      {
        id: 'm-6-2',
        chapterId: 'ch-6-world-finals',
        indexInChapter: 2,
        title: 'Midnight Storm Survival',
        subtitle: 'Survive 60 continuous seconds at highway pace in Stormwater Metro rain without crashing.',
        objectiveType: 'survival',
        objectiveLabel: 'Survive 60s (0 Hits)',
        targetValue: 60,
        timeLimitSec: 75,
        trafficDensity: 1.5,
        environmentId: 'rainy-urban',
        timeOfDay: 'night',
        weather: 'rain',
        rewardCredits: 48000,
        rewardXp: 4500,
        maxCollisions: 0,
      },
      {
        id: 'm-6-3',
        chapterId: 'ch-6-world-finals',
        indexInChapter: 3,
        title: 'World Championship Finale',
        subtitle: 'Blaze 6.5 km through the Hyperion Neo-Corridor to claim the World Championship crown.',
        objectiveType: 'distance',
        objectiveLabel: 'Cover 6.5 km',
        targetValue: 6.5,
        timeLimitSec: 90,
        trafficDensity: 1.65,
        environmentId: 'futuristic',
        timeOfDay: 'night',
        weather: 'wet',
        rewardCredits: 75000,
        rewardXp: 7000,
        unlockBikeId: 'kestrel-h2r-apex',
      },
    ],
  },
];

export const ALL_CAREER_MISSIONS: CareerMission[] = CAREER_CHAPTERS.flatMap(
  (ch) => ch.missions,
);

export function getCareerMissionById(missionId: string): CareerMission | undefined {
  return ALL_CAREER_MISSIONS.find((m) => m.id === missionId);
}

const MEDAL_RANK: Record<MedalTier, number> = {
  bronze: 1,
  silver: 2,
  gold: 3,
};

export function pickHigherMedal(
  existing: MedalTier | undefined,
  candidate: MedalTier | undefined,
): MedalTier | undefined {
  if (!candidate) return existing;
  if (!existing) return candidate;
  return MEDAL_RANK[candidate] > MEDAL_RANK[existing] ? candidate : existing;
}

export function computeMissionMedal(
  mission: CareerMission,
  params: {
    succeeded: boolean;
    timeRemainingSec: number;
    collisions: number;
  },
): MedalTier | undefined {
  if (!params.succeeded) return undefined;
  const timeFractionLeft =
    mission.timeLimitSec > 0 ? params.timeRemainingSec / mission.timeLimitSec : 0;

  if (params.collisions === 0 && (timeFractionLeft >= 0.25 || mission.objectiveType === 'survival')) {
    return 'gold';
  }
  if (params.collisions <= 1 && (timeFractionLeft >= 0.1 || mission.objectiveType === 'survival')) {
    return 'silver';
  }
  return 'bronze';
}

export interface ChampionshipStanding {
  points: number;
  maxPoints: number;
  goldCount: number;
  silverCount: number;
  bronzeCount: number;
  completedEvents: number;
  totalEvents: number;
  rankTitle: string;
  rankPosition: number; // 1..20 championship leaderboard rank
}

export function computeChampionshipStanding(
  completedMissionIds: string[],
  missionMedals: Record<string, MedalTier>,
): ChampionshipStanding {
  let points = 0;
  let goldCount = 0;
  let silverCount = 0;
  let bronzeCount = 0;

  for (const mission of ALL_CAREER_MISSIONS) {
    const isCompleted = completedMissionIds.includes(mission.id);
    const medal = missionMedals[mission.id] ?? (isCompleted ? 'bronze' : undefined);
    if (!medal) continue;
    if (medal === 'gold') {
      goldCount += 1;
      points += 35;
    } else if (medal === 'silver') {
      silverCount += 1;
      points += 20;
    } else {
      bronzeCount += 1;
      points += 10;
    }
  }

  const maxPoints = ALL_CAREER_MISSIONS.length * 35;
  const progress = maxPoints > 0 ? points / maxPoints : 0;

  let rankTitle = 'Rookie Qualifier';
  if (progress >= 0.85) rankTitle = 'Apex World Champion';
  else if (progress >= 0.65) rankTitle = 'Superbike Legend';
  else if (progress >= 0.45) rankTitle = 'Pro Superbike Ace';
  else if (progress >= 0.25) rankTitle = 'National Contender';
  else if (progress >= 0.08) rankTitle = 'Clubman Rider';

  const rankPosition = Math.max(1, Math.round(20 - progress * 19));

  return {
    points,
    maxPoints,
    goldCount,
    silverCount,
    bronzeCount,
    completedEvents: completedMissionIds.length,
    totalEvents: ALL_CAREER_MISSIONS.length,
    rankTitle,
    rankPosition,
  };
}

export const CAREER_ACHIEVEMENTS: CareerAchievement[] = [
  {
    id: 'ach-first-ride',
    title: 'First Ride',
    description: 'Complete your first highway session.',
    rewardCredits: 2000,
    rewardXp: 200,
  },
  {
    id: 'ach-speed-250',
    title: 'Subsonic Rider',
    description: 'Reach 250 km/h on any motorcycle.',
    rewardCredits: 3000,
    rewardXp: 350,
  },
  {
    id: 'ach-speed-300',
    title: '300 KM/H Club',
    description: 'Break the legendary 300 km/h barrier.',
    rewardCredits: 7500,
    rewardXp: 800,
  },
  {
    id: 'ach-speed-360',
    title: 'Hyperbike Velocity',
    description: 'Exceed 360 km/h with boost or hyperbike aero.',
    rewardCredits: 15000,
    rewardXp: 1500,
  },
  {
    id: 'ach-nearmiss-10',
    title: 'Thread the Needle',
    description: 'Accumulate 10 career near-miss overtakes.',
    rewardCredits: 3500,
    rewardXp: 400,
  },
  {
    id: 'ach-nearmiss-50',
    title: 'Phantom Passer',
    description: 'Accumulate 50 career near-miss overtakes.',
    rewardCredits: 10000,
    rewardXp: 1100,
  },
  {
    id: 'ach-dist-25',
    title: 'Grand Tourer',
    description: 'Cover 25 total kilometers across all runs.',
    rewardCredits: 5000,
    rewardXp: 600,
  },
  {
    id: 'ach-dist-100',
    title: 'Endurance Veteran',
    description: 'Cover 100 total kilometers across all runs.',
    rewardCredits: 16000,
    rewardXp: 1800,
  },
  {
    id: 'ach-collector-3',
    title: 'Paddock Collector',
    description: 'Own 3 or more superbikes in your garage.',
    rewardCredits: 6000,
    rewardXp: 700,
  },
  {
    id: 'ach-collector-8',
    title: 'Factory Fleet',
    description: 'Own 8 or more superbikes in your garage.',
    rewardCredits: 20000,
    rewardXp: 2200,
  },
  {
    id: 'ach-chapter-1',
    title: 'Urban Qualifier Complete',
    description: 'Complete all 3 missions in Career Chapter 1.',
    rewardCredits: 8000,
    rewardXp: 900,
  },
  {
    id: 'ach-career-master',
    title: 'Superbike Legend',
    description: 'Complete all 18 Career Championship events.',
    rewardCredits: 50000,
    rewardXp: 5000,
  },
];
